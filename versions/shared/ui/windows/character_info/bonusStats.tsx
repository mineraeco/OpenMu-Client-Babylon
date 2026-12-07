import { observer } from 'mobx-react-lite';
import { i18n, t } from '@/i18n';
import type { CharacterTotals } from '@/modules/hero/experienceRate';

type Props = Pick<CharacterTotals, 'bonuses' | 'gear'> & {
  chances?: Pick<CharacterTotals, 'critical' | 'excellent' | 'twice' | 'ignore'>;
};
type Row = readonly [string, string];

type Bonuses = NonNullable<CharacterTotals['bonuses']>;

/**
 * The reductions of the damage taken, in the order the server applies them (armor, the factor of wings
 * and options, then Soul Barrier on what is left), and their product: Soul Barrier shows only while
 * it is active, the total only when more than one source reduces.
 */
export function damageTaken(bonuses: Bonuses): [`charInfo.bonus.${'armorReduction' | 'receiveDecrease' | 'soulBarrier' | 'totalReduction'}`, number][] {
  const parts: [`charInfo.bonus.${'armorReduction' | 'receiveDecrease' | 'soulBarrier'}`, number][] = [['charInfo.bonus.armorReduction', bonuses.armorReduction]];
  if (bonuses.receiveDecrease) parts.push(['charInfo.bonus.receiveDecrease', bonuses.receiveDecrease]);
  if (bonuses.soulBarrier) parts.push(['charInfo.bonus.soulBarrier', bonuses.soulBarrier]);
  const sources = parts.filter(([, value]) => value > 0);
  if (sources.length < 2) return parts;
  const total = 1 - sources.reduce((left, [, value]) => left * (1 - value), 1);
  return [...parts, ['charInfo.bonus.totalReduction', total]];
}

export const BonusStats = observer(function BonusStats({ bonuses, gear, chances }: Props) {
  if (!bonuses && !gear && !chances) return null;
  const percent = new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 2 });
  const amount = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 });
  const gearRows = (labels: Row[]): Row[] => labels.flatMap(([key, label]) => {
    const bonus = gear?.[key];
    if (!bonus) return gear && (key === 'hp' || key === 'mp') ? [[label, amount.format(0)] as const] : [];
    const values = [bonus.flat && amount.format(bonus.flat), bonus.rate && percent.format(bonus.rate)]
      .filter((value): value is string => typeof value === 'string')
      .map(value => value.startsWith('-') ? value : '+' + value);
    return [[label, values.join(' / ')] as const];
  });
  const section = (heading: string, rows: Row[]) => rows.length > 0 && <section>
    <h4>{heading}</h4>
    {rows.map(([label, value]) => <div className="player-rate" key={label}><span>{label}</span><b>{value}</b></div>)}
  </section>;
  const damage = t('charInfo.group.damage');
  const defense = t('charInfo.group.defense');
  const recovery = t('muHelper.recovery');
  const kill = t('charInfo.group.afterKill');
  return <>
    {section(damage, [
      ...(chances ? ([['critical','criticalRate'], ['excellent','excellentRate'], ['twice','doubleDamage'], ['ignore','ignoreDefense']] as const)
        .map(([key, label]): Row => [t(`charInfo.short.${label}`), percent.format(chances[key])]) : []),
      ...(bonuses ? [[t('charInfo.bonus.criticalBonus'), amount.format(bonuses.criticalBonus)],
        [t('charInfo.bonus.excellentBonus'), amount.format(bonuses.excellentBonus)]] as Row[] : []),
      ...gearRows([['damage', damage], ['minDamage', damage + ' (min)'], ['maxDamage', damage + ' (max)'],
        ['physicalMin', t('item.attackPower') + ' (min)'], ['physicalMax', t('item.attackPower') + ' (max)'],
        ['physical', t('item.attackPower')], ['twoHand', t('item.attackPowerTwoHand')],
        ['finalDamage', t('charInfo.group.finalDamage')], ['magicRate', t('item.kind.wizardry') + ' (%)'],
        ['magic', t('item.wizardryDamage')], ['skill', t('item.skill') + ' · ' + damage], ['pvpDamage', 'PvP · ' + damage],
        ['pvmHit', 'PvM · ' + t('command.attack')], ['pvpHit', 'PvP · ' + t('command.attack')],
        ['sdBypass', t('charInfo.group.sdBypass')], ['sdPierce', t('charInfo.group.sdPierce')]]),
    ])}
    {section(defense, [
      ...(bonuses ? damageTaken(bonuses).map(([key, value]): Row => [t(key), percent.format(value)]) : []),
      ...(bonuses ? [[t('charInfo.bonus.reflect'), percent.format(bonuses.reflect)]] as Row[] : []),
      ...gearRows([['armor', t('charInfo.group.gearDefense')], ['defense', t('charInfo.group.extraDefense')],
        ['withShield', t('charInfo.group.withShield')], ['pvpDefense', 'PvP · ' + defense], ['shield', t('charInfo.group.shieldDefense')],
        ['sdAbsorb', t('charInfo.group.sdAbsorb')], ['pvmBlock', t('item.defenseRate', { value: 'PvM' })],
        ['pvpBlock', t('item.defenseRate', { value: 'PvP' })]]),
    ])}
    {section(t('charInfo.group.other'), [
      ...(bonuses ? [[t('charInfo.bonus.zenBonus'), percent.format(bonuses.zenBonus)]] as Row[] : []),
      ...gearRows([['hp', 'HP'], ['mp', 'MP'], ['sd', 'SD'], ['ag', 'AG'],
        ['hpRegen', 'HP · ' + recovery], ['mpRegen', 'MP · ' + recovery], ['agRegen', 'AG · ' + recovery],
        ['hpKill', 'HP · ' + kill], ['mpKill', 'MP · ' + kill], ['sdRegen', 'SD · ' + recovery],
        ['durability', t('charInfo.group.durability')], ['agCost', t('charInfo.group.agCost')],
        ['str', t('stat.short.strength')], ['agi', t('stat.short.agility')], ['vit', t('stat.short.vitality')],
        ['ene', t('stat.short.energy')], ['cmd', t('stat.command')]]),
      ...(gear?.sdAuto ? [[t('item.opt380.sdAuto'), '✓']] as Row[] : []),
    ])}
  </>;
});
