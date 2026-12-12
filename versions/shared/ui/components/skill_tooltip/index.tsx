import { watchBuffValues, type BuffValue, type SkillPower } from '@/modules/hero/experienceRate';
import { i18n, t, type TextKey } from '@/i18n';
import './style.less';
import { observer } from 'mobx-react-lite';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { skillDefinition } from '@versions/shared/skills/skillsDatabase';
import { skillDisplayName } from '@/controllers/assets';
import { skills, type SkillBlock } from '@/modules/skills';
import { skillDelaySeconds } from '@/modules/skills/cooldowns';

export type TipLine = {
  text: string;
  color: 'white' | 'blue' | 'darkRed' | 'gray';
  bold?: boolean;
  blank?: boolean;
};

type Line = TipLine;

/** `RenderSkillInfo`'s dark-red requirement lines, one per failed gate. */
const BLOCK_TEXT: Record<SkillBlock, (req: { level: number; energy: number; mana: number; ag: number }) => string> = {
  unknown: () => t('skills.tooltip.unknown'),
  class: () => t('skills.tooltip.class'),
  level: r => t('skills.tooltip.level', { level: r.level }),
  energy: r => t('skills.tooltip.energy', { energy: r.energy }),
  weapon: () => t('skills.tooltip.weapon'),
  mana: r => t('skills.tooltip.mana', { mana: r.mana }),
  ag: r => t('skills.tooltip.ag', { ag: r.ag }),
  cooldown: () => t('skills.tooltip.cooldown'),
  safezone: () => t('skills.tooltip.safezone'),
};

/**
 * The lines of `RenderSkillInfo` (ZzzInventory.cpp:6024) for one hotbar
 * skill: a blank, the name in bold blue, a blank, then damage / distance
 * (GlobalText 170, 174), mana (175), AG (360), and every requirement the
 * hero fails in dark red, the delay last. Pure data so the skill-list window
 * can reuse it.
 */
export function buildSkillTooltip(number: number, level = 0): Line[] {
  const def = skillDefinition(number);
  if (!def) {
    return [
      { text: t('skills.unnamed', { number }), color: 'blue', bold: true },
    ];
  }

  const skillName = skillDisplayName(number) ?? def.name;
  const { blocks } = skills.usability(number);
  const lines: Line[] = [
    { text: '', color: 'white', blank: true },
    {
      text: level > 0 ? t('skills.named', { name: skillName, level }) : skillName,
      color: 'blue',
      bold: true,
    },
    { text: '', color: 'white', blank: true },
  ];

  if (def.damage > 0) {
    lines.push({ text: t('skills.damage', { value: def.damage }), color: 'white' });
  }
  if (def.distance > 0) {
    lines.push({ text: t('skills.distance', { value: def.distance }), color: 'white' });
  }
  lines.push({ text: t('skills.mana', { value: def.mana }), color: 'white' });
  if (def.ag > 0) {
    lines.push({ text: t('skills.ag', { value: def.ag }), color: 'white' });
  }

  const delay = skillDelaySeconds(number);
  if (delay > 0) {
    const cd = skills.cooldown(number);
    lines.push({
      text: cd
        ? t('skills.readyIn', { seconds: cd.remaining.toFixed(1) })
        : t('skills.delay', { seconds: delay }),
      color: cd ? 'gray' : 'white',
    });
  }

  for (const block of blocks) {
    if (block === 'cooldown') continue; // already the "Ready in" line
    lines.push({ text: BLOCK_TEXT[block](def), color: 'darkRed' });
  }

  return lines;
}

/**
 * `RenderTipTextList` (ZzzInventory.cpp:282): the black 80% box hanging off
 * the cursor, kept inside the viewport, portalled so no window clips it.
 * Every hover tip on the bottom bar is drawn by this one component.
 */
export const MuTipList = observer(({ lines, x, y }: { lines: TipLine[]; x: number; y: number }) => {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const margin = 2;
    let left = x - rect.width / 2;
    // The bar sits at the bottom: the tip hangs above the cursor by default.
    let top = y - 8 - rect.height;
    if (left + rect.width > window.innerWidth - margin) left = window.innerWidth - margin - rect.width;
    if (left < margin) left = margin;
    if (top < margin) top = y + 16;
    box.style.left = `${Math.round(left)}px`;
    box.style.top = `${Math.round(top)}px`;
  });

  return createPortal(
    <div ref={ref} className="mu-skill-tooltip">
      {lines.map((line, i) =>
        line.blank ? (
          <div key={i} className="mu-skill-tooltip-gap" />
        ) : (
          <div key={i} className={`mu-skill-tooltip-line color-${line.color}${line.bold ? ' bold' : ''}`}>
            {line.text}
          </div>
        )
      )}
    </div>,
    document.body
  );
});

/** Ours: the server names a buff's attributes in English; these read them in the interface language. */
export const BUFF_STAT_KEYS: Record<string, TextKey> = {
  "Final Defense": 'buffStat.finalDefense',
  "Greater Damage Bonus": 'buffStat.greaterDamage',
  "Soul Barrier Damage Receive Decrement": 'buffStat.soulBarrierDecrement',
  "Soul Barrier Mana Toll Per Received Hit": 'buffStat.soulBarrierManaToll',
  "Critical Damage Chance": 'buffStat.criticalChance',
  "Defense Rate (PvM)": 'buffStat.defenseRate',
  "Attack Speed Any": 'buffStat.attackSpeed',
  "Swell Life Health Increase": 'buffStat.swellHealth',
  "Swell Life Mana Increase": 'buffStat.swellMana',
  "Maximum Wizardry Base Damage": 'buffStat.maxWizardry',
  "Minimum Wizardry Base Damage": 'buffStat.minWizardry',
  "Defense Decrement": 'buffStat.defenseDecrement',
  "Increase Block Bonus": 'buffStat.blockBonus',
  "Movement Speed Factor": 'buffStat.movementSpeed',
  "Defense Ignore Chance": 'buffStat.ignoreDefense',
  "Total Vitality": 'buffStat.vitality',
  "Mana Usage Reduction": 'buffStat.manaUsage',
};

/** One line an attribute: two power-ups of the same attribute (a base and a bonus) are summed, as the server applies them. */
export function mergeBuffValues(values: BuffValue[]): BuffValue[] {
  const merged = new Map<string, BuffValue>();
  for (const value of values) {
    const key = `${value.name}\u0000${value.percent ? 1 : 0}`;
    const seen = merged.get(key);
    merged.set(key, seen ? { ...seen, value: seen.value + value.value } : value);
  }
  return [...merged.values()];
}

const buffStatName = (name: string) => (BUFF_STAT_KEYS[name] ? t(BUFF_STAT_KEYS[name]) : name);

export function useBuffValues(kind: 'skill' | 'effect', number: number) {
  const [values, setValues] = useState<{ values: BuffValue[]; power?: SkillPower }>({ values: [] });
  useEffect(() => watchBuffValues(kind, number, (values, power) => setValues({ values, power })), [kind, number]);
  const format = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
  const whole = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 });
  const power = values.power;
  return [
    ...(power?.damage ? [t('skillTip.damageRange', { min: whole.format(power.damage.min), max: whole.format(power.damage.max) })] : []),
    ...(power?.heal ? [t('skillTip.healAmount', { amount: whole.format(power.heal) })] : []),
    ...(power?.shield ? [t('skillTip.shieldAmount', { amount: whole.format(power.shield) })] : []),
    ...mergeBuffValues(values.values).map(v => `${buffStatName(v.name)}: ${format.format(v.value)}${v.percent ? '%' : ''}`),
  ];
}

/** The server supplies the power of a buff for the current caster. */
export const SkillTooltip = observer(
  ({ number, level = 0, x, y }: { number: number; level?: number; x: number; y: number }) => {
    const strengths = useBuffValues('skill', number);
    const lines = buildSkillTooltip(number, level);
    lines.splice(3, 0, ...strengths.map(text => ({ text, color: 'blue' as const })));
    return <MuTipList lines={lines} x={x} y={y} />;
  }
);
