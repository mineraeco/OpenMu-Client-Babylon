import { defineSkill } from '@/controllers/skills/define';
import { SUMMON_GRADED, elfSummon } from '../_shared';

/** Ours (MekkaMU): the Orb of Summoning +7 summons a blue Splinter Wolf. Cast like Summon Soldier. */
export default defineSkill({
  id: 37,
  name: 'Summon Splinter Wolf',
  visual: { area: elfSummon, impact: elfSummon, enhanced: SUMMON_GRADED },
  sound: 'Sound/sKnightDefense',
  target: 'self',
});
