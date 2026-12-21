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

    expect(KEYS.length).toBe(3689);
    expect(hashes).toEqual({
      en: '37cabff06760f70e',
      bg: '777c205bbe9fc950',
      zh: '980eccf00eea9f88',
      fr: '4edc7f8425e28427',
      de: '277287b5de7c50ee',
      it: '8821529f356e6965',
      ja: 'a7f43d72dfe9d35d',
      ko: 'e8f8380a99df9bdf',
      pl: '5fe7bde7839598fb',
      pt: '43116703356df42d',
      ro: '5c0cba742a9a8866',
      ru: '54efa7e839d34059',
      es: 'ddd32866e31b29bf',
      th: '3d041f2953dcf7cf',
      vi: '5939d4136201f43f',
      ar: 'b1fb95e25fda7c62',
      bn: 'd807b238723a9f34',
      ca: '62bad9ad423e4098',
      cs: '35215bcd40006393',
      el: '0bacade472c606d6',
      eu: '2376128c90f8dea2',
      fa: '0ccd130638eebe6e',
      fil: '65a154e7e82eab75',
      hi: '9bb810fa8f88dd5f',
      hu: '0849315c6e5adfac',
      id: '5357f8f04231a463',
      'sr-Latn': 'e4eb01a70c63eee8',
      tr: '43e3006516d2d643',
      uk: 'b0340aacc519af75',
      ur: '63ecaab3489b9bef',
      'zh-Hant': '951911a8e32dabd8',
    });
  });
});
