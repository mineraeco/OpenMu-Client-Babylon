export function classPortraitUrl(model: number): string {
  return new URL(`./portraits/${model}.webp`, import.meta.url).href;
}
