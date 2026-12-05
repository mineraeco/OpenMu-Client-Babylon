import { defineModule } from '../module';
import { ItemShop } from './state';
import { installNet } from './net';

export default defineModule({
  id: 'item_shop',
  install(api) {
    api?.onPacket(ItemShop.setExpansions);
    installNet();
  },
});
