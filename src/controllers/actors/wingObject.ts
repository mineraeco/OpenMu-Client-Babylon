import { DYE_COLOURS, isDarkDye, isLightDye } from './dyes';
import {
  Vector3,
  type AbstractMesh,
  type Material,
  type Scene,
  type StandardMaterial,
  type Texture,
  type TransformNode,
} from '../render/babylon/exports';
import type { World } from '../../ecs/world';
import { ModelObject } from '../render/modelObject';
import { getDataTexture, getMaterial, getScrollVariant } from '../assets/modelLoader';
import { BlendState } from '@versions/shared/objects/enum';
import {
  BonedParticleEmitter,
  HeldSprites,
  type BonedEmission,
  type HeldLook,
  type HeldPoint,
} from '../fx/effectParticles';
import { effects } from '../fx';
import { TICK, darkCardGain, lightCardGain } from '../fx/core';
import { spawnModel, subtractMaterial } from '../fx/model';
import { MODEL, TEX } from '../fx/recipes';
import {
  wingBone,
  wingLinkMatrix,
  type WingMeshPass,
  type WingSpec,
  type WingSprite,
  type WingThunder,
} from './wings';

const DARK = [0, 0, 0] as const;
/** A pass with no light of its own: white. */
const WHITE = [1, 1, 1] as const;

/** flare01 is 64 px; the thunder's halo is `CreateSprite(BITMAP_LIGHT, ..., 2.0f)`. */
const THUNDER_HALO_TILES = (64 * 2) / 100;

/** `rand() % 40 - 20` cm, in tiles. */
const thunderJitter = (): number => (Math.floor(Math.random() * 40) - 20) / 100;

/** Bone nodes of a loaded wing by MU bone index. */
function bonesByIndex(root: AbstractMesh): Map<number, TransformNode> {
  const out = new Map<number, TransformNode>();
  for (const node of root.getDescendants(false)) {
    const match = /^bone_(\d+)_/.exec(node.name);
    if (match && 'getAbsolutePosition' in node) {
      out.set(Number(match[1]), node as TransformNode);
    }
  }
  return out;
}

/** A pass bound to its mesh, with the light vector the mesh reads. */
type LivePass = {
  pass: WingMeshPass;
  /** The model's own mesh the pass is on. */
  mesh: AbstractMesh;
  light: Vector3;
  /** The mesh a glow pass draws, its additive material and the lit one it had. */
  target?: AbstractMesh;
  glow?: Material;
  solid?: Material | null;
};

/** `RenderMesh(n, RENDER_BRIGHT | RENDER_CHROME)` in white BodyLight. */
const WHITE_CHROME = {
  tint: new Vector3(1, 1, 1),
  star: false,
  chromeOnly: true,
};

/**
 * The `c->Wing` part. Beyond a plain `ModelObject` it owns two things the
 * original keeps on the wing type rather than on the character: the additive
 * membrane mesh (`o->BlendMesh`) and the per-bone sprite aura the 2nd/3rd
 * level wings trail (`RenderPartObjectEffect`, ZzzObject.cpp:9860-9925).
 */
/** `Constants.ALPHA_ONEONE`: the blend of an additive card (`BlendState.ALPHA_ONEOE`). */
const ADDITIVE = 6;
/** How much a dark card's sheet covers: its brightness times this (`#darkenCards`). */
const DARK_CARD_COVERAGE = 3;
export class WingObject extends ModelObject {
  spec: WingSpec | null = null;

  /**
   * `RenderLinkObject` draws every wing's shadow with `RenderBodyShadow()`, which skips no mesh, so the
   * blend card casts too (ZzzCharacter.cpp:8404-8447). A cape casts its cloth's (`controllers/cloth`),
   * so its model has no Classic shadow (`prepare`).
   */
  ShadowBlendMeshCasts = true;

  /** MekkaMU: the wearer's dye (`dyes.ts`), 0 for none, and what the meshes carry. */
  #dye = 0;
  #dyed = 0;
  #dyedOf: ModelObject['gltf'] = null;

  #wake: BonedParticleEmitter | null = null;
  #passes: LivePass[] = [];
  #passesOf: ModelObject['gltf'] = null;
  #wakeSpec: WingSpec | null = null;
  #elapsedMs = 0;

  #held: HeldSprites | null = null;
  /** The sprite each held point draws, by point. */
  #heldDefs: WingSprite[] = [];
  #heldOf: ModelObject['gltf'] = null;
  /** The held sprites were made for a light dye, without the dark smoke. */
  #heldLight = false;
  #thunderNodes: TransformNode[] = [];
  #thunderDue = 0;
  #lastSeconds = -1;

  readonly #heldLook = (i: number, out: HeldLook): void => {
    const def = this.#heldDefs[i];
    const t = this.#elapsedMs;
    const [r, g, b] = this.#wakeLight(def.light(t));
    out.scale = def.scale(t);
    out.r = r;
    out.g = g;
    out.b = b;
    out.rotation = def.rotation?.(t) ?? 0;
  };

  /**
   * Applies a wing spec *before* the model is loaded - `BlendMesh` is read by
   * `load()`, so it has to be in place first. Returns the bone the part should
   * link to and the matrix (capes only).
   */
  prepare(spec: WingSpec | null): void {
    this.spec = spec;
    this.BlendMesh = spec?.blendMesh ?? -1;
    this.ClassicShadow = !spec?.cape;
    this.setBoneLink(wingBone(spec), wingLinkMatrix(spec) ?? undefined);
    // Forces the first playAction(0) after the load to actually start the
    // flap clip; playAction is a no-op when the action is already current.
    this.CurrentAction = -1;

    // The aura is rebuilt against the new model in the first Update after load.
    this.#wake = null;
    this.#wakeSpec = null;
    this.#dropHeld();
  }

  /**
   * MekkaMU: a dark dye on wings whose art is an additive card (Wing of Eternal, Illusion): black added is nothing,
   * so the card is drawn black with its brightness as the coverage (`fx/model.ts`'s `subtractMaterial`), and the wing
   * goes dark where it shone (owner, 21 December 2026).
   * The glow passes are drawn solid (`#showSolid`); back to the card's own material without the dye.
   */
  #darkenCards(on: boolean): void {
    const passTargets = new Set(this.#passes.map(live => live.target));
    for (const mesh of this.gltf?.mesh.getChildMeshes(false) ?? []) {
      const meta = (mesh.metadata ??= {});
      if (!on) {
        if (meta.darkCardFrom) {
          mesh.material = meta.darkCardFrom;
          meta.darkCardFrom = undefined;
          meta.brightMesh = true;
        }
        continue;
      }
      if (meta.darkCardFrom || passTargets.has(mesh) || mesh.material?.alphaMode !== ADDITIVE) continue;
      meta.darkCardFrom = mesh.material;
      // Its own copy of the sheet, the coverage tripled: the card's soft glow is a full silhouette.
      const sheet = (meta.diffuseTexture as Texture | undefined)?.clone() ?? null;
      mesh.material = subtractMaterial(mesh.getScene(), sheet, this.#darkCards);
      if (sheet) sheet.level = DARK_CARD_COVERAGE;
      // Kept out of the glow mask, or the tone pass adds the sheet back (`fx/model.ts`).
      meta.brightMesh = false;
    }
    if (!on) {
      for (const material of this.#darkCards) material.dispose(false, true);
      this.#darkCards.length = 0;
    }
  }

  /** The black cards `#darkenCards` made, one per mesh: each holds its mesh's sheet. */
  readonly #darkCards: StandardMaterial[] = [];

  /** MekkaMU: paints the wings in a dye of the wardrobe (`dyes.ts`), 0 for their own colours. */
  setDye(dye: number): void {
    this.#dye = dye;
  }

  Update(gameTime: World['gameTime']): void {
    super.Update(gameTime);

    if (this.gltf && (this.#dyedOf !== this.gltf || this.#dyed !== this.#dye)) {
      this.#dyedOf = this.gltf;
      this.#dyed = this.#dye;
      const tint = DYE_COLOURS[this.#dye];
      for (const mesh of this.gltf.mesh.getChildMeshes(false)) (mesh.metadata ??= {}).tint = tint;
      this.#darkenCards(isDarkDye(tint));
      // The dark smoke of a light dye's wings goes (Wing of Storm, owner, 21 December 2026).
      if (this.#heldLight !== isLightDye(tint)) this.#heldOf = null;
    }

    const seconds = gameTime.TotalGameTime.TotalSeconds;
    const dt = this.#lastSeconds < 0 ? 0 : Math.max(0, seconds - this.#lastSeconds);
    this.#lastSeconds = seconds;
    this.#elapsedMs = seconds * 1000;

    // Hidden with the body in first person, or off screen: the sprites the
    // original re-issues every frame are simply not issued.
    if (!this.Ready || this.OutOfView || !this.#drawn()) {
      this.#held?.update(false, this.#heldLook);
      this.#thunderDue = 0;
      return;
    }

    if (this.#passesOf !== this.gltf) this.#applyPasses();
    this.#updatePasses(this.#elapsedMs);

    if (this.#heldOf !== this.gltf) this.#createHeld();
    this.#held?.update(true, this.#heldLook);
    this.#updateThunder(dt);

    if (this.spec?.wakes && this.#wakeSpec !== this.spec) {
      this.#wakeSpec = this.spec;
      this.#wake = this.#createWake(this.node.getScene());
    }

    this.#wake?.update();
  }

  dispose(): void {
    this.#dropHeld();
    super.dispose();
  }

  Unload(): void {
    this.#dropHeld();
    super.Unload();
  }

  /**
   * Any of the model's meshes is being drawn (the hero body hides them all in first person). All of
   * them, not the root's children: an unskinned GLB hangs its meshes under its `model_<name>` node.
   */
  #drawn(): boolean {
    if (!this.gltf || !this.node.isEnabled()) return false;
    for (const mesh of this._frustumMeshes) if (mesh.isVisible) return true;
    return false;
  }

  #dropHeld(): void {
    this.#held?.dispose();
    this.#held = null;
    this.#heldDefs = [];
    this.#heldOf = null;
    this.#thunderNodes = [];
    this.#thunderDue = 0;
  }

  /** The spec's per-frame sprites and thunder bones, against the loaded model. */
  #createHeld(): void {
    this.#dropHeld();
    this.#heldOf = this.gltf;
    const root = this.gltf?.mesh;
    const spec = this.spec;
    this.#heldLight = isLightDye(DYE_COLOURS[this.#dyed]);
    if (!root || !spec || (!spec.sprites && !spec.thunder)) return;

    const bones = bonesByIndex(root);
    const points: HeldPoint[] = [];
    for (const def of spec.sprites ?? []) {
      if (this.#heldLight && def.blend === 'subtract') continue;
      for (const bone of def.bones) {
        const node = bones.get(bone);
        if (!node) continue;
        points.push({ node, texture: def.texture, blend: def.blend });
        this.#heldDefs.push(def);
      }
    }
    if (points.length) this.#held = new HeldSprites(this.node.getScene(), points);

    for (const bone of spec.thunder?.bones ?? []) {
      const node = bones.get(bone);
      if (node) this.#thunderNodes.push(node);
    }
  }

  /**
   * `if (rand_fps_check(2))` a 25 Hz frame, then `rand_fps_check(20)` a bone:
   * a MODEL_FENRIR_THUNDER SubType 1 bolt (ZzzEffect.cpp:4314-4335) - scale
   * 0.3-0.5, jittered 20 cm, gone in four frames as its Alpha drops 0.3 a
   * frame - with its flare01 halo in `Light - 0.3` for the frame it is made.
   */
  #updateThunder(dt: number): void {
    const thunder: WingThunder | undefined = this.spec?.thunder;
    if (!thunder || !this.#thunderNodes.length) return;

    const aura = this.rootObject.BodyShine.aura;
    if (aura && aura.x + aura.y + aura.z > 0) return;

    this.#thunderDue = Math.min(4, this.#thunderDue + dt / TICK);

    const scene = this.node.getScene();
    const [r, g, b] = thunder.light;
    const halo = [Math.max(0, r - 0.3), Math.max(0, g - 0.3), Math.max(0, b - 0.3)] as const;

    while (this.#thunderDue >= 1) {
      this.#thunderDue -= 1;
      if (Math.random() >= 0.5) continue;

      for (const node of this.#thunderNodes) {
        if (Math.random() >= 0.05) continue;

        const p = node.getAbsolutePosition();
        const at = new Vector3(p.x + thunderJitter(), p.y + thunderJitter(), p.z + thunderJitter());

        spawnModel(scene, at, {
          model: MODEL.lightningType,
          seconds: 4 * TICK,
          scale: 0.3 + Math.floor(Math.random() * 100) * 0.002,
          colour: thunder.light,
          yaw: Math.random() * Math.PI * 2,
          fadeTail: 0.75,
        }).pitchTo(Math.random() * Math.PI * 2);

        effects.spawn('cards', scene, at, {
          texture: TEX.flare,
          colour: halo,
          size: THUNDER_HALO_TILES,
          ticks: 1,
        });
      }
    }
  }

  /**
   * The wing's own `RenderPartObjectBody` branch, bound once per loaded
   * model. Clones are appended after the model's meshes, so indices stand.
   */
  #applyPasses(): void {
    this.#passesOf = this.gltf;
    this.#passes = [];
    if (this.gltf && this.spec?.hiddenMeshes) {
      const meshes = this.gltf.mesh.getChildMeshes(false);
      for (const index of this.spec.hiddenMeshes) meshes[index]?.setEnabled(false);
    }
    const passes = this.spec?.passes;
    if (!passes || !this.gltf) return;

    const meshes = this.gltf.mesh.getChildMeshes(false);
    for (const pass of passes) {
      const mesh = meshes[pass.mesh];
      if (!mesh) {
        console.warn(
          `Wing pass mesh ${pass.mesh} is out of range for type ${this.Type}`
        );
        continue;
      }
      mesh.metadata ??= {};

      if (pass.kind === 'chrome') {
        mesh.metadata.bodyShine = WHITE_CHROME;
        continue;
      }

      const light = new Vector3(1, 1, 1);
      const live: LivePass = { pass, mesh, light };
      this.#passes.push(live);

      if (pass.kind === 'tint') {
        mesh.metadata.bodyLight = light;
        continue;
      }

      const target = pass.kind === 'bright' ? mesh : this.#overlayOf(mesh);
      if (!target) continue;
      live.target = target;
      live.solid = pass.kind === 'bright' ? mesh.material : null;
      target.material = getMaterial(
        target.getScene(),
        false,
        2,
        BlendState.ALPHA_ONEOE,
        true
      );
      // The scroll variant is the additive card that takes the pass's own
      // light; the plain one draws the texel at full strength.
      const scroll = getScrollVariant(target.getScene(), target);
      if (scroll) target.material = scroll;
      target.metadata.uvScroll = pass.u ? this.UvScroll : { u: 0, v: 0 };
      // A `Data/` bitmap on the GLB's UVs: top-down like the model's own textures.
      if (pass.texture) {
        target.metadata.diffuseTexture = getDataTexture(target.getScene(), pass.texture);
      }
      target.metadata.brightMesh = true;
      target.metadata.blendMeshLight = 1;
      target.metadata.bodyLight = light;
      target.metadata.csmCaster = false;
      live.glow = target.material ?? undefined;
    }
    this.#auraShown = false;
    this.#solidShown = false;
  }

  #auraShown = false;
  #solidShown = false;

  /**
   * Under the wearer's aura (Ultra's outlaw) the glow passes go dark: a
   * bright mesh is drawn solid again, in the wearer's near-black light, so
   * the aura shader can put red veins on it; an overlay copy is hidden.
   */
  #showAura(on: boolean): void {
    if (this.#auraShown === on) return;
    this.#auraShown = on;
    // A wing's surface stays dark under the aura; its edge glow is the
    // outlaw highlight around the silhouette.
    for (const mesh of this.gltf?.mesh.getChildMeshes(false) ?? []) {
      mesh.metadata ??= {};
      mesh.metadata.auraWing = on;
    }
    // The frame a `tint` pass lights: drawn as glowing red bone.
    for (const { pass } of this.#passes) {
      if (pass.kind !== 'tint') continue;
      const bone = this.gltf?.mesh.getChildMeshes(false)[pass.mesh];
      if (bone?.metadata) bone.metadata.auraBone = on;
    }
  }

  /**
   * The glow passes drawn solid, in the wearer's light: under the aura, and in a dark dye (MekkaMU, owner,
   * 21 December 2026), which an additive card can't show; an overlay copy is hidden.
   */
  #showSolid(on: boolean): void {
    if (this.#solidShown === on) return;
    this.#solidShown = on;
    for (const live of this.#passes) {
      const { target } = live;
      if (!target || !live.glow) continue;
      if (live.solid === null) {
        target.isVisible = !on;
        continue;
      }
      target.material = on && live.solid ? live.solid : live.glow;
      target.metadata.brightMesh = !(on && live.solid);
      target.metadata.bodyLight = on ? this.rootObject.Light : live.light;
    }
  }

  #overlayOf(mesh: AbstractMesh): AbstractMesh | null {
    const overlay = mesh.clone(`${mesh.name}_wingOverlay`, mesh.parent, true);
    if (!overlay) return null;
    overlay.metadata = { ...mesh.metadata, depthOccluder: false };
    overlay.isPickable = false;
    overlay.receiveShadows = false;
    return overlay;
  }

  /**
   * The absolute BodyLight of each pass: the wing branch sets `b->BodyLight`
   * outright with `LightEnable` off, so the ground light never reaches it.
   */
  #updatePasses(timeMs: number): void {
    // The wearer's aura (Ultra's outlaw) takes the glow passes over.
    const aura = this.rootObject.BodyShine.aura;
    const auraOn = !!aura && aura.x + aura.y + aura.z > 0;
    this.#showAura(auraOn);
    this.#showSolid(auraOn || isDarkDye(DYE_COLOURS[this.#dyed]));

    // The passes are effect art authored for the original's display frame:
    // on the graded tiers the glow takes the map's level and the dark
    // membrane its coverage, the rule every skill effect follows (1 on Classic).
    const scene = this.node.getScene();
    const cardGain = auraOn ? 1 : lightCardGain(scene);
    const coverage = auraOn ? 1 : darkCardGain(scene);

    for (const { pass, mesh, light, target } of this.#passes) {
      const [r, g, b] = pass.light?.(timeMs) ?? WHITE;
      light.set(r, g, b);
      if (pass.u) this.UvScroll.u = pass.u(timeMs);
      if (target?.metadata) target.metadata.cardGain = cardGain;
      if (pass.dark && mesh.metadata) mesh.metadata.coverage = coverage;
    }
  }

  /** Under the wearer's aura (outlawLook.ts) these sprites go dark. */
  #wakeLight(
    light: readonly [number, number, number]
  ): readonly [number, number, number] {
    const aura = this.rootObject.BodyShine.aura;
    return aura && aura.x + aura.y + aura.z > 0 ? DARK : light;
  }

  #createWake(scene: Scene): BonedParticleEmitter | null {
    const wakes = this.spec?.wakes;
    const root = this.gltf?.mesh;
    if (!wakes || !root) return null;

    const nodeByBone = bonesByIndex(root);
    const points: BonedEmission[] = [];

    for (const wake of wakes) {
      for (const bone of wake.bones) {
        const node = nodeByBone.get(bone);
        if (!node) continue;

        points.push({
          node,
          kinds: [wake.kind],
          count: 1,
          scale: () => wake.scale(this.#elapsedMs),
          light: () => this.#wakeLight(wake.light(this.#elapsedMs)),
          every: wake.every,
        });
      }
    }

    return points.length ? new BonedParticleEmitter(scene, points) : null;
  }
}
