/** Spanish text of the `mu_helper_buttons` HUD element. */

import type en from './en';

export default {
  'muHelperButtons.start': 'Activar ayudante',
  'muHelperButtons.stop': 'Detener ayudante',
  'muHelperButtons.settings': 'Ajustes del ayudante',
  'muHelperButtons.nextLevel': "Próx. nivel ~{time}",
  'muHelperButtons.nextLevelHelp': "Faltan {amount} de experiencia para el próximo nivel, al ritmo del último minuto",
  'muHelperButtons.uptime': "Tiempo activo",
  'muHelperButtons.uptimeHelp': "Cuánto tiempo lleva activo el ayudante",
} satisfies Partial<Record<keyof typeof en, string>>;
