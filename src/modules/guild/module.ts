import { defineModule } from '../module';
import { installGuildDirectory } from './recruitment';
import { installNet } from './net';

export default defineModule({
  id: 'guild',
  install(api) { installGuildDirectory(api); installNet(); },
});
