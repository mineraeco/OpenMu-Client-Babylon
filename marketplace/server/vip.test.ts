import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Stripe from 'stripe';
import postgres from 'postgres';
import { paidPass, paidUpgrade, upgradeCents, vipService } from './vip';
import * as vip from './vip';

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

test('prices an upgrade as the plan difference for the days left of the paid period', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  const day = 24 * 3600 * 1000;
  expect(upgradeCents(1, 3, new Date(now.getTime() + 30 * day), now)).toBe(2000);
  expect(upgradeCents(1, 2, new Date(now.getTime() + 15 * day), now)).toBe(500);
  expect(upgradeCents(2, 3, new Date(now.getTime() + day), now)).toBe(50); // 33 centavos, raised to Stripe's minimum
  expect(upgradeCents(2, 2, new Date(now.getTime() + day), now)).toBeNull();
  expect(upgradeCents(3, 1, new Date(now.getTime() + day), now)).toBeNull();
  expect(upgradeCents(1, 2, new Date(now.getTime() - day), now)).toBeNull();
});

test('accepts an upgrade only with the amount and tiers our checkout set', () => {
  const upgrade: Confirmation = { ...valid, amount_total: 734,
    metadata: { product: 'mekkamu-vip-upgrade', tier: '3', from: '1', until: '2026-12-20T00:00:00.000Z', cents: '734' } };
  expect(paidUpgrade(upgrade)).toEqual({ tier: 3, from: 1, until: new Date('2026-12-20T00:00:00.000Z'),
    accountId: account, sessionId: 'cs_test_vip' });
  expect(paidPass(upgrade)).toBeNull();
  expect(paidUpgrade(valid)).toBeNull();
  for (const change of [{ amount_total: 733 }, { payment_status: 'unpaid' },
    { metadata: { ...upgrade.metadata, from: '3' } }, { metadata: { ...upgrade.metadata, cents: '2001', } },
    { metadata: { ...upgrade.metadata, until: 'soon' } }] satisfies Partial<Confirmation>[]) {
    expect(paidUpgrade({ ...upgrade, ...change })).toBeNull();
  }
});

test('counts the /offlevel time left today in the reward time zone', () => {
  const { localDayNumber, offlineSecondsLeft } = vip;
  // 02:30 UTC on 8 December is still 7 December in São Paulo.
  const now = new Date('2026-12-08T02:30:00Z');
  const today = localDayNumber('America/Sao_Paulo', now);
  expect(today - localDayNumber('UTC', now)).toBe(-1);
  expect(offlineSecondsLeft(5, { day: today, seconds: 3600 }, 'America/Sao_Paulo', now)).toBe(4 * 3600);
  expect(offlineSecondsLeft(2, { day: today - 1, seconds: 7000 }, 'America/Sao_Paulo', now)).toBe(7200);
  expect(offlineSecondsLeft(2, { day: today, seconds: 9000 }, 'America/Sao_Paulo', now)).toBe(0);
  expect(offlineSecondsLeft(0, { day: null, seconds: null }, 'America/Sao_Paulo', now)).toBe(0);
  expect(offlineSecondsLeft(null, { day: null, seconds: null }, 'America/Sao_Paulo', now)).toBeNull();
});
