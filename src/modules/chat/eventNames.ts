import { GameOptions } from '@/controllers/settings';
import { t, type TextKey } from '@/i18n';
import { translateServerText } from '@/i18n/serverText';

/**
 * Ours: the event names a server line carries stay in English, as the item names do, unless the
 * player turns `englishEventNames` off; then each known name reads in the interface language.
 * Longest first, so "Chaos Castle" is not found inside a longer name.
 */
const EVENT_NAMES: readonly (readonly [english: string, key: TextKey])[] = ([
  ['Blood Castle', 'eventName.bloodCastle'],
  ['Devil Square', 'eventName.devilSquare'],
  ['Chaos Castle', 'eventName.chaosCastle'],
  ['Illusion Temple', 'eventName.illusionTemple'],
  ['Golden Invasion', 'eventName.goldenInvasion'],
  ['Red Dragon Invasion', 'eventName.redDragonInvasion'],
  ['White Wizard Invasion', 'eventName.whiteWizardInvasion'],
  ['Happy Hour', 'eventName.happyHour'],
  ['Castle Siege', 'eventName.castleSiege'],
  ['Doppelganger', 'eventName.doppelganger'],
  ['Kanturu Refinery Tower', 'eventName.kanturuRefineryTower'],
] as const).slice().sort((a, b) => b[0].length - a[0].length);

/** The line with every known event name in the interface language, when the option asks for it. */
export function localiseEventNames(text: string): string {
  if (GameOptions.englishEventNames) return text;
  let out = text;
  for (const [english, key] of EVENT_NAMES) {
    if (out.includes(english)) out = out.split(english).join(t(key));
  }
  return out;
}

/** A server sentence as the player reads it: the catalogue's translation, then the event names. */
export function serverLine(text: string): string {
  return localiseEventNames(translateServerText(text));
}
