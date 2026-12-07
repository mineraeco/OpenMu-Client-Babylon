import { useEffect, useId, type ReactNode } from 'react';
import { observer } from 'mobx-react-lite';
import './requestCard.less';

type Props = {
  /** The small heading: what is being asked. */
  title: string;
  /** Who asks, set large under the title. */
  name?: string;
  /** The question itself. */
  text: ReactNode;
  acceptLabel: string;
  declineLabel: string;
  onAnswer(accepted: boolean): void;
};

/**
 * MekkaMU's request card (trade, party, guild and friend requests): the game stays playable behind
 * it and only the card takes clicks. Enter accepts, Escape declines.
 */
export const RequestCard = observer(function RequestCard({ title, name, text, acceptLabel, declineLabel, onAnswer }: Props) {
  const titleId = useId();

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Enter') onAnswer(true);
      else if (event.key === 'Escape') onAnswer(false);
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onAnswer]);

  return (
    <div className="request-card-layer">
      <div className="request-card" role="alertdialog" aria-labelledby={titleId}>
        <div className="request-card-title" id={titleId}>{title}</div>
        {name && <div className="request-card-name">{name}</div>}
        <div className="request-card-text">{text}</div>
        <div className="request-card-buttons">
          <button type="button" className="request-card-btn is-accept" onClick={() => onAnswer(true)}>
            {acceptLabel}<kbd>Enter</kbd>
          </button>
          <button type="button" className="request-card-btn" onClick={() => onAnswer(false)}>
            {declineLabel}<kbd>Esc</kbd>
          </button>
        </div>
      </div>
    </div>
  );
});
