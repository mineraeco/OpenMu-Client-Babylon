import { observer } from 'mobx-react-lite';
import { useId, useRef } from 'react';
import releases from './releaseHistory.json';
import styles from './releaseNotes.module.css';

const labels = {
  pt: { title: 'Notas da versão', close: 'Fechar', community: 'Grupo do MekkaMU no WhatsApp' },
  en: { title: 'Release notes', close: 'Close', community: 'MekkaMU WhatsApp group' },
  es: { title: 'Notas de la versión', close: 'Cerrar', community: 'Grupo de MekkaMU en WhatsApp' },
};

const locales = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' };

/** The publication time of a release on the server clock (São Paulo), without seconds. */
function published(lang: keyof typeof locales, publishedAt?: string) {
  if (!publishedAt) return null;
  const text = new Intl.DateTimeFormat(locales[lang], {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(publishedAt));
  return <time className={styles.published} dateTime={publishedAt}>{text} (GMT−3)</time>;
}

/** The players' WhatsApp group. */
export const WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/EVOAic3UZVLF2SlNsOE2SL';

/** A chat bubble with a handset, the mark players know the group by. */
function WhatsAppIcon() {
  return <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    <path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 1.8a8.2 8.2 0 1 1-4.2 15.3l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 0 1 12 3.8Z" />
    <path fill="currentColor" d="M8.7 7.2c-.2 0-.5 0-.7.3-.3.3-1 1-1 2.3s1 2.7 1.2 2.9c.1.2 2 3.1 4.9 4.3 2.4.9 2.9.8 3.4.7.5 0 1.7-.7 1.9-1.4.2-.7.2-1.3.2-1.4l-.5-.3-1.8-.9c-.3-.1-.5-.1-.7.1l-.8 1c-.2.2-.3.2-.6.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.5l-.8-2c-.2-.5-.4-.5-.6-.5h-.5Z" />
  </svg>;
}

export const ReleaseNotes = observer(function ReleaseNotes({ language }: { language: string }) {
  const lang = language === 'pt' || language === 'es' ? language : 'en';
  const { title, close, community } = labels[lang];
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [current, ...previous] = releases;
  return <div lang={lang} className={styles.widget} onPointerDown={event => event.stopPropagation()}>
    <a className={styles.whatsapp} href={WHATSAPP_GROUP_URL} target="_blank" rel="noopener noreferrer"
      aria-label={community} title={community}><WhatsAppIcon /></a>
    <button type="button" className={styles.trigger} aria-haspopup="dialog"
      aria-label={title + ' · ' + current.version} onClick={() => dialog.current?.showModal()}>
      {current.version}<span aria-hidden="true">▴</span>
    </button>
    <dialog ref={dialog} className={styles.panel} aria-labelledby={titleId}
      onWheel={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
      <header className={styles.heading}>
        <h2 id={titleId}>{title}</h2>
        <button type="button" aria-label={close} onClick={() => dialog.current?.close()}>×</button>
      </header>
      <div className={styles.entries}>
        <h3>{current.version} {published(lang, current.publishedAt)}</h3>
        <ul>{current.notes[lang].map(note => <li key={note}>{note}</li>)}</ul>
        {previous.map(release => <details key={release.version}>
          <summary>{release.version} {published(lang, release.publishedAt)}</summary>
          <ul>{release.notes[lang].map(note => <li key={note}>{note}</li>)}</ul>
        </details>)}
      </div>
    </dialog>
  </div>;
});
