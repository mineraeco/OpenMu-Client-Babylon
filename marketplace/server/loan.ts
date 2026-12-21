import type postgres from 'postgres';
import type Stripe from 'stripe';

/**
 * MekkaMU WCoin loans of the Clã Bancário (owner, 21 December 2026): WCoin bought at R$ 0,01 each, at least 500, through
 * the VIP's Stripe Checkout. Each purchase is a loan; who pays back the WCoin plus 20% to the Emissário (Zyro) in the
 * game within 168 hours gets the payment refunded, less the fee Stripe kept on it. The game server's plugin
 * (`openmu/plugins/GameLogic/Hunting/Loans`) takes the payments; the database (`deploy/browser-local/mekkamu-loan.sql`
 * in OpenMU) keeps the loans and their terms. This sells them and sends the refunds.
 */

/** The game server's loan plugin, whose rules the admin panel edits. */
export const LOAN_PLUGIN = '57d728a3-e0e7-499c-9689-4f05a71d7bbf';
/** Stripe's smallest charge in BRL. */
const MINIMUM_CENTS = 50;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export type LoanRules = { centsPerCoin: number; minimum: number; maximum: number; interest: number; hours: number };
export const DEFAULT_LOAN_RULES: LoanRules = { centsPerCoin: 1, minimum: 500, maximum: 100_000, interest: 20, hours: 168 };

/** The plugin's saved rules over the owner's defaults; a missing or odd value keeps the default. */
export function loanRules(saved: unknown): LoanRules {
  let config: Record<string, unknown> = {};
  try { config = typeof saved === 'string' ? JSON.parse(saved) : (saved ?? {}) as Record<string, unknown>; } catch { /* the defaults */ }
  const pick = (key: string, fallback: number, least: number) => {
    const value = config?.[key];
    return typeof value === 'number' && Number.isInteger(value) && value >= least ? value : fallback;
  };
  return {
    centsPerCoin: pick('CentsPerCoin', DEFAULT_LOAN_RULES.centsPerCoin, 1),
    minimum: pick('MinimumCoins', DEFAULT_LOAN_RULES.minimum, 1),
    maximum: pick('MaximumCoins', DEFAULT_LOAN_RULES.maximum, 1),
    interest: pick('InterestPercent', DEFAULT_LOAN_RULES.interest, 0),
    hours: pick('RepayHours', DEFAULT_LOAN_RULES.hours, 1),
  };
}

/** The WCoin to pay back for a loan: the coins plus the interest, rounded up (the database's rule too). */
export const owedCoins = (coins: number, interest: number) => Math.ceil(coins * (100 + interest) / 100);

/** What a loan of these coins costs in centavos, or null when the rules do not allow it. */
export function loanCents(coins: number, rules: LoanRules): number | null {
  if (!Number.isInteger(coins) || coins < rules.minimum || coins > rules.maximum) return null;
  const cents = coins * rules.centsPerCoin;
  return cents >= MINIMUM_CENTS && cents <= 99_999_999 ? cents : null;
}

/** The fee in centavos Stripe kept on a payment (its charge's balance transaction), or null while it is not known. */
export function stripeFee(intent: Pick<Stripe.PaymentIntent, 'latest_charge'>): number | null {
  const charge = intent.latest_charge;
  if (!charge || typeof charge === 'string') return null;
  const balance = charge.balance_transaction;
  if (!balance || typeof balance === 'string' || balance.currency !== 'brl') return null;
  return balance.fee;
}

/** What a repaid loan gets back: the payment less Stripe's fee; null while the fee is not known. */
export function refundCents(cents: number, fee: number | null): number | null {
  return fee === null || !Number.isInteger(fee) || fee < 0 ? null : Math.max(0, cents - fee);
}

type LoanConfirmation = Pick<Stripe.Checkout.Session,
  'id' | 'client_reference_id' | 'mode' | 'currency' | 'payment_status' | 'amount_total' | 'metadata' | 'payment_intent'>;

/** A paid loan checkout, checked as strictly as a VIP pass: the metadata comes from our own `buy`. */
export function paidLoan(session: LoanConfirmation) {
  const coins = Number(session.metadata?.coins);
  const cents = Number(session.metadata?.cents);
  if (session.metadata?.product !== 'mekkamu-wcoin-loan' || session.mode !== 'payment' ||
    session.payment_status !== 'paid' || session.currency !== 'brl' ||
    !Number.isInteger(coins) || coins <= 0 || !Number.isInteger(cents) || cents < MINIMUM_CENTS ||
    session.amount_total !== cents || !session.client_reference_id?.match(UUID)) return null;
  const intent = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null;
  return { accountId: session.client_reference_id, sessionId: session.id, coins, cents, intent };
}

type Sql = ReturnType<typeof postgres>;

export function loanService(sql: Sql, checkout: Stripe | null, writer: Sql | null, returnUrl: string | undefined, automaticRefunds: boolean) {
  async function rules() {
    const [row] = await sql`SELECT "CustomConfiguration" AS config FROM config."PlugInConfiguration"
      WHERE "TypeId"=${LOAN_PLUGIN} AND "IsActive" LIMIT 1`.catch(() => []);
    return row ? loanRules(row.config) : null;
  }
  return {
    /** Opens the checkout of a loan for the account; null when loans are off or the amount is not allowed. */
    async buy(account: string, coins: number, attempt: string) {
      if (!checkout || !returnUrl) return null;
      const terms = await rules();
      const cents = terms && loanCents(coins, terms);
      if (!terms || !cents) return null;
      const [owner] = await sql`SELECT "Id" AS id FROM data."Account" WHERE "LoginName"=${account}`;
      if (!owner) return null;
      const id = String(owner.id);
      const owed = owedCoins(coins, terms.interest);
      const days = terms.hours % 24 === 0 ? terms.hours / 24 + ' dias' : terms.hours + ' horas';
      const session = await checkout.checkout.sessions.create({
        mode: 'payment', client_reference_id: id, success_url: returnUrl, cancel_url: returnUrl,
        metadata: { product: 'mekkamu-wcoin-loan', coins: String(coins), cents: String(cents) },
        line_items: [{ quantity: 1, price_data: { currency: 'brl', unit_amount: cents,
          product_data: { name: 'MekkaMU empréstimo de ' + coins.toLocaleString('pt-BR') + ' WCoin',
            description: 'Devolva ' + owed.toLocaleString('pt-BR') + ' WCoin ao Emissário do Clã Bancário em até ' + days
              + ' para receber o estorno do valor pago, menos a taxa da Stripe. Depois do prazo o valor não é devolvido.' } } }],
      }, { idempotencyKey: 'loan-' + id + '-' + coins + '-' + cents + '-' + attempt });
      return session.url;
    },
    /** Saves a paid loan from a verified Stripe event; true when the event was a loan. */
    async confirm(session: LoanConfirmation) {
      const loan = paidLoan(session);
      if (!loan || !writer) return false;
      await writer`SELECT mu_plugins.loan_grant(${loan.sessionId},${loan.intent ?? ''},${loan.accountId}::uuid,${loan.coins}::int,${loan.cents}::int)`;
      return true;
    },
    /**
     * Sends the refunds that may go out: every repaid loan when refunds are automatic (the owner's choice, 21 December
     * 2026), else only the approved ones. The refund is the payment less the fee Stripe kept on it (the owner: the
     * borrower pays the fees, as with any loan). The idempotency key is the loan's, so a refund Stripe made before a
     * failed save is not made twice.
     */
    async refund() {
      if (!checkout || !writer) return 0;
      const due = await writer`SELECT * FROM mu_plugins.loan_refunds_due(${automaticRefunds})`;
      let sent = 0;
      for (const loan of due) {
        try {
          if (!loan.payment_intent) throw new Error('The loan has no payment to refund');
          const intent = await checkout.paymentIntents.retrieve(loan.payment_intent, { expand: ['latest_charge.balance_transaction'] });
          const amount = refundCents(loan.cents, stripeFee(intent));
          // A payment Stripe has not settled yet has no fee: the next run tries again.
          if (amount === null) continue;
          if (amount <= 0) {
            await writer`SELECT mu_plugins.loan_refund_done(${loan.id}::uuid,${'none: the fee took it all'},${0}::int)`;
            continue;
          }
          const refund = await checkout.refunds.create({ payment_intent: loan.payment_intent, amount,
            metadata: { product: 'mekkamu-wcoin-loan', loan: loan.id } }, { idempotencyKey: 'loan-refund-' + loan.id });
          await writer`SELECT mu_plugins.loan_refund_done(${loan.id}::uuid,${refund.id},${amount}::int)`;
          sent++;
        } catch (error) {
          console.error('marketplace: the refund of loan', loan.id, 'failed:', error);
          await writer`SELECT mu_plugins.loan_refund_failed(${loan.id}::uuid,${String((error as Error)?.message ?? error)})`.catch(() => {});
        }
      }
      return sent;
    },
  };
}
