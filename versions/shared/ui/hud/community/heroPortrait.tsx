import { useEffect, useState, type ReactNode } from 'react';
import { observer } from 'mobx-react-lite';
import { MapPlayerNetClassToModelClass } from '@/controllers/actors/mapPlayerNetClassToModelClass';
import { InventoryConstants } from '@/core/inventoryConstants';
import { i18n, t } from '@/i18n';
import { watchExperienceRate, type ExperienceRates } from '@/modules/hero/experienceRate';
import { inMasterProgression, masterExperience } from '@/modules/skills/masterLevel';
import { Hero } from '@/modules/hero';
import { VipMembership } from './vipMembership';
import { serverSetting } from '@/modules/servers/serverManifest';
import { classPortraitUrl } from './classPortraitUrl';
import { getClassName } from '@/modules/hero/characterStats';

export const HeroPortrait = observer(({ children }: { children?: ReactNode }) => {
  const model = MapPlayerNetClassToModelClass(Hero.charClass);
  const [rates, setRates] = useState<ExperienceRates | null>(null);
  const equipment = Hero.items.slice(0, InventoryConstants.EquippableSlotsCount)
    .map(item => item && `${item.group}/${item.num}/${item.lvl}/${(item.durability ?? 0) > 0}`).join(',');
  const name = Hero.name;
  const master = inMasterProgression();
  useEffect(() => watchExperienceRate(setRates), [name, model, master, equipment]);
  const number = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 3 });
  const multiplier = (value?: number) => value === undefined ? '–' : `${number.format(value)}×`;
  const portrait = <img className="hero-portrait" width={76} height={76} draggable={false}
      src={classPortraitUrl(model)} alt={getClassName(Hero.charClass)} />;
  const experience = <details className="hero-xp"><summary>XP {multiplier(rates?.effective)}</summary>
      <dl>
        <dt>{t('gm.kind.server')}</dt><dd>{multiplier(rates?.server)}</dd>
        {rates?.party !== undefined && rates.party > 1 && <>
          <dt title={t('community.partyBonusHelp')}>{t('community.partyBonus')}</dt>
          <dd>+{number.format(Math.round((rates.party - 1) * 1000) / 10)}%</dd>
        </>}
        <dt>{name}</dt><dd>{multiplier(rates?.effective)}</dd>
        <dt>{t('exp.title')}{master && ' (ML)'}</dt>
        <dd>{number.format(master ? masterExperience().current : Hero.exp)}</dd>
      </dl>
    </details>;
  return <div className="hero-identity">{serverSetting('vipMembership')
    ? <VipMembership key={name} portrait={portrait} experience={experience} />
    : <>{portrait}{experience}</>}{children}</div>;
});
