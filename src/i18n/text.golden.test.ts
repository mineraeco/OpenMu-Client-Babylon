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

    expect(KEYS.length).toBe(3634);
    expect(hashes).toEqual({
      en: 'be738892ce525578',
      bg: 'c7ff32bb021859c9',
      zh: '5972caf196a2b592',
      fr: '008254d984f73d89',
      de: '7c19ccca9b68fb1e',
      it: '4b438bc295f6cf87',
      ja: '00a01ecfdf02aae2',
      ko: '850a3c953ccfe7e5',
      pl: 'b61941f20dc27953',
      pt: 'ade99211b428adb2',
      ro: 'ceed746ff8dea6b2',
      ru: '93a7d45dcaf72a91',
      es: '13337e4c077711ab',
      th: '111b5ba4d9a32adc',
      vi: '71a46c7d5774a970',
      ar: '9a5376ef06f4e8e2',
      bn: '26ea25e1e3c4980e',
      ca: 'a6c49a57e96a2213',
      cs: 'bc74dcc542591a98',
      el: 'b13cc71e2eb21bde',
      eu: '66fdd7fb37d27f17',
      fa: 'c13d9e0d86bd1e7d',
      fil: 'f46d6ece52d42962',
      hi: '897373f09eeef417',
      hu: 'ec22c09bbce61e6f',
      id: '65ef47cffa75a96f',
      'sr-Latn': '65c67b787d2c87da',
      tr: '8ec3f1c4da98dd01',
      uk: 'd15968341a14f135',
      ur: 'bb888dabc3b6339e',
      'zh-Hant': '3cd1d029128d7ef9',
    });
  });
});
