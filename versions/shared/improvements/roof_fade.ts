import { defineImprovement } from '@/controllers/fidelity';

/** Optional geometric fade for overhead scenery outside registered buildings. */
export default defineImprovement({
  id: 'roofFade',
  preset: 'enhanced',
  labelKey: 'fidelity.roofFade',
  hintKey: 'fidelity.roofFade.hint',
});
