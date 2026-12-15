import { expect, it } from 'vitest';
import { i18n } from '@/i18n';
import { titleText } from './titleText';

it('calls the slayer of a Genocider a Genocider', () => {
  i18n.setLanguage('pt');
  expect(titleText('monsterSlayer', 357)).toBe('Genocida de Genocida');
  expect(titleText('monsterSlayer', 556)).toBe('Genocida de Guerreiro Genocida');
  expect(titleText('monsterSlayer', 18)).toMatch(/^Exterminador de /);
  i18n.setLanguage('en');
});
