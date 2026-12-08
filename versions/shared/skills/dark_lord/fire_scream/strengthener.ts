import { defineSkill } from '@/controllers/skills/define';

import { A } from '@/controllers/combat/recipes';
import { MOUNTED_STRIKE } from '../_shared';

export default defineSkill({
  id: 518,
  name: "Fire Scream Stren",
  silentHeroCast: true,
  sound: 'Sound/Darklord_firescream', // Fire Scream Strengthener
  // MekkaMU: no re-use delay. The original Skill.bmd gives the Strengthener 10 s, which made the
  // Dark Lord's main skill wait after learning it in the master tree; the server never enforced it.
  clip: { ground: A.PLAYER_ATTACK_STRIKE, ...MOUNTED_STRIKE }, // Fire Scream Str
});
