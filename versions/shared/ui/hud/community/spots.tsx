import { useEffect, useMemo, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { t } from '@/i18n';
import { Ecs } from '@/ecs/current';
import { huntingSpots, type HuntingSpotList } from '@/modules/hero/hunting';
import { SpotTravel } from '@/modules/hero/spotTravel';
import { RailWindow } from './railWindow';
import { spotLabels } from './spotLabels';

/** MekkaMU: the server's own hunting spots by map, each with Go: move, walk there and start the helper. */
export const SpotsMenu = observer(function SpotsMenu({ onClose }: { onClose: () => void }) {
  const [list, setList] = useState<HuntingSpotList | null>(null);
  const [failed, setFailed] = useState(false);
  const [map, setMap] = useState<number | null>(null);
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
  const target = SpotTravel.target;
  return <RailWindow id="community-spots" title={t('spots.title')} onClose={onClose}>
    {!list ? <p className="world-event-message" role="status">{failed ? t('spots.unavailable') : t('quest.waitingServer')}</p> : <>
      <label className="spots-map">{t('spots.map')}
        <select value={map ?? ''} onChange={e => setMap(Number(e.target.value))}>
          {maps.map(number => <option key={number} value={number}>{list.maps[number] ?? `Map ${number}`}</option>)}
        </select>
      </label>
      <div className="world-event-scroll spots-scroll" onWheel={e => e.stopPropagation()}>
        <table>
          <thead><tr><th>{t('spots.monster')}</th><th>{t('spots.level')}</th><th>{t('spots.place')}</th><th /></tr></thead>
          <tbody>{shown.map((spot, i) => {
            const going = target?.map === spot.map && target.x === spot.x && target.y === spot.y;
            return <tr key={`${spot.x}/${spot.y}/${spot.monster}`} className={going ? 'is-going' : undefined}>
              <th>{labels[i]}</th><td>{spot.level}</td><td>{spot.x}, {spot.y}</td>
              <td><button type="button" aria-pressed={going} onClick={() => going ? SpotTravel.cancel() : SpotTravel.start(spot)}>
                {going ? t('spots.stop') : t('spots.go')}</button></td>
            </tr>;
          })}</tbody>
        </table>
      </div>
    </>}
  </RailWindow>;
});
