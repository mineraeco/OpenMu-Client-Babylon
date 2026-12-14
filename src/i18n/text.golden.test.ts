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

    expect(KEYS.length).toBe(3529);
    expect(hashes).toEqual({
      en: 'cbd96c72a4e1dbcc',
      bg: 'ffbcb5d1db8412c8',
      zh: '1236e990a3fd21c7',
      fr: '0ed86516bf1df3fa',
      de: '37822ec3c9719d40',
      it: 'de0c09bdfed6c743',
      ja: '5218fcde017d9125',
      ko: 'b6495002e6c44fab',
      pl: '08962ba5fa185c7f',
      pt: 'd3addf45325a1c16',
      ro: '99503643ea8808ff',
      ru: '89e3fcced559879e',
      es: '0a87de9c0b4bb5cb',
      th: 'ab066ce4f0de657d',
      vi: '6e5bd3f9cb9e476c',
      ar: 'f72aea9ecf891b06',
      bn: '4fd01930ad9187ea',
      ca: '0e0cff2c09bade1f',
      cs: '5dcce9202466e7c7',
      el: '35bf8b01bb19c87f',
      eu: 'b47a9b0e44296d01',
      fa: 'f9de5decf01078a1',
      fil: '7c1bb5f1bfdbf2f3',
      hi: '0215e804f972e544',
      hu: '25ebb67a0ca22a84',
      id: '26c8ae28e569e9f5',
      'sr-Latn': 'a1ef43a00c703018',
      tr: '73ee674234d46d00',
      uk: 'f0d9fb5290749dc6',
      ur: '5d4263f99b7399e7',
      'zh-Hant': '725350b0ff75a68a',
    });
  });
});
