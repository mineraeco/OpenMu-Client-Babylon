import { observer } from 'mobx-react-lite';
import { useEffect, useState } from 'react';
import { i18n, t } from '@/i18n';
import { events } from '@/modules/events';
import { bichoAnimalName, bichoDezenas, bichoState, placeBicho } from '@/modules/events/bicho';
import type { BichoDraw, BichoState } from '@/modules/hero/hunting';
import { NpcPanel } from '../_shared/npcPanel';

/**
 * MekkaMU: the Bicheiro's window in the bar of Lorencia (`src/modules/events/bicho.ts`), laid out wide: the 25
 * animals on the left, the last draw and the bet on the right.
 */

const STAKES = [10, 100, 500, 1000, 5000];

const number = (value: number) => value.toLocaleString(i18n.language);

/** The head of an animal's monster (`./bicho/<monster>.webp`). */
function headUrl(monster: number | undefined): string | undefined {
  return monster === undefined ? undefined : new URL(`./bicho/${monster}.webp`, import.meta.url).href;
}

/** `3h 05m`, or `4m 10s` in the last hour. */
function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s % 60).padStart(2, '0')}s`;
}

/** `20/12` in the hero's language, and the draw's hour when it has one: `20/12 16h`. */
function dayText(day: string, hour?: number): string {
  const date = new Date(`${day}T12:00:00`);
  const text = Number.isNaN(date.getTime()) ? day : date.toLocaleDateString(i18n.language, { day: '2-digit', month: '2-digit' });
  return hour === undefined ? text : `${text} ${hour}h`;
}

/** The draw hours, `4h, 10h, 16h, 22h`. */
const hoursText = (hours: readonly number[]) => hours.map(hour => `${hour}h`).join(', ');

const Head = ({ table, group, size }: { table: BichoState; group: number; size: number }) =>
  <img className="bicho-head" src={headUrl(table.animals[group - 1])} alt="" draggable={false}
    style={{ width: size, height: size, minWidth: size }} />;

const LastDraw = observer(({ table, draw }: { table: BichoState; draw: BichoDraw | undefined }) => {
  if (!draw) return null;
  return <section className="bicho-card bicho-last">
    <header>{t('event.bichoLast', { day: dayText(draw.day, draw.hour) })}</header>
    <div className="bicho-drawn">
      <Head table={table} group={draw.animal} size={52} />
      <b>{String(draw.number).padStart(2, '0')}</b>
      <span>{bichoAnimalName(table, draw.animal)}<small>{t('event.bichoGroup', { group: draw.animal })}</small></span>
    </div>
    {draw.winners.length === 0
      ? <p className="bicho-quiet">{t('event.bichoNoWinner')}</p>
      : <ul className="bicho-lines">
        {draw.winners.map((winner, index) => <li key={index}>
          <span>{winner.character}</span>
          <b>+{number(winner.prize)}</b>
        </li>)}
      </ul>}
  </section>;
});

export const BichoCard = observer(() => {
  const bicho = bichoState();
  const [group, setGroup] = useState(0);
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
  const room = Math.max(0, table.dailyLimit - table.spent);
  const ready = table.open && !betting && group > 0 && stake >= table.minimum && stake <= table.wcoin && stake <= room;
  const used = table.dailyLimit > 0 ? Math.min(1, table.spent / table.dailyLimit) : 0;

  const bet = async () => {
    if (ready) await placeBicho(group, stake);
  };

  return <NpcPanel id="bicho" width={800} height={600} title={t('event.bichoTitle')} onClose={() => events.closeAll()}>
    <div className="bicho-layout">
      <section className="bicho-board">
        <p className="bicho-rules">{t('event.bichoRules', { hours: hoursText(table.drawHours), pay: table.pay })}</p>
        <div className="bicho-animals" role="radiogroup" aria-label={t('event.bichoPick')}>
          {table.animals.map((_, index) => {
            const animal = index + 1;
            return <button key={animal} type="button" role="radio" aria-checked={group === animal} disabled={!table.open}
              className={group === animal ? 'active' : undefined} onClick={() => setGroup(animal)}>
              <Head table={table} group={animal} size={44} />
              <b>{bichoAnimalName(table, animal)}</b>
              <small>{bichoDezenas(animal).join(' ')}</small>
            </button>;
          })}
        </div>
      </section>
      <aside className="bicho-side">
        <p className={`bicho-clock${table.open ? '' : ' closed'}`}>
          {table.open ? t('event.bichoClosesIn', { time: clock(left) }) : t('event.bichoReopensIn', { time: clock(left) })}
        </p>
        <LastDraw table={table} draw={table.draws[0]} />
        {table.open && <section className="bicho-card bicho-bet">
          <header>{t('event.bichoPick')}</header>
          <div className="bicho-choice">
            {group > 0
              ? <><Head table={table} group={group} size={40} /><span><b>{bichoAnimalName(table, group)}</b><small>{bichoDezenas(group).join(' ')}</small></span></>
              : <span className="bicho-quiet">{t('event.bichoGuess')}</span>}
          </div>
          <label className="bicho-field">{t('event.bichoStake')}
            <input type="number" min={table.minimum} max={room} step={10} value={stake}
              onChange={event => setStake(Math.max(0, Math.floor(Number(event.target.value) || 0)))} />
          </label>
          <div className="bicho-stakes">
            {STAKES.filter(value => value <= table.dailyLimit).map(value => <button key={value} type="button"
              className={stake === value ? 'active' : undefined} onClick={() => setStake(value)}>{number(value)}</button>)}
          </div>
          <div className="bicho-prize">{t('event.bichoPrize', { prize: number(stake * table.pay) })}</div>
          <button type="button" className="bicho-place" disabled={!ready} onClick={() => void bet()}>
            {t('event.bichoPlace')} · {number(stake)} WCoin
          </button>
          <div className="bicho-meter" aria-hidden="true"><i style={{ width: `${used * 100}%` }} /></div>
          <div className="bicho-quiet">{t('event.bichoToday', { spent: number(table.spent), limit: number(table.dailyLimit) })}</div>
          <div className="bicho-quiet">{t('event.casinoBalance', { wcoin: number(table.wcoin) })}</div>
        </section>}
        {(placed || message) && <div className="bicho-status" role="status">
          {placed && <div>{t('event.bichoPlaced')}</div>}
          {message && <div className="casino-message">{message}</div>}
        </div>}
        {table.bets.length > 0 && <section className="bicho-card">
          <header>{t('event.bichoMine')}</header>
          <ul className="bicho-lines">
            {table.bets.map((item, index) => <li key={index}>
              <span><Head table={table} group={item.animal} size={20} />{bichoAnimalName(table, item.animal)} · {item.character}</span>
              <b>{number(item.amount)}</b>
            </li>)}
          </ul>
        </section>}
        {table.draws.length > 1 && <details className="bicho-card bicho-history">
          <summary>{t('event.bichoHistory')}</summary>
          <ul className="bicho-lines">
            {table.draws.map(draw => <li key={`${draw.day}-${draw.hour}`}>
              <span>{dayText(draw.day, draw.hour)} · <b>{String(draw.number).padStart(2, '0')}</b> {bichoAnimalName(table, draw.animal)}</span>
              <small>{t('event.bichoPaid', { paid: number(draw.paid) })}</small>
            </li>)}
          </ul>
        </details>}
      </aside>
    </div>
  </NpcPanel>;
});
