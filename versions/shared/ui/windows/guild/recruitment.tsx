import { observer } from 'mobx-react-lite';
import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import { guildDirectory, noteGuildBoard, type GuildBoard } from '@/modules/guild/recruitment';
import { Hero } from '@/modules/hero';
import { Social } from '@/modules/social/social';
import { NpcPrompt } from '../_shared/npcPanel';

type Operation = Parameters<typeof guildDirectory>[0]['op'];

export const GuildRecruitment = observer(({ manage, back }: { manage: boolean; back?: () => void }) => {
  const [board, setBoard] = useState<GuildBoard | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [heir, setHeir] = useState('');
  const [confirm, setConfirm] = useState(false);
  const view = useRef<AbortController | null>(null);

  useEffect(() => {
    const scope = new AbortController();
    view.current = scope;
    setPending(true);
    setError(false);
    const timer = setTimeout(() => {
      guildDirectory({ op: 'list', page, search }).then(result => {
        if (scope.signal.aborted) return;
        setBoard(result);
        if (manage && page === 0) noteGuildBoard(result, true);
      }).catch(() => { if (!scope.signal.aborted) setError(true); })
        .finally(() => { if (!scope.signal.aborted) setPending(false); });
    }, 120);
    return () => { scope.abort(); clearTimeout(timer); };
  }, [search, page, manage]);

  async function act(op: Operation, target?: string) {
    const scope = view.current;
    if (pending || !scope || scope.signal.aborted) return;
    setPending(true);
    setError(false);
    try {
      const result = await guildDirectory({ op, target, page, search });
      if (scope.signal.aborted) return;
      setBoard(result);
      if (manage && page === 0) noteGuildBoard(result, true);
      setError(!result.success);
      if (manage && result.success && (op === 'approve' || op === 'transfer' || op === 'list')) Social.requestGuildList();
      if (op === 'transfer' && result.success) back?.();
    } catch { if (!scope.signal.aborted) setError(true); }
    finally { if (!scope.signal.aborted) setPending(false); }
  }

  return <div className="guild-recruitment" data-no-drag>
    <header><h3>{t(manage ? 'guild.applications' : 'guild.directory')}</h3>
      <button type="button" disabled={pending} aria-label={t('guild.refresh')} onClick={() => void act('list')}>↻</button></header>
    {manage ? <label><input type="checkbox" checked={board?.accepting ?? false} disabled={pending || !board}
      onChange={e => void act(e.target.checked ? 'open' : 'close')} />{t('guild.acceptApplications')}</label> :
      <input type="search" aria-label={t('guild.directory')} placeholder={t('guild.directory')} value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} />}
    {board?.rows.map(row => <div className="guild-application" key={row.id}>
      <strong>{row.name}</strong>
      {manage && <small>{t('gm.param.level')} {row.level} · {t('gm.param.resets')} {row.resets}</small>}
      <div>{manage ? <>
        <button disabled={pending} onClick={() => void act('approve', row.id)}>{t('options.partyInviteReply.accept')}</button>
        <button disabled={pending} onClick={() => void act('reject', row.id)}>{t('options.partyInviteReply.decline')}</button>
      </> : <button disabled={row.pending || pending} onClick={() => void act('apply', row.id)}>
        {t(row.pending ? 'marketplace.status.pending' : 'guild.apply')}</button>}</div>
    </div>)}
    {board && board.rows.length === 0 && <p>{t(manage ? 'guild.noApplications' : 'guild.noOpenGuilds')}</p>}
    {(page > 0 || board?.more) && <nav><button disabled={!page || pending} onClick={() => setPage(page - 1)}>‹</button>
      <span>{page + 1}</span><button disabled={!board?.more || pending} onClick={() => setPage(page + 1)}>›</button></nav>}
    {manage && <section>
      <h3>{t('guild.transfer')}</h3>
      <select aria-label={t('guild.col.name')} value={heir} onChange={e => setHeir(e.target.value)}>
        <option value="">-</option>{Social.guildMembers.filter(m => m.name !== Hero.name).map(m => <option key={m.name}>{m.name}</option>)}
      </select><button disabled={!heir || pending} onClick={() => setConfirm(true)}>{t('guild.transfer')}</button>
    </section>}
    {error && <p role="alert">{t('guild.requestFailed')}</p>}
    {back && <button onClick={back}>{t('common.close')}</button>}
    {confirm && <NpcPrompt title={t('guild.transfer')} actions={<>
      <button onClick={() => setConfirm(false)}>{t('common.cancel')}</button>
      <button onClick={() => { setConfirm(false); void act('transfer', heir); }}>{t('common.ok')}</button>
    </>}><p>{t('party.transfer', { name: heir })}</p></NpcPrompt>}
  </div>;
});

/** The guild server checks the current master again when saving. */
export const GuildNotice = observer(({ master }: { master: boolean }) => {
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let mounted = true;
    guildDirectory({ op: 'list' }).then(board => {
      if (mounted) { setNotice(board.notice ?? ''); setDraft(board.notice ?? ''); }
    }).catch(() => { if (mounted) setError(true); });
    return () => { mounted = false; };
  }, []);
  async function save() {
    setBusy(true);
    try {
      const board = await guildDirectory({ op: 'notice', notice: draft });
      setError(!board.success);
      if (board.success) { setNotice(board.notice ?? ''); setEditing(false); }
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  return <div className="guild-board-notice">
    {master && editing ? <>
      <textarea autoFocus aria-label={t('guild.notice')} value={draft} maxLength={120} rows={2}
        disabled={busy} onKeyDown={e => e.stopPropagation()} onChange={e => setDraft(e.target.value)} />
      <div><button type="button" disabled={busy} onClick={() => setEditing(false)}>{t('common.cancel')}</button>
        <button type="button" disabled={busy || notice === draft} onClick={() => void save()}>{t('muHelper.save')}</button></div>
    </> : <>
      <p>{notice || (notice === '' ? t('guild.noAnnouncement') : '')}</p>
      {master && notice !== null && <button type="button" onClick={() => { setDraft(notice); setEditing(true); }}>
        {t('guild.editNotice')}</button>}
    </>}
    {error && <small role="alert">{t('guild.requestFailed')}</small>}
  </div>;
});
