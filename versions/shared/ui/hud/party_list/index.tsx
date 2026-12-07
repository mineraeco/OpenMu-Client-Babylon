import './style.less';
import { useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { serverSetting } from '@/modules/servers/serverManifest';
import { t } from '@/i18n';
import { requestPartyCast } from './cast';
import { mapName } from '@/modules/gm/gmMaps';
import { Ecs } from '@/ecs/current';
import { Hero, PartyEffects, memberEffectSeconds } from '@/modules/hero';
import { skills } from '@/modules/skills';
import { BUFF_ICON_HEIGHT, BUFF_ICON_WIDTH, buffIconCell, buffRecipe } from '@/modules/skills/recipes';
import { HeroSkills } from '@/modules/skills';
import { MAX_PARTY_MEMBERS, Social } from '@/modules/social/social';
import { GameOptions } from '@/controllers/settings';
import { MuSpriteFrame } from '@/controllers/interface/components/mu_sprite';
import { useUiStageScale } from '@/controllers/interface/components/ui_stage';
import { uiClick } from '@/controllers/sound/sfx';
import { cornerPanelSpan } from '../minimap/corner';
import { nameColor, rowLooks, type RowLook, type SeenPlayer } from './rows';

/**
 * `CNewUIPartyListWindow` (NewUIPartyListWindow.cpp): the members always on screen at
 * (640 - 79, 14), one 77x23 plate every 24 px with the name, the HP steps and, for the leader or
 * the hero's own row, the X that kicks or leaves. A member out of sight is drawn on red, one
 * under Greater Defense on green, the hovered one grey; with an ally skill selected a right click
 * on a member casts it on them (`SelectCharacterInPartyList`). Reads `Social.partyMembers`.
 */

/** Two stage pixels in from the right edge (640 - 79 + 77). */
const RIGHT = 2;
const TOP = 14;
const ROW = { width: 77, height: 23, step: 24 };
// `left`/`top`, not `x`/`y`: these go straight into `style`.
const FILL = { left: 2, top: 2, width: 74, height: 17 };
const NAME = { x: 4, y: 4 };
/** `m_iLimitUserIDHeight`: the leader's name stops at the flag. */
const NAME_WIDTH = [48, 58];
const FLAG = { x: 53, y: 3, width: 9, height: 10 };
const EXIT = { x: 63, y: 3, size: 11 };
const HP = { x: 4, y: 16, width: 69, height: 3 };
const SAMPLE_MS = 250;
const UNSEEN: RowLook = { sight: 'far', defense: false };

const BACK_SPRITE = 'newui_Party_Back.OZT';
const HP_SPRITE = 'newui_Party_HpBar.OZJ';
const FLAG_SPRITE = 'newui_Party_flag.OZT';
const EXIT_SPRITE = 'newui_Party_X.OZT';

/** `eBuff_Defense`: the elf's Greater Defense. */
const GREATER_DEFENSE = 2;

function sampleLooks(): RowLook[] {
  const players: SeenPlayer[] = [];
  for (const e of Ecs.world?.playersQuery.entities ?? []) {
    if (e.localPlayer) continue;
    players.push({
      name: e.objectNameInWorld ?? '',
      visible: !e.objOutOfScope && e.npcType === undefined && e.visibility?.state === 'visible',
      dead: !!e.dying,
      defense: !!e.buffs?.has(GREATER_DEFENSE),
    });
  }
  return rowLooks(Social.partyMembers, Hero.name, players);
}

/** Ours: a member's buffs as half-size icons beside the map name, each with its name and time as tip. */
const MemberBuffs = observer(function MemberBuffs({ name }: { name: string }) {
  const now = PartyEffects.now;
  const effects = name === Hero.name
    ? skills.activeBuffs.map(b => ({ id: b.id, seconds: skills.buffRemaining(b.id), kind: b.kind }))
    : PartyEffects.effectsOf(name).map(e => ({ id: e.id, seconds: memberEffectSeconds(e, now), kind: buffRecipe(e.id).kind }));
  if (effects.length === 0) return null;
  return <span className="party-ally-buffs">{effects.map(effect => {
    const cell = buffIconCell(effect.id);
    const recipe = buffRecipe(effect.id);
    const time = effect.seconds === null ? '' : ` · ${Math.floor(effect.seconds / 60)}:${String(Math.ceil(effect.seconds) % 60).padStart(2, '0')}`;
    return <span key={effect.id} className={`party-ally-buff ${effect.kind}`} title={recipe.name + time}>
      {cell && <MuSpriteFrame file={cell.file} x={cell.x} y={cell.y} width={BUFF_ICON_WIDTH} height={BUFF_ICON_HEIGHT} />}
    </span>;
  })}</span>;
});

function castOn(name: string): void {
  requestPartyCast(Ecs.world, Hero.charClass, HeroSkills.currentSkill, name);
}

export const PartyList = observer(() => {
  const members = Social.partyMembers;
  const scale = useUiStageScale();
  const [looks, setLooks] = useState<RowLook[]>([]);
  const [hovered, setHovered] = useState(-1);
  const active = members.length > 0;

  useEffect(() => {
    if (!active) return;
    const sample = () => setLooks(sampleLooks());
    sample();
    const id = setInterval(sample, SAMPLE_MS);
    return () => clearInterval(id);
  }, [active, members]);

  if (!active) return null;

  const mayRemove = (name: string) => Social.isPartyLeader || name === Hero.name;
  // Left of the corner minimap (ours) as the original steps left of the windows on the right.
  const right = (GameOptions.minimapCorner ? cornerPanelSpan() : 0) + RIGHT * scale;

  if (serverSetting('communityHud')) return (
    <section className="community-party-list" aria-label={t('party.title')} style={{ right: right + 4 }}>
      <header><strong>{t('party.title')}</strong><span>{members.length}/{MAX_PARTY_MEMBERS}</span></header>
      {members.map((member, index) => {
        const look = looks[index] ?? UNSEEN;
        const hp = member.healthStep >= 0 ? member.healthStep * 10
          : member.maximumHealth > 0 ? Math.round(100 * member.currentHealth / member.maximumHealth) : 0;
        const exit = member.name === Hero.name ? t('party.leave') : t('party.kick', { name: member.name });
        return <div className="community-party-row" data-sight={look.sight} data-defense={look.defense} key={member.name}>
          <button type="button" className="party-ally" aria-label={member.name} disabled={look.sight === 'far'}
            onClick={() => castOn(member.name)} onContextMenu={event => {
              event.preventDefault();
              if (look.sight !== 'far') castOn(member.name);
            }}>
            <span className="party-ally-name">{index === 0 && <span className="party-leader" title={t('party.leader')}>★</span>}{member.name}</span>
            <span className="party-ally-place"><small className="party-ally-map">{mapName(member.mapId)}</small><MemberBuffs name={member.name} /></span>
            <span className="party-ally-health" role="meter" aria-label="HP" aria-valuemin={0} aria-valuemax={100}
              aria-valuenow={hp}><i style={{ width: `${hp}%` }} /></span>
          </button>
          {mayRemove(member.name) && <button type="button" className="party-ally-exit" aria-label={exit}
            title={exit} onClick={uiClick(() => Social.partyKick(member.index))}>×</button>}
        </div>;
      })}
    </section>
  );

  return (
    <div className="party-list" style={{ right, top: TOP * scale, transform: `scale(${scale})` }}>
      {members.map((member, i) => {
        const look = looks[i] ?? UNSEEN;
        const far = look.sight === 'far';
        const filled = Math.round((Math.min(10, Math.max(0, member.healthStep)) / 10) * HP.width);
        return (
          <div
            key={`${i}-${member.name}`}
            className="party-list-row"
            style={{ top: i * ROW.step, width: ROW.width, height: ROW.height }}
            onPointerEnter={() => setHovered(i)}
            onPointerLeave={() => setHovered(h => (h === i ? -1 : h))}
            onContextMenu={e => {
              e.preventDefault();
              if (look.sight === 'near') castOn(member.name);
            }}
          >
            <div className="party-list-fill" style={FILL} />
            {far && <div className="party-list-fill far" style={FILL} />}
            {!far && look.defense && <div className="party-list-fill defense" style={FILL} />}
            {!far && hovered === i && <div className="party-list-fill hovered" style={FILL} />}
            <MuSpriteFrame file={BACK_SPRITE} width={ROW.width} height={ROW.height} className="party-list-back" />
            {i === 0 && (
              <MuSpriteFrame
                file={FLAG_SPRITE}
                width={FLAG.width}
                height={FLAG.height}
                className="party-list-part"
                style={{ left: FLAG.x, top: FLAG.y }}
              />
            )}
            <div
              className="party-list-name"
              style={{ left: NAME.x, top: NAME.y, width: NAME_WIDTH[i === 0 ? 0 : 1], color: nameColor(i, look.sight) }}
            >
              {member.name}
            </div>
            {filled > 0 && (
              <MuSpriteFrame
                file={HP_SPRITE}
                width={filled}
                height={HP.height}
                className="party-list-part"
                style={{ left: HP.x, top: HP.y }}
              />
            )}
            {mayRemove(member.name) && (
              <MuSpriteFrame
                file={EXIT_SPRITE}
                width={EXIT.size}
                height={EXIT.size}
                className="party-list-part party-list-exit"
                style={{ left: EXIT.x, top: EXIT.y }}
                onClick={uiClick(() => Social.partyKick(member.index))}
              />
            )}
          </div>
        );
      })}
    </div>
  );
});
