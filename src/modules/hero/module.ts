import { defineModule } from '../module';
import { installExperienceRate } from './experienceRate';
import { installNet } from './net';
import { installHunting } from './hunting';

export default defineModule({
  id: 'hero',
  core: true,
  install(api) {
    installExperienceRate(api);
    installHunting(api);
    installNet();
  },
});
