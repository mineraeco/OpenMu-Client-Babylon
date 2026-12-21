import { observer } from 'mobx-react-lite';
import type { ReactNode } from 'react';
import { MuResizeGrip, useWindowChrome } from '@/controllers/interface/components/mu_window';
import { t } from '@/i18n';

export const RailWindow = observer(function RailWindow({ id, title, caption, onClose, children, extraWidth = 0 }: {
  id: 'community-ranking' | 'community-events' | 'community-spots' | 'community-coliseum' | 'community-wardrobe'; title: string; caption?: ReactNode; onClose: () => void; children: ReactNode;
  /** MekkaMU: the width of a side pane open next to the content, like the events' details. */
  extraWidth?: number;
}) {
  const width = (id === 'community-ranking' ? 495 : id === 'community-coliseum' ? 680 : id === 'community-wardrobe' ? 290 : id === 'community-spots' ? 380 : 350) + extraWidth;
  const height = id === 'community-ranking' ? 432 : id === 'community-spots' ? 440 : id === 'community-coliseum' ? 440 : id === 'community-wardrobe' ? 420 : 390;
  const chrome = useWindowChrome(id, { width, height, onClose });
  const centered = chrome.anchored ? {
    left: `calc(50% - ${width * chrome.scale / 2}px)`,
    top: `calc(50% - ${height * chrome.scale / 2}px)`,
  } : {};
  return <section id={id} className={`community-panel ${id}`} role="dialog" aria-label={title}
    ref={chrome.ref} style={{ ...chrome.style, ...centered, transformOrigin: '0 0' }}
    onPointerDown={e => { e.stopPropagation(); chrome.onPointerDown(e); }}>
    <header><h2>{title}</h2>{caption}<button type="button" data-no-drag aria-label={t('common.close')} onClick={onClose}>×</button></header>
    <div className="community-panel-body" data-no-drag>{children}</div>
    <MuResizeGrip id={id} width={width} />
  </section>;
});
