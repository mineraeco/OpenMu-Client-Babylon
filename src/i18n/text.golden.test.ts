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

    expect(KEYS.length).toBe(3149);
    expect(hashes).toEqual({
      en: '0631446aa764d0c2',
      bg: '72f1e0204f1d203a',
      zh: '0b8b3cf209255b33',
      fr: '3268974d128aedaa',
      de: '2efcbe94e6d3beab',
      it: 'fa339c0a1ea51a09',
      ja: 'c3c69bd019e3581c',
      ko: '66d503115451f4bd',
      pl: 'db6b29677127df0c',
      pt: 'c763640d42008588',
      ro: '6c77098558c3be5b',
      ru: '871557d52d65e012',
      es: '5dc4f8b72b8762fb',
      th: 'fe6bd5008666f9a4',
      vi: 'd248f0889d4c901a',
      ar: 'e5c27e30667fa8ad',
      bn: '95326183a47923af',
      ca: '06f487e70b18b05d',
      cs: 'e8fae7fb4db373b7',
      el: '87b4ddaa3c235d69',
      eu: '14d6723c35f5052b',
      fa: '75eaa65657c190fd',
      fil: '4bd5dc1c4109e889',
      hi: '3730f2fc8ef0dd4a',
      hu: '12e5ebd0eb9b078f',
      id: '141ac2f3d8094a0e',
      'sr-Latn': '1c534666d9a00b48',
      tr: 'b020c5341ec3beb3',
      uk: '94cc111c03bf6738',
      ur: 'ee744720673a88fa',
      'zh-Hant': '5b5843541a6c2c90',
    });
  });
});
