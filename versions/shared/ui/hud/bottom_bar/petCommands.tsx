import { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { t, type TextKey } from '@/i18n';
import { Pets, SUMMON_PET_TYPE, useOwnSummon } from '@/modules/pets';
import { Hero } from '@/modules/hero';
import { addNotification } from '@/modules/chat';
import { Ecs } from '@/ecs/current';
import { PET_GROUP } from '@versions/shared/items/petItems';
import { InventoryConstants } from '@/core/inventoryConstants';
import { PetCommandModeEnum } from '@versions/shared/packets/ClientToServerPackets';
import { uiClick } from '@/controllers/sound/sfx';
import { MuSpriteFrame } from '@/controllers/interface/components/mu_sprite';
import { MuTipList, type TipLine } from '../../components/skill_tooltip';

/**
 * `CNewUISkillList::RenderPetSkill` + `giPetManager::SendPetCommand`: the four
 * Dark Raven command boxes at (353, 352) on the 640×480 screen, drawn only
 * while a raven sits in the left hand (`Hero->m_pPet`). A click sends the
 * command straight away (the original selects it and fires on right click);
 * Target takes the hero's current attack target. The lit box is the mode the
 * server confirmed with `PetMode` (`IMAGE_SKILLBOX_USE`).
 */

/** `x = 353, y = 352, width = 32, height = 38` (NewUIMainFrameWindow.cpp:2071). */
const PET_BAR_X = 353;
const PET_BAR_Y = 352;
const BOX_WIDTH = 32;
const BOX_HEIGHT = 38;
/** `newui_skillbox.jpg`: the plain box; `newui_skillbox2` the lit one. */
const BOX_SPRITE = 'newui_skillbox.OZJ';
const BOX_USE_SPRITE = 'newui_skillbox2.OZJ';
/** Dark Raven: group 13 index 5, worn in the left hand. */
const DARK_RAVEN_INDEX = 5;
/** `kInvalidTargetKey`. */
const NO_TARGET = 0xffff;

/** `AT_PET_COMMAND_DEFAULT..TARGET` in bar order, with the packet mode of each. */
const COMMANDS: readonly {
  mode: PetCommandModeEnum;
  labelKey: TextKey;
  tipKey: TextKey;
}[] = [
  { mode: PetCommandModeEnum.Normal, labelKey: 'bottomBar.pet.normal', tipKey: 'bottomBar.pet.normalTip' },
  { mode: PetCommandModeEnum.AttackRandom, labelKey: 'bottomBar.pet.random', tipKey: 'bottomBar.pet.randomTip' },
  { mode: PetCommandModeEnum.AttackWithOwner, labelKey: 'bottomBar.pet.owner', tipKey: 'bottomBar.pet.ownerTip' },
  { mode: PetCommandModeEnum.AttackTarget, labelKey: 'bottomBar.pet.target', tipKey: 'bottomBar.pet.targetTip' },
];

/** The bottom bar's local Y of a 640×480 screen Y. */
const BAR_TOP = 480 - 51;

function ravenEquipped(): boolean {
  // The raven sits in the original's left hand, `EQUIPMENT_WEAPON_LEFT` (1), which this client calls RightHandSlot.
  const item = Hero.items[InventoryConstants.RightHandSlot];
  return !!item && item.group === PET_GROUP && item.num === DARK_RAVEN_INDEX;
}

/** The hero's attack target for a Target command, or null after telling the player to pick one. */
function commandTarget(mode: PetCommandModeEnum, needTargetKey: TextKey): number | null {
  if (mode !== PetCommandModeEnum.AttackTarget) return NO_TARGET;
  const target = Ecs.world?.attackTarget?.netId ?? NO_TARGET;
  if (target !== NO_TARGET) return target;
  addNotification(t(needTargetKey), 'error');
  return null;
}

/** Shared with the pet info window's command boxes. */
export function sendRavenCommand(mode: PetCommandModeEnum): void {
  const target = commandTarget(mode, 'bottomBar.pet.needTarget');
  if (target !== null) Pets.sendPetCommand(mode, target);
}

/** Ours (MekkaMU): the elf's summon takes the raven's four commands. */
export function sendSummonCommand(mode: PetCommandModeEnum): void {
  const target = commandTarget(mode, 'bottomBar.summon.needTarget');
  if (target !== null) Pets.sendPetCommand(mode, target, SUMMON_PET_TYPE);
}

export const PetCommandBar = observer(({ community }: { community: boolean }) => {
  // MekkaMU: the new bar shows the raven commands in the skill fan (`RavenFanBoxes`).
  if (community || !ravenEquipped()) return null;
  const current = Pets.petMode;

  return (
    <>
      {COMMANDS.map((command, i) => (
        <div
          key={command.mode}
          className={`pet-command${current === command.mode ? ' selected' : ''}`}
          title={t(command.tipKey)}
          style={{
            left: PET_BAR_X + i * BOX_WIDTH,
            top: PET_BAR_Y - BAR_TOP,
            width: BOX_WIDTH,
            height: BOX_HEIGHT,
          }}
          onPointerDown={e => e.stopPropagation()}
          onClick={uiClick(() => sendRavenCommand(command.mode))}
        >
          {!community && <MuSpriteFrame
            file={current === command.mode ? BOX_USE_SPRITE : BOX_SPRITE}
            width={BOX_WIDTH}
            height={BOX_HEIGHT}
            style={{ position: 'absolute', left: 0, top: 0 }}
          />}
          <span>{t(command.labelKey)}</span>
        </div>
      ))}
    </>
  );
});

type CommandTexts = { titleKey: TextKey; currentKey: TextKey; tipKeys?: Record<number, TextKey> };

/** The hover summary of a command: what it does, and whether the raven or summon is in it now. */
function commandTip(command: (typeof COMMANDS)[number], current: boolean, texts: CommandTexts): TipLine[] {
  const lines: TipLine[] = [
    { text: t(texts.titleKey), color: 'white', bold: true },
    { text: t(texts.tipKeys?.[command.mode] ?? command.tipKey), color: 'white' },
  ];
  if (current) lines.push({ text: t(texts.currentKey), color: 'blue' });
  return lines;
}

type FanBoxesProps = {
  position(index: number): { left: number; top: number };
  width: number;
  height: number;
  onPick(): void;
};

/** The four commands as boxes of the skill fan, with a summary on hover; a click sends one and closes the fan. */
const CommandFanBoxes = observer(({ position, width, height, onPick, current, send, texts }: FanBoxesProps & {
  current: number;
  send(mode: PetCommandModeEnum): void;
  texts: CommandTexts;
}) => {
  const [tip, setTip] = useState<{ index: number; x: number; y: number } | null>(null);
  return <>
    {COMMANDS.map((command, i) => <div
      key={command.mode}
      className={`pet-command fan${current === command.mode ? ' selected' : ''}`}
      aria-label={t(texts.tipKeys?.[command.mode] ?? command.tipKey)}
      style={{ ...position(i), width, height }}
      onPointerDown={e => e.stopPropagation()}
      onPointerMove={e => setTip({ index: i, x: e.clientX, y: e.clientY })}
      onPointerLeave={() => setTip(null)}
      onClick={uiClick(() => {
        setTip(null);
        send(command.mode);
        onPick();
      })}
    >
      <span>{t(command.labelKey)}</span>
    </div>)}
    {tip && <MuTipList
      lines={commandTip(COMMANDS[tip.index], current === COMMANDS[tip.index].mode, texts)}
      x={tip.x}
      y={tip.y}
    />}
  </>;
});

const RAVEN_TEXTS: CommandTexts = { titleKey: 'bottomBar.pet.title', currentKey: 'bottomBar.pet.current' };
const SUMMON_TEXTS: CommandTexts = {
  titleKey: 'bottomBar.summon.title',
  currentKey: 'bottomBar.summon.current',
  tipKeys: {
    [PetCommandModeEnum.Normal]: 'bottomBar.summon.normalTip',
    [PetCommandModeEnum.AttackRandom]: 'bottomBar.summon.randomTip',
    [PetCommandModeEnum.AttackWithOwner]: 'bottomBar.summon.ownerTip',
    [PetCommandModeEnum.AttackTarget]: 'bottomBar.summon.targetTip',
  },
};

/** MekkaMU: the four raven commands as boxes of the skill fan, after the skills. */
export const RavenFanBoxes = observer((props: FanBoxesProps) => {
  if (!ravenEquipped()) return null;
  return <CommandFanBoxes {...props} current={Pets.petMode} send={sendRavenCommand} texts={RAVEN_TEXTS} />;
});

/** MekkaMU: the same four commands for the elf's summon, while it is alive. */
export const SummonFanBoxes = observer((props: FanBoxesProps) => {
  if (!useOwnSummon()) return null;
  return <CommandFanBoxes {...props} current={Pets.summonMode} send={sendSummonCommand} texts={SUMMON_TEXTS} />;
});
