import { observer } from 'mobx-react-lite';
import { t } from '@/i18n';
import { devilSquareClock } from '@/modules/events/devilSquare';
import { EVENT_TEXT } from '@/modules/events/recipes';

/**
 * MekkaMU: the clock shown inside the Devil Square: the time until the round starts or ends,
 * the wave and the round's own scores. The state comes from the server's mini game status
 * (`src/modules/events/devilSquare.ts`).
 */

/** How many of the round's scores the clock lists. */
const SHOWN_SCORES = 5;

function clock(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export const DevilSquareClock = observer(() => {
  const ds = devilSquareClock();
  if (!ds) return null;
  const { status, startsIn, endsIn } = ds;
  const waiting = status.startsIn !== null;
  const label = waiting ? t('event.dsStartsIn') : endsIn > 0 ? t('event.dsEndsIn') : t('event.dsEnding');
  const seconds = waiting ? startsIn : endsIn;

  // One line for the wave and the round's own score keeps the clock small (MekkaMU asked for less text).
  const progress = [
    !waiting && status.waves > 0 ? t('event.dsWave', { wave: Math.max(1, status.wave), total: status.waves }) : null,
    status.score !== null ? t('event.dsScore', { score: status.score }) : null,
  ].filter(part => part !== null);

  return <aside className="kanturu-phase-clock devil-square-clock" aria-label={EVENT_TEXT.devilSquare}>
    <header>
      <strong>{label}</strong>
      {seconds > 0 && <time>{clock(seconds)}</time>}
    </header>
    {progress.length > 0 && <div>{progress.join(' · ')}</div>}
    {status.scores && status.scores.length > 0 && <ol className="devil-square-clock-scores">
      {status.scores.slice(0, SHOWN_SCORES).map(s => <li key={`${s.rank}-${s.name}`}>
        <span>{s.rank}. {s.name}</span>
        <span>{s.score}</span>
      </li>)}
    </ol>}
    <small>{t('event.dsPrizes')}</small>
  </aside>;
});
