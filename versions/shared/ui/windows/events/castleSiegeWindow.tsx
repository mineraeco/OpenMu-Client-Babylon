import { observer } from 'mobx-react-lite';
import { t, type TextKey } from '@/i18n';
import { Hero } from '@/modules/hero';
import { Social } from '@/modules/social/social';
import {
  castleSiegeWindow,
  closeCastleSiege,
  giveUpSiege,
  refreshCastleSiege,
  registerGuildForSiege,
  registerSignOfLord,
  signOfLordSlot,
  type SiegeDate,
} from '@/modules/events/castleSiege';
import { NpcPanel } from '../_shared/npcPanel';

/**
 * MekkaMU: the Castle Siege guardsman's window (NPC 224): the castle's owner and period, the hero's
 * guild registration and the registered guilds, with the registration buttons. The state lives in
 * `src/modules/events/castleSiege.ts`.
 */

const pad = (n: number) => String(n).padStart(2, '0');

function formatDate(date: SiegeDate | null): string {
  return date ? `${pad(date.day)}/${pad(date.month)}/${date.year} ${pad(date.hour)}:${pad(date.minute)}` : '-';
}

function formatSeconds(total: number): string {
  const days = Math.floor(total / 86400);
  const hours = Math.floor(total / 3600) % 24;
  const minutes = Math.floor(total / 60) % 60;
  return days > 0 ? `${days}d ${hours}h${pad(minutes)}` : `${hours}h${pad(minutes)}`;
}

export const CastleSiegeWindow = observer(() => {
  const w = castleSiegeWindow();
  if (!w.open) return null;

  const { status, registration, guilds } = w;
  const inGuild = !!Social.myGuild;
  const registered = !!registration?.registered && !registration.givingUp;
  const hasSign = signOfLordSlot(Hero.items) >= 0;

  let myGuild: string;
  if (!inGuild) myGuild = t('castleSiege.noGuild');
  else if (!registration || !registration.registered) myGuild = t('castleSiege.notRegistered');
  else if (registration.givingUp) myGuild = t('castleSiege.gaveUp', { guild: registration.guildName });
  else myGuild = t('castleSiege.registeredAs', { guild: registration.guildName, marks: registration.marks });

  return <NpcPanel id="castle-siege" width={330} height={470} title={t('castleSiege.title')} onClose={() => closeCastleSiege()}>
    {status === null ? <p>{t(w.answered ? 'castleSiege.unavailable' : 'castleSiege.loading')}</p> : <dl className="castle-siege-facts">
      <div><dt>{t('castleSiege.owner')}</dt><dd>{status.ownerGuild || t('castleSiege.noOwner')}</dd></div>
      {status.ownerMaster && <div><dt>{t('castleSiege.master')}</dt><dd>{status.ownerMaster}</dd></div>}
      <div><dt>{t('castleSiege.state')}</dt><dd>{status.state ? t(`castleSiege.state.${status.state}` as TextKey) : '-'}</dd></div>
      <div><dt>{t('castleSiege.period')}</dt><dd>{formatDate(status.stateStart)} – {formatDate(status.stateEnd)}</dd></div>
      <div><dt>{t('castleSiege.siegeStart')}</dt><dd>{formatDate(status.siegeStart)}</dd></div>
      {status.remainingSeconds > 0 && <div><dt>{t('castleSiege.remaining')}</dt><dd>{formatSeconds(status.remainingSeconds)}</dd></div>}
    </dl>}
    <h3>{t('castleSiege.myGuild')}</h3>
    <p>{myGuild}</p>
    <h3>{t('castleSiege.guilds')}</h3>
    {guilds.length === 0 ? <p>{t('castleSiege.noGuilds')}</p> : <ol className="castle-siege-guilds">
      {guilds.map(guild => <li key={guild.name}>
        <span>{guild.name}</span>
        <small>{guild.givingUp ? t('castleSiege.gaveUpShort') : `${t('castleSiege.marks')}: ${guild.marks}`}</small>
      </li>)}
    </ol>}
    <div className="castle-siege-actions">
      <button type="button" disabled={!Social.isGuildMaster || registered} onClick={registerGuildForSiege}>{t('castleSiege.registerGuild')}</button>
      <button type="button" disabled={!registered || !hasSign} onClick={registerSignOfLord}>{t('castleSiege.registerSign')}</button>
      <button type="button" disabled={!Social.isGuildMaster || !registered} onClick={giveUpSiege}>{t('castleSiege.giveUp')}</button>
      <button type="button" onClick={refreshCastleSiege}>{t('castleSiege.refresh')}</button>
    </div>
  </NpcPanel>;
});
