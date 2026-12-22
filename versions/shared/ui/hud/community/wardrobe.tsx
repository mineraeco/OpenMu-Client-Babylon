import { observer } from 'mobx-react-lite';
import { t, type TextKey } from '@/i18n';
import { DYE_NUMBERS, dyeSwatch } from '@/controllers/actors/dyes';
import { ItemShop } from '@/modules/item_shop';
import { chooseDye, closeWardrobe, wardrobeState } from '@/modules/hero/wardrobe';
import { RailWindow } from './railWindow';

/** MekkaMU: the wardrobe (`src/modules/hero/wardrobe.ts`): the colours of the hero's wings and cape, armour and weapons. */

const colourName = (dye: number) => t(`wardrobe.colour${dye}` as TextKey);

const Row = observer(({ label, part }: { label: string; part: 'all' | 'armor' | 'weapon' }) => {
  const state = wardrobeState();
  const data = state?.data;
  // One colour for the wings and the cape, another for the armour (owner, 21 December 2026), another for the weapons (22 December).
  const current = part === 'armor' ? data?.armor ?? 0 : part === 'weapon' ? data?.weapon ?? 0 : data?.wing || data?.cape || 0;
  const owned = new Set(data?.owned ?? []);
  return <section className="wardrobe-row" role="radiogroup" aria-label={label}>
    <header><h3>{label}</h3><span>{current === 0 ? t('wardrobe.none') : colourName(current)}</span></header>
    <div className="wardrobe-swatches">
      <button type="button" role="radio" aria-checked={current === 0} className={current === 0 ? 'active' : undefined}
        disabled={!data || state?.busy} onClick={() => void chooseDye(0, part)}>
        <i className="wardrobe-swatch original" aria-hidden="true" /><span>{t('wardrobe.none')}</span>
      </button>
      {DYE_NUMBERS.map(dye => {
        const locked = !owned.has(dye);
        return <button key={dye} type="button" role="radio" aria-checked={current === dye}
          className={[current === dye ? 'active' : '', locked ? 'locked' : ''].join(' ').trim() || undefined}
          title={locked ? t('wardrobe.locked') : colourName(dye)} disabled={!data || state?.busy}
          onClick={() => (locked ? ItemShop.open || ItemShop.toggle() : void chooseDye(dye, part))}>
          <i className="wardrobe-swatch" style={{ background: dyeSwatch(dye) }} aria-hidden="true" />
          {locked && <b className="wardrobe-lock" aria-hidden="true">🔒</b>}
          <span>{colourName(dye)}</span>
        </button>;
      })}
    </div>
  </section>;
});

export const WardrobeMenu = observer(() => {
  const state = wardrobeState();
  if (!state) return null;
  return <RailWindow id="community-wardrobe" title={t('wardrobe.title')} onClose={closeWardrobe}>
    <p className="wardrobe-intro">{t('wardrobe.intro')}</p>
    <Row label={t('wardrobe.wings')} part="all" />
    <Row label={t('wardrobe.armor')} part="armor" />
    <Row label={t('wardrobe.weapon')} part="weapon" />
    {state.refusal && <p className="wardrobe-message" role="status">{t('wardrobe.failed')}</p>}
    <button type="button" className="wardrobe-buy" onClick={() => ItemShop.open || ItemShop.toggle()}>{t('wardrobe.buy')}</button>
  </RailWindow>;
});
