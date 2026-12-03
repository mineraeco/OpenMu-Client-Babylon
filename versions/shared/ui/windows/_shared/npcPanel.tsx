import { observer } from 'mobx-react-lite';
import type { ReactNode } from 'react';
import { PlayerWindow } from './playerWindow';
import './npcPanel.less';

type Props = {
  title: string;
  id: string;
  height?: number;
  width?: number;
  onClose(): void;
  children: ReactNode;
};

export const NpcPanel = observer(function NpcPanel({ title, id, height, width, onClose, children }: Props) {
  return <PlayerWindow id={id} width={width} height={height} column={1} community className="npc-panel" label={title} onClose={onClose}>
    <div className="npc-panel-body" data-no-drag>{children}</div>
  </PlayerWindow>;
});

export const NpcPrompt = observer(function NpcPrompt({ title, children, actions }: {
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return <div className="npc-prompt-layer" data-no-drag>
    <section role="dialog" aria-modal="true" aria-label={title} className="npc-prompt">
      <header>{title}</header><div className="npc-copy">{children}</div><footer>{actions}</footer>
    </section>
  </div>;
});
