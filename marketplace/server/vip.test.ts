import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Stripe from 'stripe';
import postgres from 'postgres';
import { paidPass, vipService } from './vip';

const account = '12345678-1234-1234-1234-123456789abc';
type Confirmation = Parameters<typeof paidPass>[0];
const valid: Confirmation = { id: 'cs_test_vip', client_reference_id: account, mode: 'payment', currency: 'brl',
  payment_status: 'paid', amount_total: 2000, metadata: { product: 'mekkamu-vip', tier: '2' } };
const pass = (changes: Partial<Confirmation>) => paidPass({ ...valid, ...changes });

test('grants only the verified plan and amount to the checkout account', () => {
  expect(pass({})).toEqual({ tier: 2, accountId: account, sessionId: 'cs_test_vip' });
  for (const change of [{ payment_status: 'unpaid' }, { amount_total: 1000 }, { currency: 'usd' },
    { metadata: { product: 'mekkamu-vip', tier: '0' } }, { client_reference_id: '' }, { mode: 'setup' }] satisfies Partial<Confirmation>[]) {
    expect(pass(change)).toBeNull();
  }
});

test('verifies the raw webhook with the async crypto provider used by Bun', async () => {
  const sql = postgres('postgres://localhost/unused');
  const secret = 'whsec_unit_fixture';
  const key = 'sk_test_unit_fixture';
  const service = vipService(sql, { STRIPE_SECRET_KEY: key, STRIPE_WEBHOOK_SECRET: secret,
    VIP_DATABASE_URL: 'postgres://localhost/unused', VIP_RETURN_URL: 'https://example.test/game' });
  const stripe = new Stripe(key);
  const payload = JSON.stringify({ id: 'evt_fixture', type: 'checkout.session.completed',
    data: { object: { ...valid, payment_status: 'unpaid' } } });
  const signature = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret });
  const request = (body: string) => new Request('http://localhost/webhook', { method: 'POST', body,
    headers: { 'stripe-signature': signature } });
  expect(await service.webhook(request(payload))).toBe(200);
  expect(await service.webhook(request(payload + ' '))).toBe(400);
  await sql.end();
});

test('enables signed webhook handling from private mount files after rotation', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'vip-credentials-'));
  const sql = postgres('postgres://localhost/unused');
  const secret = 'whsec_file_fixture';
  const key = 'sk_test_file_fixture';
  const env = { STRIPE_CREDENTIALS_FILE: join(dir, 'keys'), VIP_DATABASE_URL_FILE: join(dir, 'db'),
    VIP_RETURN_URL: 'https://example.test/game' };
  try {
    writeFileSync(env.VIP_DATABASE_URL_FILE, 'postgres://localhost/unused\n');
    writeFileSync(env.STRIPE_CREDENTIALS_FILE, '{}');
    const payload = JSON.stringify({ id: 'evt_fixture', type: 'checkout.session.completed',
      data: { object: { ...valid, payment_status: 'unpaid' } } });
    const signature = await new Stripe(key).webhooks.generateTestHeaderStringAsync({ payload, secret });
    const request = () => new Request('http://localhost/webhook', { method: 'POST', body: payload,
      headers: { 'stripe-signature': signature } });
    expect(await vipService(sql, env).webhook(request())).toBe(503);
    writeFileSync(env.STRIPE_CREDENTIALS_FILE, JSON.stringify({ apiKey: key, webhookSecret: secret }));
    expect(await vipService(sql, env).webhook(request())).toBe(200);
  } finally {
    await sql.end();
    rmSync(dir, { recursive: true, force: true });
  }
});
