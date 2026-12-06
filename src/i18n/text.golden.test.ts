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

    expect(KEYS.length).toBe(2795);
    expect(hashes).toEqual({
      en: '164cbc14204f3866',
      bg: '1c366501d278fd13',
      zh: 'aa6a816fe24ea5cd',
      fr: '4c09467be3cad81b',
      de: '6a683f99022c246d',
      it: 'a19e2ab653e5e678',
      ja: '406824181f89e810',
      ko: '53f6584632c74bd6',
      pl: '98d211ed1d1086ba',
      pt: 'cba15390a53deb07',
      ro: 'e223f354101f950f',
      ru: 'e6e08c6bfc38a5ff',
      es: 'dde7104962b07426',
      th: 'd32cc66fbaeaaac8',
      vi: '5ba8b78f836958c2',
      ar: '2b1f00b9bde14fa7',
      bn: 'c96a61ab6f4bfaf1',
      ca: '394bec1adb6ff0cd',
      cs: 'ddf387f1ab5cf2f8',
      el: '4fd187bacf93c89c',
      eu: '42ba6f592b0ab369',
      fa: 'feeebe57a74212e6',
      fil: 'f2816cb7c73e4e3f',
      hi: 'a774926c32f6f052',
      hu: '5a2b614ea137df96',
      id: '3e2cb9794ea274af',
      'sr-Latn': '007069c8840ac137',
      tr: '0ce4f73bbc21821e',
      uk: 'debdbd9c1762b903',
      ur: 'b16802acbd2e9417',
      'zh-Hant': '7c1d188e2ccc5da8',
    });
  });
});
