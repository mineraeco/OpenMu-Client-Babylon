import { useEffect, useMemo, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { t } from '@/i18n';
import { Ecs } from '@/ecs/current';
import { LocalStorage } from '@/core/localStorage';
import { huntingSpots, type HuntingSpot, type HuntingSpotList } from '@/modules/hero/hunting';
import { SpotTravel } from '@/modules/hero/spotTravel';
import { RailWindow } from './railWindow';
import { spotKey, spotLabels, spotLabelsByKey, spotMapName } from './spotLabels';

const FAVORITES_KEY = 'mekkamu.spots.favorites';

function loadFavorites(): string[] {
  try {
    const saved: unknown = JSON.parse(LocalStorage.load(FAVORITES_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((key): key is string => typeof key === 'string') : [];
  } catch {
    return [];
  }
}

/** MekkaMU: the server's own hunting spots by map, each with Go: move, walk there and start the helper. */
export const SpotsMenu = observer(function SpotsMenu({ onClose }: { onClose: () => void }) {
  const [list, setList] = useState<HuntingSpotList | null>(null);
  const [failed, setFailed] = useState(false);
  const [map, setMap] = useState<number | null>(null);
  const [favorites, setFavorites] = useState(loadFavorites);
  useEffect(() => {
    let live = true;
    huntingSpots().then(result => {
      if (!live) return;
      setList(result);
      const here = result.spots.find(spot => spot.map === Ecs.world?.mapIndex);
      setMap((here ?? result.spots[0])?.map ?? null);
    }).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, []);
  const maps = useMemo(() => [...new Set(list?.spots.map(spot => spot.map))], [list]);
  const shown = useMemo(() => list?.spots.filter(spot => spot.map === map) ?? [], [list, map]);
  const labels = useMemo(() => spotLabels(shown), [shown]);
  const allLabels = useMemo(() => spotLabelsByKey(list?.spots ?? []), [list]);
  // In the order they were starred; a spot the server no longer has drops out of the cards.
  const starred = useMemo(() => favorites
    .map(key => list?.spots.find(spot => spotKey(spot) === key))
    .filter((spot): spot is HuntingSpot => spot !== undefined), [favorites, list]);
  const target = SpotTravel.target;
  const toggleFavorite = (spot: HuntingSpot) => {
    const key = spotKey(spot);
    const next = favorites.includes(key) ? favorites.filter(k => k !== key) : [...favorites, key];
    setFavorites(next);
    LocalStorage.save(FAVORITES_KEY, JSON.stringify(next));
  };
  const isGoing = (spot: HuntingSpot) => target?.map === spot.map && target.x === spot.x && target.y === spot.y;
  const goButton = (spot: HuntingSpot) => {
    const going = isGoing(spot);
    return <button type="button" aria-pressed={going} onClick={() => going ? SpotTravel.cancel() : SpotTravel.start(spot)}>
      {going ? t('spots.stop') : t('spots.go')}</button>;
  };
  const star = (spot: HuntingSpot) => {
    const on = favorites.includes(spotKey(spot));
    const label = t(on ? 'spots.unfavorite' : 'spots.favorite');
    return <button type="button" className={`spots-star${on ? ' is-on' : ''}`} aria-pressed={on} aria-label={label} title={label}
      onClick={() => toggleFavorite(spot)}>{on ? '★' : '☆'}</button>;
  };
  return <RailWindow id="community-spots" title={t('spots.title')} onClose={onClose}>
    {!list ? <p className="world-event-message" role="status">{failed ? t('spots.unavailable') : t('quest.waitingServer')}</p> : <>
      {starred.length > 0 && <section className="spots-favorites" aria-label={t('spots.favorites')}>
        {starred.map(spot => <div key={spotKey(spot)} className={`spots-card${isGoing(spot) ? ' is-going' : ''}`}>
          {star(spot)}
          <span className="spots-card-text">
            <small>{spotMapName(spot.map, list.maps[spot.map])}</small>
            <b>{allLabels.get(spotKey(spot)) ?? spot.name}</b>
          </span>
          {goButton(spot)}
        </div>)}
      </section>}
      <label className="spots-map">{t('spots.map')}
        <select value={map ?? ''} onChange={e => setMap(Number(e.target.value))}>
          {maps.map(number => <option key={number} value={number}>{spotMapName(number, list.maps[number])}</option>)}
        </select>
      </label>
      <div className="world-event-scroll spots-scroll" onWheel={e => e.stopPropagation()}>
        <table>
          <thead><tr><th /><th>{t('spots.monster')}</th><th>{t('spots.level')}</th><th>{t('spots.place')}</th><th /></tr></thead>
          <tbody>{shown.map((spot, i) => <tr key={spotKey(spot)} className={isGoing(spot) ? 'is-going' : undefined}>
            <td className="spots-star-cell">{star(spot)}</td>
            <th>{labels[i]}</th><td>{spot.level}</td><td>{spot.x}, {spot.y}</td>
            <td>{goButton(spot)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </>}
  </RailWindow>;
});
