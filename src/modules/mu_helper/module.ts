import { defineModule } from '../module';
import { installNet } from './net';
import { installHelperPackets } from './state';
import { installResume } from './resume';

export default defineModule({
  id: 'mu_helper',
  install: api => {
    installHelperPackets(api);
    installNet();
    installResume();
  },
});
