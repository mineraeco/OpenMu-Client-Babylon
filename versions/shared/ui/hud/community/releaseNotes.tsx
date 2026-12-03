import { observer } from 'mobx-react-lite';
import { useId, useRef } from 'react';
import releases from './releaseHistory.json';
import styles from './releaseNotes.module.css';

const labels = {
  pt: { title: 'Notas da versão', close: 'Fechar' },
  en: { title: 'Release notes', close: 'Close' },
  es: { title: 'Notas de la versión', close: 'Cerrar' },
};

export const ReleaseNotes = observer(function ReleaseNotes({ language }: { language: string }) {
  const lang = language === 'pt' || language === 'es' ? language : 'en';
  const { title, close } = labels[lang];
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [current, ...previous] = releases;
  return <div lang={lang} className={styles.widget} onPointerDown={event => event.stopPropagation()}>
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
        <h3>{current.version}</h3>
        <ul>{current.notes[lang].map(note => <li key={note}>{note}</li>)}</ul>
        {previous.map(release => <details key={release.version}>
          <summary>{release.version}</summary>
          <ul>{release.notes[lang].map(note => <li key={note}>{note}</li>)}</ul>
        </details>)}
      </div>
    </dialog>
  </div>;
});
