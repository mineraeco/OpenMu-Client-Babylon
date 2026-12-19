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

    expect(KEYS.length).toBe(3566);
    expect(hashes).toEqual({
      en: '8d9e583490b748eb',
      bg: '129ef3513c7d788a',
      zh: 'c7d6af8fc878a9f3',
      fr: 'ac7492f80147238b',
      de: '541b02a4b8161154',
      it: 'ba547a0bc56d6b56',
      ja: 'dc6c60f80af4189f',
      ko: 'b5590e3b8209dbd7',
      pl: 'a548895fd379406c',
      pt: '503a07aa37b59bb2',
      ro: '5a0c5d8e9da11187',
      ru: 'abbf623bf6b5e157',
      es: 'f63add6e523d4f66',
      th: '470cae7787dd5ffb',
      vi: '8239cbf2fac11503',
      ar: '178cdf5e3684c3c5',
      bn: 'c0f0ea0a1b017c29',
      ca: '32915f0030430326',
      cs: '08b66cc9a60e7e8a',
      el: '5ca439e4c0433b42',
      eu: 'c81273223303439c',
      fa: 'fbee4afabdeeea26',
      fil: 'b9280324d1aa7ec5',
      hi: '7cddb808c1117a39',
      hu: '9543dafc1b19c00e',
      id: 'f0ae01154189fc02',
      'sr-Latn': '6fa60d5a78590531',
      tr: '3f08232fc7ebb889',
      uk: '7a48fd0c22474cf5',
      ur: 'f94eea8fd83eb94f',
      'zh-Hant': 'ef78efdbc747ac59',
    });
  });
});
