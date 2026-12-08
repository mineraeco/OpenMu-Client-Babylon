import { MapTileObject } from '@/controllers/terrain/mapTileObject';
import { ParticleEmitter } from '@/controllers/fx/effectParticles';
import type { Entity, World } from '@/ecs/world';
import { CASTLE_EXIT_GATE_SPARKS } from './spec';

/**
 * MekkaMU: the gate out of the Senior's hall, drawn as before and marked with rising sparks so
 * players can find the exit. `MapTileObject` only runs emissions on effect-only objects, which
 * hide their model, so this one keeps its own emitter.
 */
export class CastleExitGateObject extends MapTileObject {
  /** One placement: its emitter must update with it, outside a prop batch. */
  static Batchable = false;

  #sparks: ParticleEmitter | null = null;

  async init(world: World, entity: Entity): Promise<void> {
    await super.init(world, entity);

    // The record sits 12 m up in the hall's wall; the sparks rise from the floor of the gate.
    const { x, z } = this.node.position;
    this.#sparks = new ParticleEmitter(
      world.scene,
      CASTLE_EXIT_GATE_SPARKS,
      { x, y: world.getTerrainHeight(x, z), z },
      this.node.rotation,
      this.node.scaling.x
    );
  }

  dispose(): void {
    this.#sparks = null;

    super.dispose();
  }

  Update(gameTime: World['gameTime']): void {
    super.Update(gameTime);

    if (!this.Ready) return;

    this.#sparks?.update();
  }
}
