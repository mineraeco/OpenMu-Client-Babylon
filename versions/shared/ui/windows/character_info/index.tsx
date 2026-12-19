import { LocalStorage } from '@/core/localStorage';
import { masterLevel } from '@/modules/skills/masterLevel';
import { BonusStats } from './bonusStats';
import { SEASON_SIX_SPEED_LIMIT } from '@/controllers/anim/playSpeed';
import { watchCharacterTotals, type CharacterTotals, type CharacterTotalKey } from '@/modules/hero/experienceRate';
import { serverSetting } from '@/modules/servers/serverManifest';
import { formatCombatPower } from '@/modules/hero/hunting';
import { gensName, useGensWar } from '../events/gensWar';
import { PlayerWindow } from '../_shared/playerWindow';
import { MuWindows } from '@/controllers/interface/windowManager';
import { isKey } from '@/controllers/interface/keyBindings';
import { i18n, t } from '@/i18n';
import { MapPlayerNetClassToModelClass } from '@/controllers/actors/mapPlayerNetClassToModelClass';
import fruit from '@versions/shared/items/helpers/fruit';
import { itemBaseName } from '@versions/shared/items/itemsDatabase';
import { classPortraitUrl } from '../../hud/community/classPortraitUrl';
import './style.less';
import { observer } from 'mobx-react-lite';
import { runInAction } from 'mobx';
import { useEffect, useRef, useState } from 'react';
import { EventBus } from '@/core/eventBus';
import { useEventBus } from '@/controllers/interface/hooks';
import { Hero, heroTitleBonus } from '@/modules/hero';
import { HeroSkills, skills } from '@/modules/skills';
import { skillDefinition } from '@versions/shared/skills/skillsDatabase';
import { CHARACTER_WINDOW_QUEST, quests } from '@/modules/quests';
import { itemOptionTables, itemSetTables } from '@/controllers/assets';
import { MsgBox } from '@/controllers/interface';
import { GameOptions } from '@/controllers/settings';
import { StatAllocation } from '@/modules/hero/statAllocation';
import { clampAmount, needsConfirm } from '@/modules/hero/statAmounts';
import { MsgWinCode } from '@/controllers/interface/msgWin';
import { devQueryNumber } from '@/core/devSeams';
import { MuSpriteFrame } from '@/controllers/interface/components/mu_sprite';
import { MuButton } from '@/controllers/interface/components/mu_button';
import { playUiSound, uiClick } from '@/controllers/sound/sfx';
import { toggleMasterSkillsWindow } from '../master_skills/windowState';
import { togglePetInfoWindow } from '../pet_info/windowState';
import {
  MuTableFrame,
  MuTableRule,
} from '@/controllers/interface/components/mu_window';
import { Bag } from '@/modules/inventory';
import { Social } from '@/modules/social/social';
import { StorageKind } from '@/modules/inventory/itemStorage';
import { defenseColour, eventColour, statColour } from './buffColours';
import { defenseText, fruitPoints, fruitTotals, fullSet } from './lines';
import { pkTextColour, PVP_NEUTRAL } from '@/controllers/interface/nameTags';
import {
  BaseClass,
  deriveCharacterStats,
  getBaseClass,
  getClassName,
  getStatName,
  isMasterClass,
  StatType,
  windowAttackSpeed,
} from '@/modules/hero/characterStats';
import {
  AMOUNT_DY,
  AMOUNT_HEIGHT,
  AMOUNT_MAX_DIGITS,
  AMOUNT_WIDTH,
  AMOUNT_X,
  BUTTON_FRAMES,
  BUTTON_HEIGHT,
  BUTTON_WIDTH,
  BUTTON_Y,
  CLASS_Y,
  DETAIL_FIRST_DY,
  DETAIL_FIRST_DY_STRENGTH,
  DETAIL_LINE_HEIGHT,
  DETAIL_X,
  DETAIL_X_ENERGY,
  EXIT_BUTTON_X,
  EXIT_SPRITE,
  EXIT_TOOLTIP,
  EXP_Y,
  HEAD_CLOSE_HEIGHT,
  HEAD_CLOSE_WIDTH,
  HEAD_CLOSE_X,
  HEAD_CLOSE_Y,
  LABEL_WIDTH,
  LABEL_X,
  LEVEL_FIELD_HEIGHT,
  LEVEL_FIELD_Y,
  MASTER_BUTTON_X,
  MASTER_SPRITE,
  MASTER_TOOLTIP,
  NAME_Y,
  PET_BUTTON_X,
  PET_SPRITE,
  PET_TOOLTIP,
  POINTS_RUN_RIGHT,
  POINTS_X,
  POINT_Y,
  PROBABILITY_Y,
  QUEST_BUTTON_X,
  QUEST_SPRITE,
  QUEST_TOOLTIP,
  ROW_FIELD_HEIGHT,
  ROW_HEIGHT,
  ROW_SPRITE,
  ROW_WIDTH,
  ROW_X,
  ROW_Y,
  STAT_BUTTON_DY,
  STAT_BUTTON_HEIGHT,
  STAT_BUTTON_SPRITE,
  STAT_BUTTON_WIDTH,
  STAT_BUTTON_X,
  STOP_BUTTON_FRAMES,
  TABLE_FILL_HEIGHT,
  TABLE_FILL_WIDTH,
  TABLE_HEIGHT,
  TABLE_RULE_WIDTH,
  TABLE_RULE_X,
  TABLE_RULE_Y,
  TABLE_TEXT_X,
  TABLE_WIDTH,
  TABLE_X,
  TABLE_Y,
  TEXT_COLOR,
  VALUE_WIDTH,
  VALUE_WIDTH_WITH_AMOUNT,
  VALUE_X,
  WIN_WIDTH,
} from './layout';

const WINDOW_ID = 'character-info';

type DetailLine = { text: string; color?: string };

const HOT_KEY = 'characterInfo';

function fruitProbability(used: number, max: number): number {
  if (used <= 10) return 100;

  const ratio = max === 0 ? 0 : Math.trunc((used * 100) / max);

  if (ratio <= 10) return 70;
  if (ratio <= 30) return 60;
  if (ratio <= 50) return 50;
  return 40;
}

const digitsOnly = (value: string) => value.replace(/[^0-9]/g, '');

/** Shift on the `+` adds ten, Ctrl every point that is left. */
const SHIFT_AMOUNT = 10;

/** True while the confirmation raised by a `+` is on screen. */
function asking(): boolean {
  return MsgBox.msgWin?.code === MsgWinCode.ConfirmAddPoints;
}

/** The question in front of a big run: Yes starts it, No changes nothing. */
function askToAdd(stat: StatType, wanted: number): void {
  MsgBox.popUpMsgWin(
    MsgWinCode.ConfirmAddPoints,
    { count: wanted, stat: getStatName(stat) },
    () => StatAllocation.start(stat, wanted)
  );
}

const StatRow = observer(
  ({
    label,
    value,
    color,
    y,
    stat,
    details,
    detailX = DETAIL_X,
    firstDy = DETAIL_FIRST_DY,
  }: {
    label: string;
    /** Strength + AddStrength and the rest. */
    value: number;
    /** The row's colour (buffColours.ts); the stylesheet's yellow when undefined. */
    color?: string;
    y: number;
    stat: StatType;
    details: DetailLine[];
    detailX?: number;
    firstDy?: number;
  }) => {
    const points = Hero.points;
    const hasPoints = points > 0;
    const amounts = GameOptions.statPointAmounts;

    const run = StatAllocation.run;
    const mine = run !== null && run.stat === stat;
    const elsewhere = run !== null && !mine;

    const [amount, setAmount] = useState('');
    // MuButton hands its handler no event, and the modifier is only known at
    // the press.
    const held = useRef({ shift: false, ctrl: false });

    useEffect(() => { if (mine) setAmount(''); }, [mine]);
    const press = () => {
      if (!amounts) {
        Hero.increaseStatRequest(stat);
        return;
      }
      if (mine) {
        StatAllocation.cancel();
        return;
      }
      if (elsewhere) return;
      // A second press while the question is up must not start a second run.
      if (asking()) return;

      const { shift, ctrl } = held.current;
      const typed = Number(amount || '1');
      const wanted = clampAmount(
        ctrl ? points : shift ? SHIFT_AMOUNT : typed,
        points
      );
      if (wanted <= 0) return;

      // Points cannot be taken back, so a big run is asked about first.
      if (needsConfirm(wanted)) askToAdd(stat, wanted);
      else StatAllocation.start(stat, wanted);
    };

    const amountField = hasPoints && amounts && (
      <input
        className="stat-amount"
        data-no-drag="true"
        inputMode="numeric"
        spellCheck={false}
        title={t('charInfo.addAmount')}
        aria-label={t('charInfo.addAmount') + ' · ' + getStatName(stat)}
        // While this row is the one being filled the box says what the
        // run is for, which is not always what is typed in it (Shift and
        // Ctrl on the `+` pick their own amount).
        value={mine ? String(run.wanted) : amount}
        disabled={run !== null}
        style={{
          left: AMOUNT_X,
          top: y + AMOUNT_DY,
          width: AMOUNT_WIDTH,
          height: AMOUNT_HEIGHT,
        }}
        onChange={event =>
          setAmount(digitsOnly(event.target.value).slice(0, AMOUNT_MAX_DIGITS))
        }
        onKeyDown={event => {
          // While the question is up Enter and Escape answer it.
          if (asking()) return;
          if (event.key === 'Enter') press();
          else if (event.key === 'Escape') StatAllocation.cancel();
          else return;
          event.preventDefault();
          event.stopPropagation();
        }}
      />
    );
    if (serverSetting('communityHud')) {
      return <section className="player-stat">
        <div className="player-stat-heading">
          <strong>{getStatName(stat)}</strong>
          <b style={{ color }}>{value.toLocaleString(i18n.language)}</b>
          {amountField}
          {hasPoints && <button type="button" data-no-drag disabled={elsewhere}
            aria-label={mine ? t('charInfo.stopAdding') : t('charInfo.addAmount') + ' · ' + getStatName(stat)}
            onPointerDown={e => { held.current = { shift: e.shiftKey, ctrl: e.ctrlKey }; }}
            onKeyDown={e => { held.current = { shift: e.shiftKey, ctrl: e.ctrlKey }; }}
            onClick={uiClick(press)}>{mine ? '■' : '+'}</button>}
        </div>
        {details.map(line => <div key={line.text} className="player-stat-detail" style={{ color: line.color }}>{line.text}</div>)}
      </section>;
    }

    return (
      <>
        <MuSpriteFrame
          file={ROW_SPRITE}
          width={ROW_WIDTH}
          height={ROW_HEIGHT}
          style={{ position: 'absolute', left: ROW_X, top: y }}
        />

        <div
          className="stat-label"
          style={{
            left: LABEL_X,
            top: y,
            width: LABEL_WIDTH,
            height: ROW_FIELD_HEIGHT,
            color,
          }}
        >
          {label}
        </div>
        <div
          className="stat-label"
          style={{
            left: VALUE_X,
            top: y,
            width: hasPoints && amounts ? VALUE_WIDTH_WITH_AMOUNT : VALUE_WIDTH,
            height: ROW_FIELD_HEIGHT,
            color,
          }}
        >
          {value}
        </div>

        {amountField}

        {}
        {hasPoints && (
          <div
            className="stat-button"
            data-no-drag="true"
            style={{ left: STAT_BUTTON_X, top: y + STAT_BUTTON_DY }}
            onPointerDown={event => {
              held.current = { shift: event.shiftKey, ctrl: event.ctrlKey };
            }}
          >
            <MuButton
              file={STAT_BUTTON_SPRITE}
              width={STAT_BUTTON_WIDTH}
              height={STAT_BUTTON_HEIGHT}
              frames={mine ? STOP_BUTTON_FRAMES : BUTTON_FRAMES}
              disabled={elsewhere}
              onClick={press}
            >
              {mine && (
                <span className="button-tooltip">{t('charInfo.stopAdding')}</span>
              )}
            </MuButton>
          </div>
        )}

        {details.map((line, i) => (
          <div
            key={i}
            className="stat-detail"
            style={{
              left: detailX,
              top: y + firstDy + i * DETAIL_LINE_HEIGHT,
              color: line.color,
              maxWidth: WIN_WIDTH - detailX - 8,
            }}
          >
            {line.text}
          </div>
        ))}
      </>
    );
  }
);

const WindowButton = ({
  x,
  file,
  tooltip,
  disabled,
  onClick,
}: {
  x: number;
  file: string;
  tooltip: string;
  disabled?: boolean;
  onClick?: () => void;
}) => (
  <div
    className="window-button"
    data-no-drag="true"
    style={{ left: x, top: BUTTON_Y }}
  >
    <MuButton
      file={file}
      width={BUTTON_WIDTH}
      height={BUTTON_HEIGHT}
      frames={BUTTON_FRAMES}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="button-tooltip">{tooltip}</span>
    </MuButton>
  </div>
);

/**
 * Dev-only staging for the offline demo: `?statPoints=500` opens the window
 * on a character with that many free points, `&statRun=200` starts a run on
 * Strength as well, `&statConfirm=200` puts the question for that run up
 * instead of starting it.
 */
function stageStatPoints(): (() => void) | undefined {
  const points = devQueryNumber('statPoints');
  if (points === null) return;

  runInAction(() => {
    Hero.points = points;
    MuWindows.setOpen('character_info', true);
  });

  const wanted = devQueryNumber('statRun');
  const confirm = devQueryNumber('statConfirm');
  if (wanted === null && confirm === null) return;

  // The map is still being warped into when this mounts, and arriving is one
  // of the things that ends a run.
  const begin = () => {
    EventBus.off('warpCompleted', begin);

    const amount = confirm ?? wanted ?? 0;
    const clamped = clampAmount(amount, Hero.points);
    if (clamped <= 0) return;

    if (confirm !== null) askToAdd(StatType.Strength, clamped);
    else StatAllocation.start(StatType.Strength, clamped);
  };
  EventBus.on('warpCompleted', begin);

  return () => EventBus.off('warpCompleted', begin);
}

function displayedSpeed(value: number, maximum?: number | null): string {
  const amount = Math.trunc(value).toLocaleString(i18n.language);
  return maximum != null && value >= maximum ? t('charInfo.speedAtCap', { value: amount }) : amount;
}

/** MekkaMU: the agility part has the limit; the bonus of items and buffs goes past it and is shown apart. */
function speedWithBonus(total: number, points: number, maximum?: number | null): string {
  const bonus = Math.trunc(total) - Math.trunc(points);
  if (bonus <= 0) return displayedSpeed(points, maximum);
  return t('charInfo.speedWithBonus', {
    value: Math.trunc(total).toLocaleString(i18n.language),
    points: displayedSpeed(points, maximum),
    bonus: bonus.toLocaleString(i18n.language),
  });
}

const TotalStats = observer(function TotalStats({ values }: { values: CharacterTotals }) {
  const n = (key: CharacterTotalKey) => Math.trunc(values[key]).toLocaleString(i18n.language);
  return <div className="player-total-stats">
    {(['PvM', 'PvP'] as const).map(mode => <section key={mode}>
      <h4>{mode}</h4>
      <div>{t('charInfo.attackRate', { value: n(mode === 'PvP' ? 'attackPvp' : 'attack') })}</div>
      <div>{t('charInfo.defenseRatePvp', { value: n(mode === 'PvP' ? 'blockPvp' : 'block') })}</div>
    </section>)}
    <BonusStats bonuses={values.bonuses} gear={values.gear} chances={values} />
  </div>;
});

export const CharacterInfo = observer(() => {
  const playerData = Hero;
  const run = StatAllocation.run;

  useEventBus('keyPressed', key => {
    if (isKey(HOT_KEY, key)) {
      MuWindows.setOpen('character_info', !MuWindows.isOpen('character_info'));
      // NewUIHotKey.cpp:207-210.
      playUiSound('click');
    }
  });

  const open = MuWindows.isOpen('character_info');
  const walletOpen = MuWindows.isOpen('inventory') && serverSetting('wcoinOnlyShop');
  const community = serverSetting('communityHud');
  const [showTotals, setShowTotals] = useState(() => LocalStorage.load('mu.character.statistics') !== 'closed');
  const toggleTotals = () => {
    LocalStorage.save('mu.character.statistics', showTotals ? 'closed' : 'open');
    setShowTotals(!showTotals);
  };
  const [totals, setTotals] = useState<CharacterTotals | null>(null);
  useEffect(() => {
    if (community && playerData.name) return watchCharacterTotals(setTotals, open || walletOpen);
    setTotals(null);
  }, [open, walletOpen, community, playerData.name]);
  /** MekkaMU: the character's gens, from the board of the gens war. */
  const gens = useGensWar(community && open && !!playerData.name);


  // A run belongs to the open window: closing it is one of the stops, and it
  // takes the question with it.
  useEffect(() => {
    // OpenningProcess (NewUICharacterInfoWindow.cpp:1636-1644).
    if (open) {
      quests.clientAction(CHARACTER_WINDOW_QUEST);
      return;
    }
    StatAllocation.cancel();
    if (asking()) MsgBox.closeMsgWin();
  }, [open]);

  useEffect(() => stageStatPoints(), []);

  if (!open) {
    return null;
  }

  const base = getBaseClass(playerData.charClass);
  const buffs = HeroSkills.buffs;
  const held = Bag.pickedItem;

  const stats = deriveCharacterStats({
    charClass: playerData.charClass,
    level: playerData.level,
    strength: playerData.str,
    agility: playerData.agi,
    vitality: playerData.sta,
    energy: playerData.eng,
    leadership: playerData.leadership,
    items: playerData.items,
    sets: itemSetTables(),
    options: itemOptionTables(),
    masterLevel: skills.masterLevel,
    maxLife: playerData.maxHP,
    maxMana: playerData.maxMP,
    magicSkill: { number: HeroSkills.currentSkill, damage: skillDefinition(HeroSkills.currentSkill)?.damage ?? 0 },
    buffs,
    partySize: Social.partyMembers.length,
    picked: held?.fromStorage === StorageKind.Inventory ? { slot: held.fromSlot, item: held.item } : null,
    titleAttack: heroTitleBonus().attack,
    titleDefense: heroTitleBonus().defense,
  });

  const strengthDetails: DetailLine[] = [];

  const damageMin = Math.min(stats.damageMin, stats.damageMax);
  strengthDetails.push({
    text:
      stats.attackRate > 0
        ? t('charInfo.dmgRate', {
            min: damageMin,
            max: stats.damageMax,
            rate: stats.attackRate,
          })
        : t('charInfo.dmg', { min: damageMin, max: stats.damageMax }),
    color: eventColour('damage', buffs, stats.damageBlue ? TEXT_COLOR.buffed : TEXT_COLOR.white),
  });

  if (stats.attackRatePvp > 0) {
    // With harmony or 380 attack it reads "(+N)" (NewUICharacterInfoWindow.cpp:786-797).
    strengthDetails.push({
      text: stats.attackRatePvpBonus
        ? t('charInfo.attackRateBonus', { value: stats.attackRatePvp, bonus: stats.attackRatePvpBonus })
        : t('charInfo.attackRate', { value: stats.attackRatePvp }),
    });
  }

  const agilityDetails: DetailLine[] = [];

  // White, magenta under the defense event buffs, blue under the party buff (NewUICharacterInfoWindow.cpp:1021-1035).
  const defenseLine = defenseColour(buffs);
  agilityDetails.push({ color: defenseLine, text: defenseText(stats, fullSet(playerData.items, base)) });

  // White, magenta under its event buffs or with the Demon or the Skeleton (NewUICharacterInfoWindow.cpp:1039-1069).
  agilityDetails.push({
    color: stats.petEvent === 'attackSpeed' ? TEXT_COLOR.event : eventColour('attackSpeed', buffs),
    text: t('charInfo.attackSpeed', {
      value: community
        ? (totals && typeof totals.speedPoints === 'number'
          ? speedWithBonus(totals.speed, totals.speedPoints, totals.maxSpeedPoints)
          : displayedSpeed(
            totals?.speed ?? playerData.attackSpeed ?? Math.min(stats.attackSpeed, playerData.maximumAttackSpeed ?? SEASON_SIX_SPEED_LIMIT),
            totals?.maxAttackSpeed ?? playerData.maximumAttackSpeed
          ))
        : windowAttackSpeed(playerData.charClass, stats, { attack: playerData.attackSpeed, magic: playerData.magicSpeed }),
    }),
  });

  if (stats.defenseRatePvp > 0) {
    // With harmony or 380 defense it reads "(+N)" (:1066-1073).
    agilityDetails.push({
      text: stats.defenseRatePvpBonus
        ? t('charInfo.defenseRatePvpBonus', { value: stats.defenseRatePvp, bonus: stats.defenseRatePvpBonus })
        : t('charInfo.defenseRatePvp', { value: stats.defenseRatePvp }),
    });
  }

  const vitalityDetails: DetailLine[] = [
    {
      // The Spirit of Guardian prints it magenta too (:1144-1153).
      color: stats.petEvent === 'hp' ? TEXT_COLOR.event : eventColour('hp', buffs),
      text: t('charInfo.hp', {
        current: playerData.currentHP,
        max: playerData.maxHP,
      }),
    },
  ];

  if (base === BaseClass.RageFighter) {
    vitalityDetails.push({
      text: t('charInfo.meleeDamage', {
        value: 50 + Math.trunc(stats.totals.vit / 10),
      }),
    });
  }

  const energyDetails: DetailLine[] = [
    {
      color: eventColour('mana', buffs),
      text: t('charInfo.mana', {
        current: playerData.currentMP,
        max: playerData.maxMP,
      }),
    },
  ];

  if (
    base === BaseClass.Wizard ||
    base === BaseClass.MagicGladiator ||
    base === BaseClass.Summoner
  ) {
    energyDetails.push({
      color: eventColour('wizardry', buffs),
      text:
        // A staff or a magic sword always shows its rate, "(+0)" included (NewUICharacterInfoWindow.cpp:1336-1353).
        stats.staffRate !== null
          ? t('charInfo.wizardryRate', {
              min: stats.wizardryMin,
              max: stats.wizardryMax,
              rate: stats.staffRate,
            })
          : t('charInfo.wizardry', {
              min: stats.wizardryMin,
              max: stats.wizardryMax,
            }),
    });
  }

  if (base === BaseClass.Summoner) {
    energyDetails.push({
      text:
        stats.curseRate !== null
          ? t('charInfo.curseSpellRate', { min: stats.curseMin, max: stats.curseMax, rate: stats.curseRate })
          : t('charInfo.curseSpell', { min: stats.curseMin, max: stats.curseMax }),
    });
  }

  if (base === BaseClass.Knight) {
    energyDetails.push({
      text: t('charInfo.skillDamage', {
        value: 200 + Math.trunc(stats.totals.ene / 10),
      }),
    });
  } else if (base === BaseClass.MagicGladiator) {
    energyDetails.push({ text: t('charInfo.skillDamage', { value: 200 }) });
  } else if (base === BaseClass.DarkLord) {
    energyDetails.push({
      text: t('charInfo.skillDamage', {
        value: 200 + Math.trunc(stats.totals.ene / 20),
      }),
    });
  } else if (base === BaseClass.RageFighter) {
    energyDetails.push({
      text: t('charInfo.divineDamage', {
        value: 50 + Math.trunc(stats.totals.ene / 10),
      }),
    });
    energyDetails.push({
      text: t('charInfo.aoeDamage', {
        value: 100 + Math.trunc(stats.totals.agi / 8) + Math.trunc(stats.totals.ene / 10),
      }),
    });
  }

  // A line without a colour of its own prints in the one set before it: the original sets none for them.
  for (const lines of [strengthDetails, vitalityDetails, energyDetails]) {
    for (let i = 1; i < lines.length; i++) lines[i].color ??= lines[i - 1].color;
  }

  const addProbability = fruitProbability(
    playerData.usedFruitPoints,
    playerData.maxFruitPoints
  );
  const minusProbability = fruitProbability(
    playerData.usedNegativeFruitPoints,
    playerData.maxNegativeFruitPoints
  );

  const fruits = fruitTotals(playerData.level, {
    used: playerData.usedFruitPoints,
    max: playerData.maxFruitPoints,
    minusUsed: playerData.usedNegativeFruitPoints,
    minusMax: playerData.maxNegativeFruitPoints,
  });
  const statRows = <>
    <StatRow
      label={t('stat.short.strength')}
      value={stats.totals.str}
      color={statColour('str', stats.added.str, buffs)}
      y={ROW_Y.strength}
      stat={StatType.Strength}
      details={strengthDetails}
      firstDy={DETAIL_FIRST_DY_STRENGTH}
    />
    <StatRow
      label={t('stat.short.agility')}
      value={stats.totals.agi}
      color={statColour('agi', stats.added.agi, buffs)}
      y={ROW_Y.agility}
      stat={StatType.Agility}
      details={agilityDetails}
    />
    <StatRow
      label={t('stat.short.vitality')}
      value={stats.totals.vit}
      color={statColour('vit', stats.added.vit, buffs)}
      y={ROW_Y.vitality}
      stat={StatType.Vitality}
      details={vitalityDetails}
    />
    <StatRow
      label={t('stat.short.energy')}
      value={stats.totals.ene}
      color={statColour('ene', stats.added.ene, buffs)}
      y={ROW_Y.energy}
      stat={StatType.Energy}
      details={energyDetails}
      detailX={DETAIL_X_ENERGY}
    />
    {}
    {base === BaseClass.DarkLord && (
      <StatRow
        label={t('stat.command')}
        value={stats.totals.cmd}
        color={statColour('cmd', stats.added.cmd, buffs)}
        y={ROW_Y.leadership}
        stat={StatType.Leadership}
        details={[]}
      />
    )}
  </>;

  const close = () => (MuWindows.setOpen('character_info', false));

  const actions = [
    { x: QUEST_BUTTON_X, file: QUEST_SPRITE, label: t('quest.tab.quest'), tooltip: t(QUEST_TOOLTIP), onClick: () => quests.toggleLog() },
    { x: PET_BUTTON_X, file: PET_SPRITE, label: t('petInfo.title'), tooltip: t(PET_TOOLTIP), onClick: () => togglePetInfoWindow() },
    { x: MASTER_BUTTON_X, file: MASTER_SPRITE, label: t('skills.master'), tooltip: t(MASTER_TOOLTIP), disabled: !isMasterClass(playerData.charClass), onClick: () => toggleMasterSkillsWindow() },
  ];

  return (
    <PlayerWindow
      community={community}
      id={WINDOW_ID}
      className="character-info"
      width={community ? (showTotals ? 500 : 260) : undefined}
      height={community ? 510 : undefined}
      pair={MuWindows.isOpen('inventory') ? { other: 'inventory', side: 'left' } : undefined}
      column={community && MuWindows.isOpen('inventory') ? 1 : 0}
      label={t('characterInfo.title')}
      onClose={() => {
        // Already shut by `MuWindows.closeAll` (HideAll plays no click).
        if (!MuWindows.isOpen('character_info')) return;
        MuWindows.setOpen('character_info', false);
        // Escape (NewUICharacterInfoWindow.cpp:227).
        playUiSound('click');
      }}
    >
      {community ? <div className="player-character-body" data-no-drag>
        <div className="player-identity">
          <img width={34} height={34} alt="" draggable={false} src={classPortraitUrl(MapPlayerNetClassToModelClass(playerData.charClass))} />
          <div><strong style={playerData.heroState !== PVP_NEUTRAL ? { color: pkTextColour(playerData.heroState) } : undefined}>{playerData.name}</strong>
            <span>{getClassName(playerData.charClass)}</span>
            <div className="player-identity-stats">
              <span>{t('common.level')} {playerData.level}</span>
              <span title={t('master.level')}>ML {masterLevel()}</span>
              <span title={t('gm.param.resets')}>R {totals ? Math.trunc(totals.resets) : '–'}</span>
              {serverSetting('combatPowerRanking') && <span>CP {formatCombatPower(playerData.combatPower, i18n.language)}</span>}
            </div>
            {gens && <div className="player-identity-gens" data-gens={gens.me?.gens}>{gens.me
              ? t('charInfo.gens', { gens: gensName(gens.me.gens), rank: gens.me.rank, contribution: gens.me.contribution.toLocaleString(i18n.language) })
              : t('charInfo.noGens')}</div>}
          </div>
        </div>
        <div className="character-columns">
        <section className="character-points" aria-label={t('gm.param.points')}>
        <div className="character-column-heading">
          <h3>{t('gm.param.points')}</h3>
          {!showTotals && <button type="button" aria-expanded={false} aria-controls="character-statistics" onClick={toggleTotals}>{t('charInfo.statistics')} ▸</button>}
        </div>
        <div className="player-progression">
          <div className="player-level"><span>{t('gm.param.points')} <b>{playerData.points.toLocaleString(i18n.language)}</b>{run && ` (${run.added}/${run.wanted})`}</span></div>
          <details><summary>{t('exp.title')} <b>{Math.round(playerData.expPercent * 100)}%</b></summary>
            <div>{playerData.exp.toLocaleString(i18n.language)} / {playerData.expToNextLvl.toLocaleString(i18n.language)}</div>
          </details>
          <progress aria-label={t('exp.title')} value={playerData.expPercent} max={1} />
        </div>
        {statRows}
        <details className="player-fruit">
          <summary>{itemBaseName(fruit.Group, fruit.Index)}</summary>
          <div><span>+ {fruits.used}/{fruits.max}</span><b>{addProbability}%</b></div>
          <div><span>− {fruits.minusUsed}/{fruits.minusMax}</span><b>{minusProbability}%</b></div>
        </details>
        </section>
        {showTotals && <section className="character-statistics" id="character-statistics" aria-label={t('charInfo.statistics')}>
          <div className="character-column-heading">
            <h3>{t('charInfo.statistics')}</h3>
            <button type="button" aria-label={t('charInfo.statistics')} aria-expanded={true} aria-controls="character-statistics" onClick={toggleTotals}>◂</button>
          </div>
          {totals ? <TotalStats values={totals} /> : <p role="status">{t('common.loading')}</p>}
        </section>}
        </div>
      </div> : <>
        {}
        {/* `SetPlayerColor(Hero->PK)` (NewUICharacterInfoWindow.cpp:272); the
            default look is kept for the neutral state. */}
        <div
          className="character-name"
          style={{
            top: NAME_Y,
            ...(playerData.heroState !== PVP_NEUTRAL
              ? { color: pkTextColour(playerData.heroState) }
              : {}),
          }}
        >
          {playerData.name}
        </div>
        <div className="character-class" style={{ top: CLASS_Y }}>
          ({getClassName(playerData.charClass)})
        </div>

        {}
        <div
          className="head-close"
          data-no-drag="true"
          style={{
            left: HEAD_CLOSE_X,
            top: HEAD_CLOSE_Y,
            width: HEAD_CLOSE_WIDTH,
            height: HEAD_CLOSE_HEIGHT,
          }}
          onClick={close}
        />

        <div
          className="table-fill"
          style={{
            left: TABLE_X,
            top: TABLE_Y,
            width: TABLE_FILL_WIDTH,
            height: TABLE_FILL_HEIGHT,
          }}
        />
        <MuTableFrame
          left={TABLE_X}
          top={TABLE_Y}
          width={TABLE_WIDTH}
          height={TABLE_HEIGHT}
        />
        <MuTableRule
          left={TABLE_RULE_X}
          top={TABLE_RULE_Y}
          width={TABLE_RULE_WIDTH}
        />

        {}
        <div
          className="table-text centred"
          style={{
            left: TABLE_TEXT_X,
            top: LEVEL_FIELD_Y,
            height: LEVEL_FIELD_HEIGHT,
            color: TEXT_COLOR.stat,
          }}
        >
          Level: {playerData.level}
        </div>
        {playerData.points > 0 && (
          <div
            className="table-text centred"
            style={{
              ...(run
                ? { right: POINTS_RUN_RIGHT }
                : { left: POINTS_X }),
              top: LEVEL_FIELD_Y,
              height: LEVEL_FIELD_HEIGHT,
              color: TEXT_COLOR.points,
            }}
          >
            {run
              ? `${playerData.points} (${run.added}/${run.wanted})`
              : `Point: ${playerData.points}`}
          </div>
        )}
        <div
          className="table-text thin"
          style={{ left: TABLE_TEXT_X, top: EXP_Y, color: TEXT_COLOR.white }}
        >
          Exp : {playerData.exp}/{playerData.expToNextLvl}
        </div>
        <div
          className="table-text thin"
          style={{
            left: TABLE_TEXT_X,
            top: PROBABILITY_Y,
            color: TEXT_COLOR.cyan,
          }}
        >
          [+]:{addProbability}%|[-]:{minusProbability}%
        </div>
        <div
          className="table-text thin"
          style={{ left: TABLE_TEXT_X, top: POINT_Y, color: TEXT_COLOR.cyan }}
        >
          {fruitPoints(playerData.level, fruits)}
        </div>

        {statRows}
      </>}
      {community ? <footer className="player-window-actions" data-no-drag>
        {actions.map(action => <button type="button" key={action.file} disabled={action.disabled}
          title={action.tooltip} onClick={uiClick(action.onClick)}>{action.label}</button>)}
      </footer> : <>
        <WindowButton x={EXIT_BUTTON_X} file={EXIT_SPRITE} tooltip={t(EXIT_TOOLTIP)} onClick={close} />
        {actions.map(action => <WindowButton key={action.file} {...action} />)}
      </>}
    </PlayerWindow>
  );
});
