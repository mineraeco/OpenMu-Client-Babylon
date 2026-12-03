import { useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import { t, type TextKey } from '@/i18n';
import { ItemIcon } from '@/controllers/interface/components/item_icon';
import { Hero } from '@/modules/hero';
import { JEWELS, JewelMix, STACK_SIZES, combineZen, singleCount } from '@/modules/chaos_mix/jewelMix';
import { monsterDisplayName } from '@versions/shared/monsters/monstersDatabase';
import { NpcPrompt } from '../_shared/npcPanel';

const jewelName = (index: number) => t(`lahap.jewel.${index}` as TextKey);

function jewelIcon(index: number) {
  const [group, num] = JEWELS[index].single;
  return <span className="lahap-icon" aria-hidden="true"><ItemIcon item={{ group, num }} /></span>;
}

export const CommunityLahap = observer(function CommunityLahap() {
  const { box, jewel, selected, packed } = JewelMix;
  const combining = box === 'menu' || box === 'combine';
  const checking = box === 'combineCheck' || box === 'dismantleCheck';

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.isComposing || event.repeat) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (checking) JewelMix.cancelCheck();
        else JewelMix.exit();
      } else if (checking && event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        JewelMix.confirm();
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [checking]);

  const done = <button type="button" onClick={() => JewelMix.exit()}>{t('lahap.close')}</button>;
  const confirm = <>
    <button type="button" onClick={() => JewelMix.cancelCheck()}>{t('common.cancel')}</button>
    <button type="button" onClick={() => JewelMix.confirm()}>{t('common.ok')}</button>
  </>;

  let content;
  if (checking) {
    const combine = box === 'combineCheck';
    const count = combine ? JewelMix.size : ((packed[selected]?.level ?? 0) + 1) * 10;
    content = <>
      <div className="lahap-review">{jewelIcon(jewel)}<p>
        {t(combine ? 'prompt.bundleAsk' : 'prompt.unbundleAsk', { name: jewelName(jewel), count })}
      </p></div>
      <p className="lahap-cost">{t(combine ? 'lahap.cost' : 'lahap.dismantleCost', { zen: JewelMix.zen.toLocaleString() })}</p>
    </>;
  } else {
    content = <>
      <nav className="lahap-tabs">
        <button type="button" aria-pressed={combining} onClick={() => JewelMix.chooseCombine()}>{t('lahap.combineTitle')}</button>
        <button type="button" aria-pressed={!combining} onClick={() => JewelMix.chooseDismantle(true)}>{t('lahap.dismantleTitle')}</button>
      </nav>
      <p>{t(combining ? 'lahap.selectCombine' : 'lahap.selectDismantle')}</p>
      <div className="lahap-choices">
        {combining ? JEWELS.map((_, i) =>
          <button type="button" key={i} aria-pressed={jewel === i} onClick={() => {
            if (box === 'menu') JewelMix.chooseCombine();
            JewelMix.chooseJewel(i);
          }}>
            {jewelIcon(i)}<span>{jewelName(i)}</span><small>{singleCount(Hero.items, i, Infinity)}</small>
          </button>
        ) : packed.map((entry, i) =>
          <button type="button" key={entry.slot} aria-pressed={selected === i} onClick={() => JewelMix.select(i)}>
            {jewelIcon(entry.jewel)}<span>{jewelName(entry.jewel)}</span><b>×{(entry.level + 1) * 10}</b>
          </button>
        )}
      </div>
      {!combining && !packed.length && <p>{t('common.none')}</p>}
      {combining && jewel >= 0 && <div className="lahap-sizes">
        {STACK_SIZES.map((count, i) =>
          <button type="button" key={count} disabled={singleCount(Hero.items, jewel, count) < count} onClick={() => JewelMix.chooseSize(i)}>
            <b>×{count}</b><span>{combineZen(count).toLocaleString()} Zen</span>
          </button>
        )}
      </div>}
    </>;
  }

  return <div className="community-lahap"><NpcPrompt
    title={checking ? t(box === 'combineCheck' ? 'lahap.combineTitle' : 'lahap.dismantleTitle') : monsterDisplayName(256, 'Lahap')}
    actions={checking ? confirm : <>{done}{!combining && <button type="button" disabled={selected < 0} onClick={() => JewelMix.dismantle()}>{t('lahap.disband')}</button>}</>}
  >{content}</NpcPrompt></div>;
});
