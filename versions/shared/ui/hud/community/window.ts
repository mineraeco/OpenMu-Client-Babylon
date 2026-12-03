import { defineWindow } from '@/controllers/interface/windows';
import { CommunityHud } from '.';

export default defineWindow({ id: 'community', slot: 'hud', order: 455, component: CommunityHud });
