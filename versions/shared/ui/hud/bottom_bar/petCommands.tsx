import { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { t, type TextKey } from '@/i18n';
import { Pets } from '@/modules/pets';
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

/** Shared with the pet info window's command boxes. */
export function sendRavenCommand(mode: PetCommandModeEnum): void {
  let target = NO_TARGET;
  if (mode === PetCommandModeEnum.AttackTarget) {
    target = Ecs.world?.attackTarget?.netId ?? NO_TARGET;
    if (target === NO_TARGET) {
      addNotification(t('bottomBar.pet.needTarget'), 'error');
      return;
    }
  }
  Pets.sendPetCommand(mode, target);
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

/** The hover summary of a raven command: what it does, and whether the raven is in it now. */
function ravenTip(command: (typeof COMMANDS)[number], current: boolean): TipLine[] {
  const lines: TipLine[] = [
    { text: t('bottomBar.pet.title'), color: 'white', bold: true },
    { text: t(command.tipKey), color: 'white' },
  ];
  if (current) lines.push({ text: t('bottomBar.pet.current'), color: 'blue' });
  return lines;
}

/**
 * MekkaMU: the four raven commands as boxes of the skill fan, after the skills, with a summary on hover. A click
 * sends the command and closes the fan, like picking a skill.
 */
export const RavenFanBoxes = observer(({ position, width, height, onPick }: {
  position(index: number): { left: number; top: number };
  width: number;
  height: number;
  onPick(): void;
}) => {
  const [tip, setTip] = useState<{ index: number; x: number; y: number } | null>(null);
  if (!ravenEquipped()) return null;
  const current = Pets.petMode;
  return <>
    {COMMANDS.map((command, i) => <div
      key={command.mode}
      className={`pet-command fan${current === command.mode ? ' selected' : ''}`}
      aria-label={t(command.tipKey)}
      style={{ ...position(i), width, height }}
      onPointerDown={e => e.stopPropagation()}
      onPointerMove={e => setTip({ index: i, x: e.clientX, y: e.clientY })}
      onPointerLeave={() => setTip(null)}
      onClick={uiClick(() => {
        setTip(null);
        sendRavenCommand(command.mode);
        onPick();
      })}
    >
      <span>{t(command.labelKey)}</span>
    </div>)}
    {tip && <MuTipList lines={ravenTip(COMMANDS[tip.index], current === COMMANDS[tip.index].mode)} x={tip.x} y={tip.y} />}
  </>;
});
