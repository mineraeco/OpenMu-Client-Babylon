import { useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { t, type TextKey } from '@/i18n';
import { ItemIcon } from '@/controllers/interface/components/item_icon';
import { Hero } from '@/modules/hero';
import { talismanRequest } from '@/modules/hero/hunting';
import { Social } from '@/modules/social/social';
import {
  JEWELS,
  JewelMix,
  STACK_SIZES,
  combineZen,
  dismantleZen,
  packedJewels,
  singleCount,
} from '@/modules/chaos_mix/jewelMix';

/**
 * MekkaMU: Lahap's jewel packs in the community HUD, one window with two tabs. Combine lists every jewel with
 * how many loose ones the bag holds and the 10 / 20 / 30 buttons; Undo lists the packs in the bag. A button
 * sends the request at once, with no OK box, and Lahap stays open. The server checks the jewels and the zen again.
 */

/** How long the buttons wait for the bag to change after a request, in milliseconds. */
const REQUEST_PAUSE_MS = 700;
/** One bar segment per 10 jewels, up to the biggest pack. */
const SEGMENT = STACK_SIZES[0];

/** MekkaMU: the talismans Lahap stacks by tens (owner, 22 December 2026); item names stay English. */
const TALISMANS = [{ num: 53, name: 'Talisman of Luck' }, { num: 96, name: 'Talisman of Chaos Assembly' }] as const;
const TALISMAN_STACK = 10;

const jewelName = (index: number) => t(`lahap.jewel.${index}` as TextKey);
const zen = (amount: number) => amount.toLocaleString();

/** A jewel's icon; a pack (`level` set) shows its own size, as in the inventory. */
const JewelIcon = observer(function JewelIcon({ jewel, badge, level }: { jewel: number; badge?: number; level?: number }) {
  const [group, num] = level !== undefined ? [12, JEWELS[jewel].packed] : JEWELS[jewel].single;
  return <span className="lahap-pack-icon" aria-hidden="true">
    <ItemIcon item={{ group, num, lvl: level }} />
    {badge ? <b>{badge}</b> : null}
  </span>;
});

export const CommunityLahap = observer(function CommunityLahap() {
  const [tab, setTab] = useState<'combine' | 'undo'>('combine');
  const [paused, setPaused] = useState(false);
  const items = Hero.items;
  const money = Hero.money;

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.isComposing || event.repeat || event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      JewelMix.exit();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);

  // The bag changed: the request was answered.
  useEffect(() => setPaused(false), [items]);
  useEffect(() => {
    if (!paused) return;
    const timer = setTimeout(() => setPaused(false), REQUEST_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [paused]);

  const send = (sent: boolean) => { if (sent) setPaused(true); };

  const loose = JEWELS.map((_, jewel) => ({ jewel, count: singleCount(items, jewel, Infinity) }));
  const looseTotal = loose.reduce((sum, row) => sum + row.count, 0);
  const rows = [...loose].sort((a, b) => b.count - a.count || a.jewel - b.jewel);
  const packs = packedJewels(items);
  const packedTotal = packs.reduce((sum, pack) => sum + (pack.level + 1) * SEGMENT, 0);
  const combine = tab === 'combine';
  const bagSlots = Object.entries(items).filter(([slot, item]) => item && Number(slot) >= 12);
  const looseTalismans = TALISMANS.map(talisman => ({ ...talisman,
    count: bagSlots.filter(([, item]) => item!.group === 14 && item!.num === talisman.num && (item!.durability ?? 1) <= 1).length }));
  const talismanStacks = bagSlots.flatMap(([slot, item]) => {
    const talisman = TALISMANS.find(entry => item!.group === 14 && item!.num === entry.num);
    return talisman && (item!.durability ?? 1) > 1 ? [{ slot: Number(slot), name: talisman.name, num: talisman.num, pieces: item!.durability ?? 1 }] : [];
  });
  const talisman = (kind: 'combine' | 'undo', count: number) => {
    setPaused(true);
    void talismanRequest(kind, count).then(answer => {
      if (answer.refusal === 'inventory') Social.errorMessage(t('serverMessage.inventoryFull'));
      else if (answer.refusal) Social.errorMessage(t('jewelMix.lacking'));
    }).catch(() => undefined);
  };

  return <div className="npc-prompt-layer community-lahap" data-no-drag>
    <section role="dialog" aria-modal="true" aria-label={t('lahap.packTitle')} className="lahap-pack">
      <header>
        <h2>{t('lahap.packTitle')}</h2>
        <button type="button" className="lahap-pack-close" aria-label={t('lahap.close')} onClick={() => JewelMix.exit()}>✕</button>
      </header>

      <div className="lahap-pack-summary">
        <span className="lahap-pack-cluster" aria-hidden="true">
          <JewelIcon jewel={0} /><JewelIcon jewel={1} /><JewelIcon jewel={2} />
        </span>
        {combine
          ? <p>{t('lahap.packHint')}<small>{t('lahap.looseCount', { count: looseTotal })}</small></p>
          : <p>{t('lahap.packSummary', { packs: packs.length, jewels: packedTotal })}</p>}
      </div>

      <nav className="lahap-pack-tabs">
        <button type="button" aria-pressed={combine} onClick={() => setTab('combine')}>{t('lahap.tabCombine')}</button>
        <button type="button" aria-pressed={!combine} onClick={() => setTab('undo')}>
          {t('lahap.tabUndo')}{packs.length > 0 && <b className="lahap-pack-count">{packs.length}</b>}
        </button>
      </nav>

      <div className="lahap-pack-list">
        {combine ? rows.map(({ jewel, count }) =>
          <div key={jewel} className={`lahap-pack-row${count ? '' : ' is-empty'}`}>
            <JewelIcon jewel={jewel} badge={count} />
            <div className="lahap-pack-name"><span>{jewelName(jewel)}</span></div>
            <div className="lahap-pack-sizes">
              {STACK_SIZES.map(size =>
                <button type="button" key={size} title={t('lahap.combineCount', { count: size, zen: zen(combineZen(size)) })}
                  disabled={paused || count < size || money < combineZen(size)}
                  onClick={() => send(JewelMix.combineNow(jewel, size))}>{size}</button>)}
            </div>
          </div>).concat(looseTalismans.map(entry =>
          <div key={`talisman-${entry.num}`} className={`lahap-pack-row${entry.count ? '' : ' is-empty'}`}>
            <span className="lahap-pack-icon" aria-hidden="true"><ItemIcon item={{ group: 14, num: entry.num }} />{entry.count ? <b>{entry.count}</b> : null}</span>
            <div className="lahap-pack-name"><span>{entry.name}</span></div>
            <div className="lahap-pack-sizes">
              <button type="button" disabled={paused || entry.count < TALISMAN_STACK}
                onClick={() => talisman('combine', entry.num)}>{TALISMAN_STACK}</button>
            </div>
          </div>))
          : packs.length || talismanStacks.length ? [...packs.map(pack =>
            <div key={pack.slot} className="lahap-pack-row">
              <JewelIcon jewel={pack.jewel} level={pack.level} />
              <div className="lahap-pack-name">
                <span>{t('lahap.packOf', { name: jewelName(pack.jewel) })}</span>
              </div>
              <button type="button" className="lahap-pack-undo" disabled={paused || money < dismantleZen()}
                onClick={() => send(JewelMix.dismantleNow(pack.slot))}>{t('lahap.undo')}</button>
            </div>), ...talismanStacks.map(stack =>
            <div key={`talisman-${stack.slot}`} className="lahap-pack-row">
              <span className="lahap-pack-icon" aria-hidden="true"><ItemIcon item={{ group: 14, num: stack.num, durability: stack.pieces }} /><b>{stack.pieces}</b></span>
              <div className="lahap-pack-name"><span>{stack.name}</span></div>
              <button type="button" className="lahap-pack-undo" disabled={paused}
                onClick={() => talisman('undo', stack.slot)}>{t('lahap.undo')}</button>
            </div>)]
            : <p className="lahap-pack-empty">{t('lahap.noPacks')}</p>}
      </div>

      <footer>
        <span>{combine ? t('lahap.feeCombine', { zen: zen(combineZen(SEGMENT)) }) : t('lahap.feeUndo', { zen: zen(dismantleZen()) })}</span>
        {/* MekkaMU: every jewel and pack of the bag into the fewest packs, a 10 and a 20 make a 30 (owner, 22 December 2026). */}
        <button type="button" className="lahap-pack-group" title={t('jewelGroup.hint')} disabled={paused}
          onClick={() => { setPaused(true); void JewelMix.group('bag'); }}>{t('jewelGroup.button')}</button>
      </footer>
    </section>
  </div>;
});
