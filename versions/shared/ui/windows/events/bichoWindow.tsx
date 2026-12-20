import { observer } from 'mobx-react-lite';
import { useEffect, useState } from 'react';
import { i18n, t } from '@/i18n';
import { events } from '@/modules/events';
import { bichoAnimalName, bichoDezenas, bichoGuessText, bichoState, placeBicho } from '@/modules/events/bicho';
import type { BichoDraw, BichoKind } from '@/modules/hero/hunting';
import { NpcPanel } from '../_shared/npcPanel';

/** MekkaMU: the Bicheiro's window in the bar of Lorencia (`src/modules/events/bicho.ts`): the last number, the bet and the history. */

const KINDS: BichoKind[] = [1, 2, 3, 4];
const STAKES = [10, 50, 100, 500, 1000];

const number = (value: number) => value.toLocaleString(i18n.language);

/** `3h 05m`, or `4m 10s` in the last hour. */
function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s % 60).padStart(2, '0')}s`;
}

/** `20/12` in the hero's language. */
function dayText(day: string): string {
  const date = new Date(`${day}T12:00:00`);
  return Number.isNaN(date.getTime()) ? day : date.toLocaleDateString(i18n.language, { day: '2-digit', month: '2-digit' });
}

function kindName(kind: BichoKind): string {
  return t(`event.bichoKind${kind}` as 'event.bichoKind1');
}

const LastDraw = observer(({ draw, animals }: { draw: BichoDraw | undefined; animals: number[] }) => {
  if (!draw) return null;
  return <section className="bicho-last">
    <div className="npc-meta">{t('event.bichoLast', { day: dayText(draw.day) })}</div>
    <div className="bicho-drawn">
      <b>{String(draw.number).padStart(4, '0')}</b>
      <span>{bichoAnimalName({ animals }, draw.animal)} <small>({t('event.bichoGroup', { group: draw.animal })})</small></span>
    </div>
    {draw.winners.length === 0
      ? <div className="npc-meta">{t('event.bichoNoWinner')}</div>
      : <ul className="bicho-winners">
        {draw.winners.map((winner, index) => <li key={index}>
          <span>{winner.character} · {kindName(winner.kind)} {bichoGuessText({ animals }, winner.kind, winner.guess)}</span>
          <b>{number(winner.prize)} WCoin</b>
        </li>)}
      </ul>}
  </section>;
});

export const BichoCard = observer(() => {
  const bicho = bichoState();
  const [kind, setKind] = useState<BichoKind>(1);
  const [group, setGroup] = useState(1);
  const [digits, setDigits] = useState('');
  const [stake, setStake] = useState(10);
  // The server's countdown, run on by the clock from when the window opened.
  const [opened, setOpened] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const table = bicho?.table;
  useEffect(() => setOpened(Date.now()), [table]);
  useEffect(() => {
    if (!table) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [table]);
  if (!bicho || !table) return null;
  const { betting, message, placed } = bicho;
  const left = table.seconds - (now - opened) / 1000;
  const pay = table.pays[kind - 1] ?? 0;
  const kindLimit = table.kindLimits[kind - 1] ?? 0;
  const guess = kind === 1 ? group : Number.parseInt(digits, 10);
  // What the account bet on this kind today, for the kind's own limit.
  const kindSpent = table.bets.filter(item => item.kind === kind).reduce((sum, item) => sum + item.amount, 0);
  const ready = table.open && !betting && Number.isInteger(guess) && (kind === 1 || digits.length > 0)
    && stake >= table.minimum && stake <= table.wcoin && table.spent + stake <= table.dailyLimit
    && (kindLimit === 0 || kindSpent + stake <= kindLimit);

  const bet = async () => {
    if (!ready) return;
    if (await placeBicho(kind, guess, stake)) setDigits('');
  };

  return <NpcPanel id="bicho" width={440} height={600} title={t('event.bichoTitle')} onClose={() => events.closeAll()}>
    <p>{t('event.bichoRules', {
      hour: table.drawHour, animal: number(table.pays[0] ?? 0), two: number(table.pays[1] ?? 0),
      three: number(table.pays[2] ?? 0), four: number(table.pays[3] ?? 0),
    })}</p>
    <p className="npc-meta bicho-clock">{table.open ? t('event.bichoClosesIn', { time: clock(left) }) : t('event.bichoReopensIn', { time: clock(left) })}</p>
    <LastDraw draw={table.draws[0]} animals={table.animals} />
    {table.open && <section className="bicho-form">
      <div className="bicho-kinds" role="tablist">
        {KINDS.map(option => <button key={option} type="button" role="tab" aria-selected={kind === option}
          className={kind === option ? 'active' : undefined} onClick={() => setKind(option)}>
          {kindName(option)} <small>{number(table.pays[option - 1] ?? 0)}x</small>
        </button>)}
      </div>
      {kind === 1
        ? <div className="bicho-animals">
          {table.animals.map((_, index) => <button key={index} type="button" className={group === index + 1 ? 'active' : undefined}
            onClick={() => setGroup(index + 1)}>
            <b>{index + 1}. {bichoAnimalName(table, index + 1)}</b>
            <small>{bichoDezenas(index + 1).join(' ')}</small>
          </button>)}
        </div>
        : <label className="bicho-field">{t('event.bichoNumber')}
          <input inputMode="numeric" maxLength={kind} placeholder={'0'.repeat(kind)} value={digits}
            onChange={event => setDigits(event.target.value.replace(/\D/g, '').slice(0, kind))} />
        </label>}
      <label className="bicho-field">{t('event.bichoStake')}
        <input type="number" min={table.minimum} max={table.dailyLimit} step={10} value={stake}
          onChange={event => setStake(Math.max(0, Math.floor(Number(event.target.value) || 0)))} />
      </label>
      <div className="bicho-stakes">
        {STAKES.filter(value => value <= table.dailyLimit).map(value => <button key={value} type="button" onClick={() => setStake(value)}>{number(value)}</button>)}
      </div>
      <div className="npc-meta">{t('event.bichoPrize', { prize: number(stake * pay) })}</div>
      {kindLimit > 0 && <div className="npc-meta">{t('event.bichoKindMax', { max: number(kindLimit) })}</div>}
      <div className="npc-meta">{t('event.bichoToday', { spent: number(table.spent), limit: number(table.dailyLimit) })}</div>
      <div className="npc-meta">{t('event.casinoBalance', { wcoin: number(table.wcoin) })}</div>
      <button type="button" className="bicho-place" disabled={!ready} onClick={() => void bet()}>
        {t('event.bichoPlace')} ({number(stake)} WCoin)
      </button>
    </section>}
    <div className="casino-result" role="status">
      {placed && <div>{t('event.bichoPlaced')}</div>}
      {message && <div className="casino-message">{message}</div>}
    </div>
    {table.bets.length > 0 && <section>
      <div className="npc-meta">{t('event.bichoMine')}</div>
      <ul className="bicho-winners">
        {table.bets.map((item, index) => <li key={index}>
          <span>{kindName(item.kind)} {bichoGuessText(table, item.kind, item.guess)} · {item.character}</span>
          <b>{number(item.amount)} WCoin</b>
        </li>)}
      </ul>
    </section>}
    {table.draws.length > 1 && <details className="casino-chances">
      <summary>{t('event.bichoHistory')}</summary>
      <ul className="casino-table">
        {table.draws.map(draw => <li key={draw.day}>
          <span>{dayText(draw.day)} · <b>{String(draw.number).padStart(4, '0')}</b> {bichoAnimalName(table, draw.animal)}</span>
          <b>{t('event.bichoPaid', { paid: number(draw.paid) })}</b>
        </li>)}
      </ul>
    </details>}
  </NpcPanel>;
});
