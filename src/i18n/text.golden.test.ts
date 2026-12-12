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

    expect(KEYS.length).toBe(3188);
    expect(hashes).toEqual({
      en: 'fbe60b6fd7a277ea',
      bg: '614657bc4f0539cf',
      zh: '790352434231689b',
      fr: '7c3f773b40170421',
      de: '110110e3de117e6c',
      it: '009146e13977c7af',
      ja: 'eae74e3c52f41e45',
      ko: 'e17c060d406927b4',
      pl: '23cc6369aa2b16c2',
      pt: '544ab2ce5ccfdcee',
      ro: '1c394ae7ba5b3325',
      ru: '4b56c482ecef94ba',
      es: '2e4d8c343ac1d292',
      th: 'f11a78870d110208',
      vi: '0e789c653492613b',
      ar: '914497363a0ec763',
      bn: '56613f6a180c53bc',
      ca: 'cb3184fdf49f0509',
      cs: '0d045fdfccd3b7d7',
      el: 'f3efdf35440230d7',
      eu: '72aabd3602d86d52',
      fa: 'f7513ff46171e92e',
      fil: '58c1d606dffa7fb4',
      hi: 'a0ebd5b71d301b0d',
      hu: 'a3f96882688b4268',
      id: '0a4af8799b4bedae',
      'sr-Latn': 'ed3fbdae298b9936',
      tr: '6d35dea6b2aa1be7',
      uk: 'fb7cfc337f9e0093',
      ur: '317e82a0318d30a9',
      'zh-Hant': '900aca9793e755a1',
    });
  });
});
