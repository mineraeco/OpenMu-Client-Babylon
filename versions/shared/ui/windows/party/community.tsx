import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { observer } from 'mobx-react-lite';
import { t } from '@/i18n';
import { PartyVisit } from '@/modules/party/visit';
import { Commands } from '@/modules/chat/commands';
import { Hero } from '@/modules/hero';
import { Social } from '@/modules/social/social';
import { requestRecruitment, type Recruitment, type PartyRule } from '@/modules/party/recruitment';
import { MuResizeGrip, useContentWindowChrome } from '@/controllers/interface/components/mu_window';

const RecruitmentSettings = observer(({ rule, max, busy, save, close }: {
  rule: PartyRule | null; max: number; busy: boolean; save(rule: PartyRule): Promise<void>; close(): void;
}) => {
  const [draft, setDraft] = useState<{ level: string; guild: boolean } | null>(null);
  const level = draft?.level ?? String(rule?.level ?? 1);
  const guild = draft?.guild ?? rule?.guild ?? false;
  const noGuild = !Social.myGuild;
  const apply = (next: { level: string; guild: boolean }) => {
    const n = Number(next.level);
    if (!Number.isInteger(n) || n < 1 || n > max) {
      setDraft(null);
      return;
    }
    if (rule && rule.level === n && rule.guild === next.guild && !busy) {
      setDraft(null);
      return;
    }
    setDraft(next);
    void save({ level: n, guild: next.guild }).then(() => setDraft(d => d === next ? null : d));
  };

  return <form className="party-rules" onSubmit={e => { e.preventDefault(); apply({ level, guild }); }}>
    <label>{t('warp.minLevel')} <input type="number" required min={1} max={max} value={level}
      onChange={e => setDraft({ level: e.target.value, guild })}
      onKeyDown={e => {
        e.stopPropagation();
        if (rule && e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
      }}
      onBlur={e => {
        if (rule && draft && !e.relatedTarget?.closest('[data-close-recruitment]')) apply(draft);
      }} /></label>
    <label><input type="checkbox" disabled={noGuild && !guild} checked={guild}
      aria-describedby={noGuild ? 'party-guild-hint' : undefined}
      onChange={e => {
        const next = { level, guild: e.target.checked };
        if (rule) apply(next);
        else setDraft(next);
      }} />{t('party.guildOnly')}</label>
    {noGuild && <small id="party-guild-hint">{t('guild.notInGuild')}</small>}
    <div>{rule ? <button type="button" data-close-recruitment disabled={busy} onClick={close}>{t('common.close')}</button>
      : <button type="submit" className="primary" disabled={busy}>{t('party.recruit')}</button>}</div>
  </form>;
});

export const CommunityParty = observer(({ close, cast, nearby }: { close(): void; cast(name: string): void; nearby: ReactNode }) => {
  const [tab, setTab] = useState<'members' | 'auto'>('members');
  const [state, setState] = useState<Recruitment | null>(null);
  const [transfer, setTransfer] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const writes = useRef(Promise.resolve());
  const pending = useRef(0);
  const page = useRef(0);
  const generation = useRef(0);
  const canManage = !Social.inParty || Social.isPartyLeader;
  // Moved and resized like the other community panels: drag the header or body, the corner grip scales it.
  const chrome = useContentWindowChrome('community-party', 345, 420, close);

  function send(command: Parameters<typeof requestRecruitment>[0], wanted = page.current): Promise<void> {
    if (command.op === 'list') return pending.current ? Promise.resolve() : execute(command, wanted);
    pending.current++;
    setBusy(true);
    setError(false);
    // Blurring the level field and then toggling the guild rule can generate two edits in one click.
    writes.current = writes.current.then(() => execute(command, wanted)).finally(() => {
      pending.current--;
      if (active.current && !pending.current) setBusy(false);
    });
    return writes.current;
  }

  const execute = useCallback(async (command: Parameters<typeof requestRecruitment>[0], wanted: number) => {
    const write = command.op !== 'list';
    const revision = ++generation.current;
    try {
      const reply = await requestRecruitment(command, wanted);
      if (active.current && revision === generation.current) {
        page.current = reply.page;
        setState(reply);
        if (write) setError(!reply.result);
      }
    } catch {
      if (active.current && revision === generation.current) { setState(null); if (write) setError(true); }
    }
  }, []);

  useEffect(() => {
    active.current = true;
    const refresh = () => { if (!pending.current && !document.hidden) void execute({ op: 'list' }, page.current); };
    refresh();
    const interval = window.setInterval(refresh, 6000);
    return () => { active.current = false; window.clearInterval(interval); };
  }, [execute]);

  const members = Social.partyMembers;
  const candidate = Social.isPartyLeader && members.some(m => m.name === transfer && m.name !== Hero.name) ? transfer : '';
  return <section className="community-party" role="dialog" aria-label={t('party.title')} ref={chrome.ref}
    style={{ ...chrome.style, width: undefined, height: undefined,
      ...(chrome.anchored ? { transform: `translateY(-50%) scale(${chrome.scale})`, transformOrigin: '100% 50%' } : {}) }}
    onPointerDown={event => { event.stopPropagation(); chrome.onPointerDown(event); }}>
    <header><h2>{t('party.title')}</h2><button type="button" data-no-drag aria-label={t('common.close')} onClick={close}>×</button></header>
    <nav data-no-drag>
      <button aria-pressed={tab === 'members'} onClick={() => setTab('members')}>{t('party.title')}</button>
      {state && <button aria-pressed={tab === 'auto'} onClick={() => setTab('auto')}>AutoParty</button>}
    </nav>
    <div className="party-scroll" data-no-drag>
      {error && <p role="status">{t('party.unavailable')}</p>}
      {tab === 'members' ? <>
        {members.length === 0 && <p>{t('party.notInParty')}</p>}
        {members.map((m, i) => {
          const percent = m.healthStep >= 0 ? m.healthStep * 10 : (m.maximumHealth ? 100 * m.currentHealth / m.maximumHealth : 100);
          const me = m.name === Hero.name;
          const online = me || state?.members?.find(member => member.name === m.name)?.online;
          return <div className="party-member" key={m.name}>
            <div className="party-member-info"><button className="party-member-name" onClick={() => cast(m.name)}>{m.name}</button>
              {online !== undefined && <small className="party-presence" data-online={online}>{online ? t('party.online') : t('common.offline')}</small>}
              <meter aria-label="HP" min={0} max={100} value={percent} /></div>
            {!me && <button disabled={!online} title={t('party.goTo', { name: m.name })} onClick={() => {
              Commands.stopFollowing();
              PartyVisit.start(m.name);
            }}>{t('party.go')}</button>}
            {i === 0 ? <span className="party-crown" title={t('party.leader')} aria-label={t('party.leader')}>★</span>
              : Social.isPartyLeader && state && <button className="party-promote" title={t('party.transfer', { name: m.name })}
                aria-label={t('party.transfer', { name: m.name })} onClick={() => setTransfer(m.name)}>☆</button>}
            {(me || Social.isPartyLeader) && <button aria-label={me ? t('party.leave') : t('party.kick', { name: m.name })}
              title={me ? t('party.leave') : t('party.kick', { name: m.name })} onClick={() => me ? Social.partyLeave() : Social.partyKick(m.index)}>×</button>}
          </div>;
        })}
        {candidate && <div className="party-confirm"><strong>{t('party.transfer', { name: candidate })}</strong><div>
          <button onClick={() => setTransfer('')}>{t('common.cancel')}</button>
          <button className="primary" disabled={busy} onClick={() => { setTransfer(''); void send({ op: 'transfer', target: candidate }); }}>{t('common.ok')}</button>
        </div></div>}
        {nearby}
      </> : <>
        {canManage && state && <RecruitmentSettings key={state.own ? 'open' : 'closed'} rule={state.own} max={state.maxLevel} busy={busy}
          save={rule => send({ op: 'open', ...rule })} close={() => void send({ op: 'close' })} />}
        <h3>{t('party.openGroups')}</h3>
        {state?.openings.length === 0 && <p>{t('party.noOpenGroups')}</p>}
        {state?.openings.map(o => <div className="party-opening" key={o.leader}><div><strong>{o.leader}</strong>
          <small>{o.members}/{o.capacity} · {t('warp.minLevel')} {o.rule.level}{o.rule.guild && ' · ' + t('party.guildOnly')}</small></div>
          <button disabled={busy || !o.eligible} onClick={() => void send({ op: 'join', target: o.leader })}>{t('guild.join')}</button>
        </div>)}
        {state && state.pages > 1 && <div className="party-pages">
          <button disabled={busy || state.page === 0} onClick={() => void send({ op: 'list' }, state.page - 1)}>{t('marketplace.prev')}</button>
          <span>{t('marketplace.page', { page: state.page + 1, total: state.pages })}</span>
          <button disabled={busy || state.page + 1 >= state.pages} onClick={() => void send({ op: 'list' }, state.page + 1)}>{t('marketplace.next')}</button>
        </div>}
      </>}
    </div>
    <MuResizeGrip id="community-party" width={chrome.width} />
  </section>;
});
