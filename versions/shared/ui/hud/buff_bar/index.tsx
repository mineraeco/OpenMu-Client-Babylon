import './style.less';
import { observer } from 'mobx-react-lite';
import { useEffect, useState } from 'react';
import { MuSpriteFrame } from '@/controllers/interface/components/mu_sprite';
import { useUiStageScale } from '@/controllers/interface/components/ui_stage';
import { serverSetting } from '@/modules/servers/serverManifest';
import { skills, type ActiveBuff } from '@/modules/skills';
import { BUFF_ICON_HEIGHT, BUFF_ICON_WIDTH, buffIconCell } from '@/modules/skills/recipes';
import { t } from '@/i18n';
import { MsgBox, MsgWinCode } from '@/controllers/interface';
import { useBuffValues } from '../../components/skill_tooltip';
import { serverEffectId } from '@/modules/skills/objectEffects';
import { skillDisplayName } from '@/controllers/assets';
import { observable, runInAction } from 'mobx';
import { listenGensBonus, type GensBonus } from '@/modules/hero/hunting';

/** MekkaMU: the bonus of last week's gens war, which the server tells the hero (GensWarPlugIn). */
const gensBonus = observable.box<GensBonus | null>(null);
listenGensBonus(bonus => runInAction(() => gensBonus.set(bonus.gens === 0 ? null : bonus)));

/** MekkaMU: the gens war bonus as one more cell of the bar, in its gens' colour, with its tip. */
const GensBonusCell = ({ bonus, x, y }: { bonus: GensBonus; x: number; y: number }) => {
  const [hover, setHover] = useState(false);
  const gens = t(bonus.gens === 1 ? 'gensWar.duprian' : 'gensWar.vanert');
  return <div className="buff gens-bonus" data-gens={bonus.gens} style={{ left: x, top: y, width: BUFF_ICON_WIDTH, height: BUFF_ICON_HEIGHT }}
    onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}
    aria-label={t('buff.gensName', { gens })}>
    <div className="gens-bonus-mark">G</div>
    {hover && <div className="buff-tip" style={{ left: BUFF_ICON_WIDTH / 2, top: BUFF_ICON_WIDTH }}>
      <div className="buff-tip-name">{t('buff.gensName', { gens })}</div>
      <div>{t('buff.gensBonus', { experience: bonus.experience, drop: bonus.drop })}</div>
      <div className="buff-tip-time">{t('buff.gensWeek')}</div>
    </div>}
  </div>;
};

/** `CNewUIBuffWindow::SetPos(640)`: the row starts at (220, 15). */
const BAR_X = 220;
const BAR_Y = 15;
/** BUFF_IMG_SPACE / BUFF_MAX_LINE_COUNT. */
const ICON_SPACE = 5;
const ICONS_PER_LINE = 8;
/** How often the remaining-time tip is refreshed; the layer clock is not observable. */
const TICK_MS = 500;

function formatRemaining(seconds: number): string {
  const s = Math.ceil(seconds);
  const m = Math.floor(s / 60);
  return m > 0
    ? t('buff.remainingMin', { minutes: m, seconds: s % 60 })
    : t('buff.remainingSec', { seconds: s });
}

/**
 * `RenderBuffTooltip`: the effect's name in bold blue, then the remaining
 * time when the client can estimate it (`g_BuffToolTipString`). The
 * half-second refresh lives here, so it only runs while a tip is showing.
 */
const BuffTip = ({ buff, x, y }: { buff: ActiveBuff; x: number; y: number }) => {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick(t => t + 1), TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  const strengths = useBuffValues('effect', serverEffectId(buff.id));
  const remaining = skills.buffRemaining(buff.id);
  return (
    <div className="buff-tip" style={{ left: x, top: y }}>
      <div className="buff-tip-name">{buff.name}</div>
      {strengths.map((line, i) => <div key={i}>{line}</div>)}
      {remaining !== null && remaining > 0 && <div className="buff-tip-time">{formatRemaining(remaining)}</div>}
      {buff.kind === 'debuff' && <div className="buff-tip-debuff">{t('buff.debuff')}</div>}
    </div>
  );
};

/** A right click on Infinity Arrow or Expansion of Wizardry asks to cancel it (NewUIBuffWindow.cpp:240-253). */
function askCancel(buff: ActiveBuff): void {
  const skill = skills.buffCancelSkill(buff.id);
  if (skill === null) return;
  MsgBox.popUpMsgWin(MsgWinCode.ConfirmCancelBuff, skillDisplayName(skill) ?? buff.name, () => skills.cancelBuff(skill));
}

/**
 * `CNewUIBuffWindow`: the hero's buffs then debuffs (MagicEffectStatus 0x07)
 * as 20×28 cells of `newui_statusicon*.OZJ`, 8 to a line, 5 px apart, in the
 * 640×480 stage. Hovering an icon shows its tip under the icon's centre.
 */
/** The short time under an icon: minutes while above one, then seconds. */
export function shortRemaining(seconds: number): string {
  const s = Math.ceil(seconds);
  return s >= 60 ? `${Math.floor(s / 60)}m` : `${s}s`;
}

/** Ours: the time left under each icon, refreshed with the tip's clock. */
const BuffTime = ({ id }: { id: number }) => {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTick(t => t + 1), TICK_MS);
    return () => window.clearInterval(timer);
  }, []);
  const remaining = skills.buffRemaining(id);
  return remaining === null ? null : <div className="buff-time">{shortRemaining(remaining)}</div>;
};

export const BuffBar = observer(({inline = false}: {inline?: boolean}) => {
  const buffs = skills.activeBuffs;
  const scale = useUiStageScale();
  const [hovered, setHovered] = useState(-1);

  const bonus = gensBonus.get();
  if (serverSetting('communityHud') !== inline || (buffs.length === 0 && !bonus)) return null;
  const bonusAt = buffs.length;

  return (
    <div
      className={inline ? "buff-bar community-buffs" : "buff-bar"}
      style={inline ? undefined : { left: BAR_X * scale, top: BAR_Y * scale, transform: `scale(${scale})` }}
    >
      {buffs.map((buff, i) => {
        const x = (i % ICONS_PER_LINE) * (BUFF_ICON_WIDTH + ICON_SPACE);
        const y = Math.floor(i / ICONS_PER_LINE) * (BUFF_ICON_HEIGHT + ICON_SPACE);
        const cell = buffIconCell(buff.id);
        const style = { left: x, top: y, width: BUFF_ICON_WIDTH, height: BUFF_ICON_HEIGHT };
        return (
          <div
            key={buff.id}
            className={`buff ${buff.kind}`}
            style={style}
            onPointerEnter={() => setHovered(buff.id)}
            onPointerLeave={() => setHovered(h => (h === buff.id ? -1 : h))}
            onContextMenu={e => {
              e.preventDefault();
              askCancel(buff);
            }}
          >
            {cell ? (
              <MuSpriteFrame
                file={cell.file}
                x={cell.x}
                y={cell.y}
                width={BUFF_ICON_WIDTH}
                height={BUFF_ICON_HEIGHT}
              />
            ) : (
              <div className="buff-text">{buff.name.slice(0, 3)}</div>
            )}
            {inline && <BuffTime id={buff.id} />}
            {hovered === buff.id && (
              <BuffTip buff={buff} x={BUFF_ICON_WIDTH / 2} y={BUFF_ICON_WIDTH} />
            )}
          </div>
        );
      })}
      {bonus && <GensBonusCell bonus={bonus}
        x={(bonusAt % ICONS_PER_LINE) * (BUFF_ICON_WIDTH + ICON_SPACE)}
        y={Math.floor(bonusAt / ICONS_PER_LINE) * (BUFF_ICON_HEIGHT + ICON_SPACE)} />}
    </div>
  );
});
