/** German text of the `master_skills` window. */

import type en from './en';

export default {
  'master.level': 'Meisterstufe',
  'master.available': 'Verfügbare Punkte',
  'master.reset': 'Fertigkeiten zurücksetzen',
  'master.resetConfirm': 'Alle investierten Meisterpunkte ({points}) zur Neuverteilung zurückholen?',
  'master.spendPoint': '{points} Master-Punkt für {skill} ausgeben?',
  'master.spendPoints': '{points} Master-Punkte für {skill} ausgeben?',
  'master.skillFallback': 'Fertigkeit {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
