import type { CameraLayer } from './layer';
import { battleCastleLayer } from './battleCastle';

/**
 * THE LIST - every map with a camera override, one line each. Maps not
 * listed here use the wheel-zoom distance levels in `recipes.ts`. The only
 * place camera overrides are enumerated.
 */
export const CAMERA_LAYERS: readonly CameraLayer[] = [
  battleCastleLayer,
  // No pkFieldLayer: Vulcanus (PK Field) opens on the normal camera on MekkaMU (owner, 14 December 2026).
];
