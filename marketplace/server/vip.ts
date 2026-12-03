import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import Stripe from 'stripe';

const cents = [0, 1000, 2000, 3000] as const;
const attribute = '195474d6-59a2-4033-9c30-8628ecc0097e';
const resetFeature = '6a9d585d-79d7-4674-b6ea-7e87392fa501';

type Rule = { Tier: number; RequiredLevel: number; ExperienceMultiplier: number; CoinsPerReset?: number; DailyCoinLimit?: number; ResetStats?: boolean; ResetMaster?: boolean };

type PaymentConfirmation = Pick<Stripe.Checkout.Session,
  'id' | 'client_reference_id' | 'mode' | 'currency' | 'payment_status' | 'amount_total' | 'metadata'>;

export function paidPass(session: PaymentConfirmation) {
  const tier = Number(session.metadata?.tier);
  if (session.metadata?.product !== 'mekkamu-vip' || session.mode !== 'payment' ||
    session.payment_status !== 'paid' || session.currency !== 'brl' ||
    !Number.isInteger(tier) || tier < 1 || tier > 3 || session.amount_total !== cents[tier] ||
    !session.client_reference_id?.match(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i)) return null;
  return { tier, accountId: session.client_reference_id, sessionId: session.id };
}

export function vipService(sql: ReturnType<typeof postgres>, env = process.env) {
  const credentials = env.STRIPE_CREDENTIALS_FILE
    ? JSON.parse(readFileSync(env.STRIPE_CREDENTIALS_FILE, 'utf8')) as { apiKey?: string; webhookSecret?: string }
    : { apiKey: env.STRIPE_SECRET_KEY, webhookSecret: env.STRIPE_WEBHOOK_SECRET };
  const secret = credentials.webhookSecret;
  const databaseUrl = env.VIP_DATABASE_URL_FILE ? readFileSync(env.VIP_DATABASE_URL_FILE, 'utf8').trim() : env.VIP_DATABASE_URL;
  const returnUrl = env.VIP_RETURN_URL;
  const checkout = credentials.apiKey && secret && databaseUrl && returnUrl
    ? new Stripe(credentials.apiKey) : null;
  const writer = checkout && databaseUrl ? postgres(databaseUrl, { max: 2 }) : null;
  async function status(account: string) {
    const [row] = await sql`
      SELECT a."Id" AS id,
        COALESCE((SELECT sum("Value") FROM data."AccountAttributeGrant"
          WHERE "AccountId"=a."Id" AND "AttributeId"=${attribute} AND ("ValidUntil" IS NULL OR "ValidUntil">now())),0)
        + COALESCE((SELECT sum("Value") FROM data."StatAttribute" WHERE "AccountId"=a."Id" AND "DefinitionId"=${attribute}),0) AS tier,
        p."CustomConfiguration"::jsonb->'VipTiers' AS rules,
        p."CustomConfiguration"::jsonb->'CoinsPerReset' AS reward, p."CustomConfiguration"::jsonb->'DailyCoinLimit' AS cap
      FROM data."Account" a JOIN config."PlugInConfiguration" p ON p."TypeId"=${resetFeature} AND p."IsActive"
      WHERE a."LoginName"=${account}`;
    if (!row || !row.rules) return null;
    const rules: Rule[] = Array.isArray(row.rules) ? row.rules : row.rules.$values;
    const plans = rules.map(rule => ({ tier: rule.Tier, level: rule.RequiredLevel, xp: rule.ExperienceMultiplier,
      coinsPerReset: rule.CoinsPerReset ?? Number(row.reward), dailyCoinLimit: rule.DailyCoinLimit ?? Number(row.cap),
      stats: !!rule.ResetStats, master: !!rule.ResetMaster, cents: cents[rule.Tier] }));
    return { id: String(row.id), tier: Number(row.tier), plans, checkout: !!checkout };
  }
  return {
    async info(account: string) {
      const data = await status(account);
      if (!data) return null;
      return { tier: data.tier, plans: data.plans, checkout: data.checkout };
    },
    async buy(account: string, tier: number, attempt: string) {
      if (!checkout || !returnUrl || !Number.isInteger(tier) || tier < 1 || tier > 3) return null;
      const data = await status(account);
      if (!data?.plans.some(plan => plan.tier === tier)) return null;
      const session = await checkout.checkout.sessions.create({
        mode: 'payment', client_reference_id: data.id, success_url: returnUrl, cancel_url: returnUrl,
        metadata: { product: 'mekkamu-vip', tier: String(tier) },
        line_items: [{ quantity: 1, price_data: { currency: 'brl', unit_amount: cents[tier],
          product_data: { name: 'MekkaMU VIP ' + ['FREE', 'Bronze', 'Prata', 'Gold'][tier] + ' (30 dias)' } } }],
      }, { idempotencyKey: 'vip-' + data.id + '-' + tier + '-' + attempt });
      return session.url;
    },
    async webhook(req: Request) {
      if (!checkout || !writer || !secret) return 503;
      let event: Stripe.Event;
      try { event = await checkout.webhooks.constructEventAsync(await req.text(), req.headers.get('stripe-signature') ?? '', secret); }
      catch { return 400; }
      if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
        const pass = paidPass(event.data.object);
        if (pass) await writer`SELECT mu_plugins.redeem_vip(${pass.sessionId},${pass.accountId}::uuid,${pass.tier}::int)`;
      }
      return 200;
    },
  };
}
