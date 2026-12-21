import { observer } from 'mobx-react-lite';
import { useEffect, useState } from 'react';
import { i18n, t } from '@/i18n';
import { events } from '@/modules/events';
import { borrow, loanState, owedFor, payLoan } from '@/modules/events/loans';
import type { Loan, LoanState } from '@/modules/hero/hunting';
import { NpcPanel } from '../_shared/npcPanel';

/**
 * MekkaMU: the window of the Emissário do Clã Bancário (`src/modules/events/loans.ts`): a new loan on the left, the
 * account's loans with what is left to pay back on the right.
 */

const AMOUNTS = [500, 1000, 5000, 10000, 50000];

const number = (value: number) => value.toLocaleString(i18n.language);
const money = (cents: number) => new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'BRL' }).format(cents / 100);
const when = (iso: string) => new Date(iso).toLocaleString(i18n.language, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** `6d 23h`, `5h 03m`, or `4m 10s` in the last hour. */
function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s % 60).padStart(2, '0')}s`;
}

/** The line under a loan that cannot be paid any more. */
function closedText(loan: Loan): string {
  if (loan.state === 'expired') return loan.returned > 0
    ? t('event.loanStatusReturned', { returned: number(loan.returned) })
    : t('event.loanStatusExpired');
  if (loan.refund === 'done') return t('event.loanStatusDone', { price: money(loan.refundCents ?? 0) });
  if (loan.refund === 'failed') return t('event.loanStatusFailed');
  return t('event.loanStatusPending');
}

const LoanRow = observer(({ loan, table, busy, elapsed }: { loan: Loan; table: LoanState; busy: boolean; elapsed: number }) => {
  const left = loan.owed - loan.paid;
  const [amount, setAmount] = useState(() => Math.min(left, table.wcoin));
  useEffect(() => setAmount(Math.min(left, table.wcoin)), [left, table.wcoin]);
  const seconds = loan.seconds - elapsed;
  const open = loan.state === 'open' && seconds > 0;
  const ready = open && !busy && amount > 0 && amount <= left && amount <= table.wcoin;
  return <li className={`loan-row ${open ? 'open' : loan.state}`}>
    <header>
      <b>{number(loan.coins)} WCoin</b>
      <small>{t('event.loanBorrowedOn', { date: when(loan.created), price: money(loan.cents) })}</small>
    </header>
    <div className="bicho-meter" aria-hidden="true"><i style={{ width: `${Math.min(1, loan.paid / loan.owed) * 100}%` }} /></div>
    <div className="loan-numbers">
      <span>{t('event.loanLeft', { left: number(left), owed: number(loan.owed) })}</span>
      {open && <span className="loan-due">{t('event.loanDue', { time: clock(seconds) })}</span>}
    </div>
    {open
      ? <div className="loan-pay">
        <input type="number" min={1} max={left} value={amount} aria-label={t('event.loanPayAmount')}
          onChange={event => setAmount(Math.max(0, Math.floor(Number(event.target.value) || 0)))} />
        <button type="button" disabled={!ready} onClick={() => void payLoan(loan.id, amount)}>{t('event.loanPay')}</button>
        <button type="button" disabled={busy || left > table.wcoin} onClick={() => void payLoan(loan.id, left)}>{t('event.loanPayAll')}</button>
      </div>
      : <p className={`bicho-quiet loan-closed ${loan.state}`}>{closedText(loan)}</p>}
  </li>;
});

export const LoanCard = observer(() => {
  const loans = loanState();
  const [coins, setCoins] = useState(500);
  // The server's countdowns, run on by the clock from when the window opened.
  const [opened, setOpened] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const table = loans?.table;
  useEffect(() => setOpened(Date.now()), [table]);
  useEffect(() => {
    if (!table) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [table]);
  if (!loans || !table) return null;
  const { busy, message, done } = loans;
  const elapsed = (now - opened) / 1000;
  const valid = Number.isInteger(coins) && coins >= table.minimum && coins <= table.maximum;
  const price = coins * table.centsPerCoin;

  return <NpcPanel id="loans" width={720} height={540} title={t('event.loanTitle')} onClose={() => events.closeAll()}>
    <div className="loan-layout">
      <section className="bicho-card loan-new">
        <p className="bicho-rules">{t('event.loanRules', { price: money(table.centsPerCoin), minimum: number(table.minimum),
          interest: table.interest, hours: table.hours })} {t('event.loanFee')} {t('event.loanExpiryRule')}</p>
        <header>{t('event.loanNew')}</header>
        <label className="bicho-field">{t('event.loanCoins')}
          <input type="number" min={table.minimum} max={table.maximum} step={100} value={coins}
            onChange={event => setCoins(Math.max(0, Math.floor(Number(event.target.value) || 0)))} />
        </label>
        <div className="bicho-stakes">
          {AMOUNTS.filter(value => value >= table.minimum && value <= table.maximum).map(value => <button key={value} type="button"
            className={coins === value ? 'active' : undefined} onClick={() => setCoins(value)}>{number(value)}</button>)}
        </div>
        {valid
          ? <div className="loan-terms">
            <span>{t('event.loanPrice', { price: money(price) })}</span>
            <span>{t('event.loanOwed', { owed: number(owedFor(coins, table.interest)), hours: table.hours })}</span>
          </div>
          : <p className="bicho-quiet">{t('event.loanLimits', { minimum: number(table.minimum), maximum: number(table.maximum) })}</p>}
        <button type="button" className="bicho-place" disabled={!valid || busy} onClick={() => void borrow(coins)}>
          {t('event.loanBorrow', { price: money(price) })}
        </button>
        <div className="bicho-quiet">{t('event.casinoBalance', { wcoin: number(table.wcoin) })}</div>
        {(done || message) && <div className="bicho-status" role="status">
          {done && <div>{done}</div>}
          {message && <div className="casino-message">{message}</div>}
        </div>}
      </section>
      <section className="bicho-card loan-list">
        <header>{t('event.loanMine')}</header>
        {table.loans.length === 0
          ? <p className="bicho-quiet">{t('event.loanNone')}</p>
          : <ul>{table.loans.map(loan => <LoanRow key={loan.id} loan={loan} table={table} busy={busy} elapsed={elapsed} />)}</ul>}
      </section>
    </div>
  </NpcPanel>;
});
