/** Portuguese text of the `mu_helper_buttons` HUD element. */

import type en from './en';

export default {
  'muHelperButtons.start': 'Iniciar ajudante',
  'muHelperButtons.stop': 'Parar ajudante',
  'muHelperButtons.settings': 'Ajustes do ajudante',
  'muHelperButtons.nextLevel': "Próx. nível ~{time}",
  'muHelperButtons.nextLevelHelp': "Faltam {amount} de experiência para o próximo nível, no ritmo do último minuto",
} satisfies Partial<Record<keyof typeof en, string>>;
