import { createHash } from 'crypto';
import { describe, expect, it } from 'vitest';
import { EN_TEXT, i18n, t, type TextKey } from './index';

/**
 * Pins what `t(key)` returns for every key in every language, switching the
 * language through the engine, plus each language's selector metadata. Moving
 * text between files must leave every hash as it is.
 */

const KEYS = (Object.keys(EN_TEXT) as TextKey[]).sort();

function languageHash(code: string): string {
  i18n.setLanguage(code);
  expect(i18n.language).toBe(code);

  const layer = i18n.current;
  const pack = layer.dataPack;
  const hash = createHash('sha256');
  hash.update(
    JSON.stringify([
      layer.name, layer.code, layer.aliases ?? [], layer.label, layer.region, layer.font ?? '',
      pack ? [pack.folder, pack.suffix, pack.encoding ?? '', !!pack.repairs, !!pack.itemNames, !!pack.dialogPages] : null,
    ])
  );
  for (const key of KEYS) hash.update(`${key}\t${t(key)}\t${i18n.translated(key)}\n`);
  return hash.digest('hex').slice(0, 16);
}

describe('text golden', () => {
  it('every key reads the same line in every language', () => {
    const was = i18n.language;
    const hashes = Object.fromEntries(i18n.languages.map(l => [l.code, languageHash(l.code)]));
    i18n.setLanguage(was);

    expect(KEYS.length).toBe(3721);
    expect(hashes).toEqual({
      en: '22c091936872e98a',
      bg: '47373dbe06520916',
      zh: '953491071c40a7f4',
      fr: '17fe17ada21138f1',
      de: '2dcfa2d4ff0b7442',
      it: 'f26eb0f74a0f1d83',
      ja: 'a8da7056b8c814a0',
      ko: '2b734e8288a8b270',
      pl: '2bcaffb98164ddfc',
      pt: 'a1b25167245c66c2',
      ro: 'e0b1e2b54e30bfe4',
      ru: 'd22c9ed0a9418715',
      es: 'a52452fd9eba418e',
      th: '11ac9ff1ed95131f',
      vi: '16cc86aa7e3d8487',
      ar: 'cfc92c15acfea715',
      bn: 'e26c4ec28f30b50a',
      ca: 'f3dfae53c5f13a41',
      cs: 'a662cb209d7bb0fc',
      el: '5780cb2e1638f5e4',
      eu: '92d4ade10344776c',
      fa: 'bea5c73e59528252',
      fil: '067cae3b56e59733',
      hi: 'edc275a5107597b6',
      hu: '5ba896ae23ef937c',
      id: 'a6ffb3a8bcf0960c',
      'sr-Latn': '75123c0ee368d86b',
      tr: 'd49314fc06efcd3d',
      uk: 'd71551f4adc55d9d',
      ur: '69d2b196e47520f6',
      'zh-Hant': 'a3418ce80eb7f55a',
    });
  });
});
