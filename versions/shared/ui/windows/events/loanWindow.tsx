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

/** The badge of a loan: open, paid back or expired. */
function stateText(loan: Loan, open: boolean): string {
  if (open) return t('event.loanStateOpen');
  return loan.state === 'repaid' ? t('event.loanStateRepaid') : t('event.loanStateExpired');
}

const LoanRow = observer(({ loan, table, busy, elapsed }: { loan: Loan; table: LoanState; busy: boolean; elapsed: number }) => {
  const left = loan.owed - loan.paid;
  const [amount, setAmount] = useState(() => Math.min(left, table.wcoin));
  useEffect(() => setAmount(Math.min(left, table.wcoin)), [left, table.wcoin]);
  const seconds = loan.seconds - elapsed;
  const open = loan.state === 'open' && seconds > 0;
  const kind = open ? 'open' : loan.state;
  const ready = open && !busy && amount > 0 && amount <= left && amount <= table.wcoin;
  return <li className={`loan-row ${kind}`}>
    <header>
      <b>{number(loan.coins)} WCoin</b>
      <span className={`loan-badge ${kind}`}>{stateText(loan, open)}</span>
    </header>
    <small className="loan-meta">{t('event.loanBorrowedOn', { date: when(loan.created), price: money(loan.cents) })}</small>
    <div className="loan-meter" aria-hidden="true"><i style={{ width: `${Math.min(1, loan.paid / loan.owed) * 100}%` }} /></div>
    {open && <div className="loan-numbers">
      <span>{t('event.loanLeft', { left: number(left), owed: number(loan.owed) })}</span>
      <span className="loan-due">{t('event.loanDue', { time: clock(seconds) })}</span>
    </div>}
    {open
      ? <div className="loan-pay">
        <input type="number" min={1} max={left} value={amount} aria-label={t('event.loanPayAmount')}
          onChange={event => setAmount(Math.max(0, Math.floor(Number(event.target.value) || 0)))} />
        <button type="button" disabled={!ready} onClick={() => void payLoan(loan.id, amount)}>{t('event.loanPay')}</button>
        <button type="button" className="loan-primary" disabled={busy || left > table.wcoin} onClick={() => void payLoan(loan.id, left)}>{t('event.loanPayAll')}</button>
      </div>
      : <p className={`loan-closed ${loan.state}`}>{closedText(loan)}</p>}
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
  const days = Math.round(table.hours / 24);
  const dueBy = new Date(now + table.hours * 3600_000).toLocaleDateString(i18n.language, { day: '2-digit', month: '2-digit' });

  return <NpcPanel id="loans" width={720} height={560} title={t('event.loanTitle')} onClose={() => events.closeAll()}>
    <ol className="loan-steps">
      <li><b>1</b><span>{t('event.loanStep1', { price: money(table.centsPerCoin), minimum: number(table.minimum) })}</span></li>
      <li><b>2</b><span>{t('event.loanStep2', { interest: table.interest, days })}</span></li>
      <li><b>3</b><span>{t('event.loanStep3')}</span></li>
    </ol>
    <div className="loan-layout">
      <section className="loan-card loan-new">
        <header>{t('event.loanNew')}</header>
        <label className="loan-amount">
          <span>{t('event.loanCoins')}</span>
          <input type="number" min={table.minimum} max={table.maximum} step={100} value={coins}
            onChange={event => setCoins(Math.max(0, Math.floor(Number(event.target.value) || 0)))} />
        </label>
        <div className="loan-chips">
          {AMOUNTS.filter(value => value >= table.minimum && value <= table.maximum).map(value => <button key={value} type="button"
            className={coins === value ? 'active' : undefined} onClick={() => setCoins(value)}>{number(value)}</button>)}
        </div>
        {valid
          ? <dl className="loan-summary">
            <div><dt>{t('event.loanYouPay')}</dt><dd>{money(price)}</dd></div>
            <div><dt>{t('event.loanYouGet')}</dt><dd>{number(coins)} WCoin</dd></div>
            <div className="loan-summary-return"><dt>{t('event.loanYouReturn', { date: dueBy })}</dt><dd>{number(owedFor(coins, table.interest))} WCoin</dd></div>
          </dl>
          : <p className="loan-hint">{t('event.loanLimits', { minimum: number(table.minimum), maximum: number(table.maximum) })}</p>}
        <button type="button" className="loan-primary loan-borrow" disabled={!valid || busy} onClick={() => void borrow(coins)}>
          {t('event.loanBorrow', { price: money(price) })}
        </button>
        {(done || message) && <div className="loan-status" role="status">
          {done && <div>{done}</div>}
          {message && <div className="casino-message">{message}</div>}
        </div>}
        <p className="loan-hint">{t('event.loanExpiryNote')}</p>
      </section>
      <section className="loan-card loan-list">
        <header>
          <span>{t('event.loanMine')}</span>
          <small>{t('event.casinoBalance', { wcoin: number(table.wcoin) })}</small>
        </header>
        {table.loans.length === 0
          ? <p className="loan-empty">{t('event.loanNone')}</p>
          : <ul>{table.loans.map(loan => <LoanRow key={loan.id} loan={loan} table={table} busy={busy} elapsed={elapsed} />)}</ul>}
      </section>
    </div>
  </NpcPanel>;
});
