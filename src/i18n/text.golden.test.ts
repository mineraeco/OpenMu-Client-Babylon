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

    expect(KEYS.length).toBe(3088);
    expect(hashes).toEqual({
      en: '3db97d04c768c391',
      bg: '03c22bff257c6328',
      zh: 'fe7151b34fc227ef',
      fr: '7de63a7d888c81c0',
      de: 'd8762865862ed66a',
      it: '036cf3597fbbd83f',
      ja: 'e54687b19803c572',
      ko: '1e867e02891a8dd5',
      pl: '464268cad739a69a',
      pt: '7147ef7c60d01a24',
      ro: '8c2a9ddab10db235',
      ru: 'fb2c29297e94bf8c',
      es: '921f96c92851fe95',
      th: 'd0492c3c61a039be',
      vi: '83b735f4f4588be2',
      ar: 'b84f4f55ed5fc718',
      bn: '1d4b4965caabda78',
      ca: '70e4f781ec851bac',
      cs: 'a128ef600a0e1eeb',
      el: '9de3a0f611221d11',
      eu: '81f8df9f650b0eab',
      fa: '166ab1ed6febceb1',
      fil: '63ac4a3ecf164071',
      hi: '510e4303d7eaed48',
      hu: '463cba5b3e9e095e',
      id: '9a06c2519be02754',
      'sr-Latn': '8fc751c87a85cca6',
      tr: '454a4c7e8792101a',
      uk: 'd5e2e6236b157542',
      ur: 'a2d49fdd053c3a05',
      'zh-Hant': '16030ee3f626382e',
    });
  });
});
