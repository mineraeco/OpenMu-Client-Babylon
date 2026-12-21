import { expect, test } from 'bun:test';
import { DEFAULT_LOAN_RULES, loanCents, loanRules, owedCoins, paidLoan, refundCents, stripeFee } from './loan';

const account = '12345678-1234-1234-1234-123456789abc';
type Confirmation = Parameters<typeof paidLoan>[0];
const valid: Confirmation = { id: 'cs_test_loan', client_reference_id: account, mode: 'payment', currency: 'brl',
  payment_status: 'paid', amount_total: 500, payment_intent: 'pi_test_loan',
  metadata: { product: 'mekkamu-wcoin-loan', coins: '500', cents: '500' } };
const loan = (changes: Partial<Confirmation>) => paidLoan({ ...valid, ...changes });

test('a WCoin costs a centavo, from 500 WCoin up to the maximum', () => {
  expect(loanCents(500, DEFAULT_LOAN_RULES)).toBe(500);
  expect(loanCents(12_345, DEFAULT_LOAN_RULES)).toBe(12_345);
  expect(loanCents(499, DEFAULT_LOAN_RULES)).toBeNull();
  expect(loanCents(100_001, DEFAULT_LOAN_RULES)).toBeNull();
  expect(loanCents(500.5, DEFAULT_LOAN_RULES)).toBeNull();
});

test('500 WCoin are paid back with 600, and the interest rounds up', () => {
  expect(owedCoins(500, 20)).toBe(600);
  expect(owedCoins(501, 20)).toBe(602);
});

test('the admin panel rules replace the defaults, odd values do not', () => {
  expect(loanRules(null)).toEqual(DEFAULT_LOAN_RULES);
  expect(loanRules('{"MinimumCoins":1000,"InterestPercent":10,"RepayHours":72,"NpcNumber":568}'))
    .toEqual({ ...DEFAULT_LOAN_RULES, minimum: 1000, interest: 10, hours: 72 });
  expect(loanRules('{"MinimumCoins":-5,"CentsPerCoin":0.5}')).toEqual(DEFAULT_LOAN_RULES);
  expect(loanRules('not json')).toEqual(DEFAULT_LOAN_RULES);
});

test('grants only a paid loan checkout of ours, for its amount, to the checkout account', () => {
  expect(loan({})).toEqual({ accountId: account, sessionId: 'cs_test_loan', coins: 500, cents: 500, intent: 'pi_test_loan' });
  for (const change of [{ payment_status: 'unpaid' }, { amount_total: 400 }, { currency: 'usd' }, { mode: 'setup' },
    { client_reference_id: '' }, { metadata: { product: 'mekkamu-vip', coins: '500', cents: '500' } },
    { metadata: { product: 'mekkamu-wcoin-loan', coins: 'x', cents: '500' } }] satisfies Partial<Confirmation>[]) {
    expect(loan(change)).toBeNull();
  }
});

test('a refund is the payment less the fee Stripe kept on it, and waits while the fee is not known', () => {
  const intent = (fee: number | null, currency = 'brl') => ({ latest_charge: fee === null ? null
    : { balance_transaction: { fee, currency } } }) as unknown as Parameters<typeof stripeFee>[0];
  expect(refundCents(500, stripeFee(intent(59)))).toBe(441);
  expect(refundCents(500, stripeFee(intent(null)))).toBeNull();
  expect(refundCents(500, stripeFee(intent(59, 'usd')))).toBeNull();
  expect(refundCents(50, stripeFee(intent(80)))).toBe(0);
});
