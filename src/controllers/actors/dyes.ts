/**
 * MekkaMU: the dyes of wings, capes and armour (owner, 21 December 2026), bought in the WCoin shop for the account and picked
 * in the wardrobe for each character (`openmu/plugins/GameLogic/Hunting/Dyes`). A dye paints the texel's light and
 * shade in its colour (`item_fx/itemMaterial.ts`, `cloth/clothMesh.ts`). Black is a dark grey: an additive wing would
 * vanish in true black, and it still looks plain on some of them (owner took it, 21 December 2026).
 */
export type DyeColour = { readonly x: number; readonly y: number; readonly z: number; readonly w?: number;
  /** On armour: the skin the art shows keeps its colour, and a dark dye darkens the level shine too (`item_fx/itemMaterial.ts`). */
  readonly armor?: boolean };

/** By number, as the server knows them: 1 red, 2 blue, 3 gold, 4 purple, 5 green, 6 pink, 7 white, 8 black. */
export const DYE_COLOURS: Readonly<Record<number, DyeColour>> = {
  1: { x: 1, y: 0.15, z: 0.15 },
  2: { x: 0.15, y: 0.45, z: 1 },
  3: { x: 1, y: 0.75, z: 0.15 },
  4: { x: 0.7, y: 0.2, z: 1 },
  5: { x: 0.15, y: 1, z: 0.3 },
  6: { x: 1, y: 0.2, z: 0.5 },
  7: { x: 1, y: 1, z: 1, w: 1.9 },
  8: { x: 1, y: 1, z: 1, w: 0.12 },
};

/**
 * GLSL after `dyeLuma`: a light dye (every channel of `muDye` above 1: white) lifts the shade too, so a dark wing turns
 * white and not grey (owner, 21 December 2026); black stays black, so an additive wing keeps its clear ground.
 */
export const DYE_LIFT_GLSL = `float dyeLift = clamp(min(min(muDye.r, muDye.g), muDye.b) - 1.0, 0.0, 1.0);
    dyeLuma = mix(dyeLuma, sqrt(dyeLuma), dyeLift);`;

/** A dye brighter than the art (white): `DYE_LIFT_GLSL` lifts its shade, and the wings drop their dark smoke. */
export function isLightDye(dye: DyeColour | undefined): boolean {
  return !!dye && (dye.w ?? 1) > 1;
}

/** A dye darker than the art (black): additive wing art can't darken, so the wings draw it solid. */
export function isDarkDye(dye: DyeColour | undefined): boolean {
  return !!dye && (dye.w ?? 1) < 1;
}

/** The dyes as armour wears them (`DyeColour.armor`), by number. */
export const ARMOR_DYE_COLOURS: Readonly<Record<number, DyeColour>> = Object.fromEntries(
  Object.entries(DYE_COLOURS).map(([dye, colour]) => [dye, { ...colour, armor: true }])
);

/** The dyes in the order the wardrobe shows them. */
// Purple (4) looked like pink and isn't sold (owner, 21 December 2026).
export const DYE_NUMBERS: readonly number[] = [1, 2, 3, 5, 6, 7, 8];

/** The dye as the colour of a texel of brightness 1: its own `w`, or scaled up to keep the texel's brightness. */
export function dyeColour(dye: DyeColour): [number, number, number] {
  const gain = dye.w ?? 1.25 / Math.max(0.05, 0.299 * dye.x + 0.587 * dye.y + 0.114 * dye.z);
  return [dye.x * gain, dye.y * gain, dye.z * gain];
}

/** A swatch of the dye for the interface, as CSS. */
export function dyeSwatch(dye: number): string {
  const colour = DYE_COLOURS[dye];
  if (!colour) return 'transparent';
  const [r, g, b] = dyeColour(colour).map(v => Math.round(Math.min(1, v * 0.75) * 255));
  return `rgb(${r}, ${g}, ${b})`;
}

/** The dyes the characters in view wear, by name, as the server tells them (`modules/hero/dyes.ts` writes it). */
const worn = new Map<string, { wing: number; cape: number; armor: number; weapon: number }>();
const NONE = { wing: 0, cape: 0, armor: 0, weapon: 0 } as const;

/** The dyes the named character wears; none for a name the server didn't tell. */
export function dyesOf(name: string | undefined): { readonly wing: number; readonly cape: number; readonly armor: number; readonly weapon: number } {
  return (name && worn.get(name.trimEnd())) || NONE;
}

/**
 * Remembers what the named character wears (all 0 forgets it). The armour's colour is its own (owner, 21 December 2026),
 * and so is the weapons' (owner, 22 December 2026).
 */
export function setDyesOf(name: string, wing: number, cape: number, armor = 0, weapon = 0): void {
  if (wing || cape || armor || weapon) worn.set(name.trimEnd(), { wing, cape, armor, weapon });
  else worn.delete(name.trimEnd());
}

/** Forgets every character's dyes (a new connection). */
export function clearDyes(): void {
  worn.clear();
}
