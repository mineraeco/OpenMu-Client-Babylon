import { defineModule } from '../module';
import { installExperienceRate } from './experienceRate';
import { installNet } from './net';
import { installHunting } from './hunting';
import { installTitles } from './titles';
import { installWardrobe } from './wardrobe';
import { installEffectTimes } from './effectTimes';

export default defineModule({
  id: 'hero',
  core: true,
  install(api) {
    installExperienceRate(api);
    installHunting(api);
    if (api) installTitles();
    installWardrobe();
    installEffectTimes(api);
    installNet();
  },
});
