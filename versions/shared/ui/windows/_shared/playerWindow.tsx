import type { CSSProperties, ReactNode } from 'react';
import { observer } from 'mobx-react-lite';
import { bottomBarScreenHeight, MuItemWindow, WINDOW_HEIGHT, WINDOW_WIDTH } from '@/controllers/interface/components/mu_window';
import { useUiViewport } from '@/controllers/interface/components/ui_stage';
import { MuWindows } from '@/controllers/interface/windowManager';
import { t } from '@/i18n';
import './playerWindow.less';

type Props = {
  id: string;
  className: string;
  column: number;
  community: boolean;
  label: string;
  height?: number;
  width?: number;
  headerAction?: ReactNode;
  anchoredStyle?: CSSProperties;
  pair?: { other: string; side: 'left' | 'right'; width?: number };
  onClose: () => void;
  children: ReactNode;
};

export const PlayerWindow = observer(function PlayerWindow({ community, className, height, width = WINDOW_WIDTH, label, onClose, pair, anchoredStyle, headerAction, ...props }: Props) {
  const viewport = useUiViewport();
  let style = MuWindows.placement(props.id).x === null ? anchoredStyle : undefined;
  if (community && pair && MuWindows.placement(props.id).x === null && MuWindows.placement(pair.other).x === null) {
    const ownScale = MuWindows.scaleOf(props.id);
    const otherScale = MuWindows.scaleOf(pair.other);
    const otherWidth = pair.width ?? MuWindows.widthOf(pair.other) ?? WINDOW_WIDTH;
    const fit = Math.min(1, viewport.width / (width * ownScale + otherWidth * otherScale));
    if (fit < 1 || pair.width !== undefined || width !== WINDOW_WIDTH) {
      const scale = ownScale * fit;
      style = {
        transform: `scale(${scale})`,
        right: pair.side === 'left' ? otherWidth * otherScale * fit : 0,
        bottom: Math.max(0, Math.min(bottomBarScreenHeight(), viewport.height - (height ?? WINDOW_HEIGHT) * scale)),
      };
    }
  }
  const header = community ? (
    <header className="player-window-header">
      <h2>{label}</h2>
      {headerAction ?? <button type="button" data-no-drag aria-label={t('common.close')} onClick={onClose}>×</button>}
    </header>
  ) : undefined;
  return <MuItemWindow {...props} style={style} label={label} onClose={onClose} frame={header}
    width={community ? width : undefined} height={community ? height : undefined} className={community ? `player-window ${className}` : className} />;
});
