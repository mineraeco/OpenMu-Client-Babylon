/** English text of the `buff_bar` HUD element. See src/i18n/readme.md. */

const en = {
  'buff.debuff': 'Debuff',
  'buff.remainingSec': '{seconds} sec',
  'buff.remainingMin': '{minutes} min {seconds} sec',
  'buff.gensName': "{gens} victory",
  'buff.gensBonus': "+{experience}% experience, +{drop}% item drop",
  'buff.gensWeek': "This week, for winning the gens war in Vulcanus",
};

export default en;

declare module '@/i18n' {
  interface TextOwners {
    'versions/shared/ui/hud/buff_bar': typeof en;
  }
}
