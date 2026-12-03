import { defineModule } from '../module';
import { installRecruitment } from './recruitment';
import { installNet } from './net';

export default defineModule({
  id: 'party',
  install(api) {
    installRecruitment(api);
    installNet();
  },
});
