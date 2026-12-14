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

    expect(KEYS.length).toBe(3528);
    expect(hashes).toEqual({
      en: '5ee4aeb055826c26',
      bg: '19f91616c1c91f8a',
      zh: 'a0961e5c23ffa1c3',
      fr: 'ed43769ff3029b98',
      de: '80e39c3d35114d45',
      it: '716f7116de44f8d1',
      ja: '7a5f030139bde4d3',
      ko: 'b1168b3024f057df',
      pl: '2a450ec08008e4ca',
      pt: '9b11a1687443f19c',
      ro: 'bbc243a82e28d8e3',
      ru: 'b4a40f9f46fdc628',
      es: '222b2e043de58df5',
      th: 'c7656c0133861ffe',
      vi: '4e92a89917a5ce91',
      ar: '47aa0ac28b326f46',
      bn: 'c45239768a0c245e',
      ca: '2e16752e913a0e46',
      cs: '3cbec3aa83742325',
      el: '0f470b2b77b1981e',
      eu: '1b3666afbba5e757',
      fa: '387cb20ceb1edffc',
      fil: '1f432cd1f5940110',
      hi: '9ab94e441c650dd2',
      hu: '7e9f6a2f6258ac3a',
      id: '5228a169db5d2163',
      'sr-Latn': 'a6ebff90d8d512c6',
      tr: '07c4d2b74a05998d',
      uk: 'cde3110ab5e49d14',
      ur: '4a2e656183fb3ff7',
      'zh-Hant': 'da9c7094cbd3a381',
    });
  });
});
