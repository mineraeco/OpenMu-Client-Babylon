import { afterEach, expect, it } from 'vitest';
import { GameOptions } from '@/controllers/settings';
import { i18n } from '@/i18n';
import { localiseEventNames, serverLine } from './eventNames';

const was = { language: i18n.language, english: GameOptions.englishEventNames };
afterEach(() => {
  i18n.setLanguage(was.language);
  GameOptions.englishEventNames = was.english;
});

it('translates an event line and keeps the event name in English by default', () => {
  i18n.setLanguage('pt');
  GameOptions.englishEventNames = true;
  expect(serverLine('Blood Castle 3 starts in 5 minutes.')).toBe('Blood Castle 3 começa em 5 minutos.');
  expect(serverLine('[Lorencia] Golden invasion!')).toBe('[Lorencia] Golden Invasion começou!');
});

it('names the events in the interface language when the option is off', () => {
  i18n.setLanguage('pt');
  GameOptions.englishEventNames = false;
  expect(localiseEventNames('[Lorencia] Golden Invasion começou!')).toBe('[Lorencia] Invasão Dourada começou!');
  expect(serverLine('Chaos Castle 1 starts in 3 minutes.')).toBe('Castelo do Caos 1 começa em 3 minutos.');
});

it('translates the Kanturu announcements into Spanish', () => {
  i18n.setLanguage('es');
  expect(serverLine('The Kanturu Tower has closed.')).not.toBe('The Kanturu Tower has closed.');
});

it('translates the whole entrance line, with the event name following the option', () => {
  i18n.setLanguage('pt');
  GameOptions.englishEventNames = true;
  expect(serverLine('Chaos Castle entrance is open and closes in 5 minute(s).')).toBe('Chaos Castle está aberto e fecha em 5 minuto(s).');
  expect(serverLine('Kanturu Refinery Tower entrance closed.')).toBe('Kanturu Refinery Tower fechou.');
  GameOptions.englishEventNames = false;
  expect(serverLine('Chaos Castle entrance is open and closes in 5 minute(s).')).toBe('Castelo do Caos está aberto e fecha em 5 minuto(s).');
  i18n.setLanguage('en');
  expect(serverLine('Chaos Castle entrance is open and closes in 5 minute(s).')).toBe('Chaos Castle entrance is open and closes in 5 minute(s).');
});
