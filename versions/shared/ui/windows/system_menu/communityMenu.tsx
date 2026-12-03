import type { ReactNode } from 'react';
import { observer } from 'mobx-react-lite';
import { t, type TextKey } from '@/i18n';
import { uiClick } from '@/controllers/sound/sfx';
import './style.less';

export const CommunityMenu = observer(function CommunityMenu({ children, closeLabel, onClose }: {
  children: ReactNode;
  closeLabel: TextKey;
  onClose: () => void;
}) {
  return <div className="system-menu-layer community-menu-layer"
    onPointerDown={event => { if (event.target === event.currentTarget) event.preventDefault(); }}>
    <section className="community-system-menu" role="dialog" aria-modal="true" aria-label={t('bottomBar.menu')}
      onKeyDown={event => {
        if (event.key === 'Escape') return;
        event.stopPropagation();
        if (event.key !== 'Tab') return;
        const buttons = event.currentTarget.querySelectorAll('button');
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey && event.target === first) { event.preventDefault(); last.focus(); }
        if (!event.shiftKey && event.target === last) { event.preventDefault(); first.focus(); }
      }}>
      <header><h2>{t('bottomBar.menu')}</h2><kbd>Esc</kbd></header>
      <div className="system-menu-actions">{children}</div>
      <footer><button type="button" autoFocus onClick={uiClick(onClose)}>{t(closeLabel)}</button></footer>
    </section>
  </div>;
});
