import { observer } from 'mobx-react-lite';
import { t } from '@/i18n';
import { uiClick } from '@/controllers/sound';
import { classFromAppearance } from '@/controllers/actors/deserializeAppearance';
import { getClassName } from '@/modules/hero/characterStats';
import { MAX_CHARACTERS, type ListedCharacter } from './character_list/roster';

type CharacterActionsProps = {
  selected: ListedCharacter | undefined;
  count: number;
  loading: boolean;
  selecting: boolean;
  onCreate: () => void;
  onConnect: () => void;
  onDelete: () => void;
  onMenu: () => void;
};

/**
 * The community HUD's character bar: labelled Create, Enter and Delete
 * buttons in one panel at the bottom centre, with the picked character's line.
 */
export const CharacterActions = observer((props: CharacterActionsProps) => {
  const { selected, count, loading } = props;

  return (
    <section className="char-actions" aria-label={t('characters.select')}>
      <div className="char-actions-info" role="status">
        {selected ? (
          <>
            <strong>{selected.Name}</strong>
            <span>
              {getClassName(classFromAppearance(selected.Appearance))} · {t('common.level')}{' '}
              {selected.Level}
            </span>
          </>
        ) : (
          <span>
            {loading
              ? t('characters.loading')
              : count === 0
                ? t('characters.none')
                : t('characters.pickHint')}
          </span>
        )}
      </div>
      <div className="char-actions-buttons">
        <button type="button" className="char-actions-menu" onClick={uiClick(props.onMenu)}>
          {t('characters.menu')}
        </button>
        <button
          type="button"
          className="char-actions-create"
          disabled={loading || count >= MAX_CHARACTERS}
          onClick={uiClick(props.onCreate)}
        >
          {t('characters.create')}
          <small>{t('characters.slots', { count, max: MAX_CHARACTERS })}</small>
        </button>
        <button
          type="button"
          className="char-actions-enter"
          disabled={!selected || props.selecting}
          onClick={uiClick(props.onConnect)}
        >
          {t('characters.enter')}
        </button>
        <button
          type="button"
          className="char-actions-delete"
          disabled={!selected}
          onClick={uiClick(props.onDelete)}
        >
          {t('characters.delete')}
        </button>
      </div>
    </section>
  );
});
