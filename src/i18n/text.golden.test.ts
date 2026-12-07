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

    expect(KEYS.length).toBe(2951);
    expect(hashes).toEqual({
      en: '8ce6149bc8379402',
      bg: 'e1a028b728e036c0',
      zh: '425b1b3e91f69986',
      fr: 'd06ba83ed674646d',
      de: '1dc6da5a54f96168',
      it: 'e4bd9a71be74d7f8',
      ja: '2b12189f0cbeaf8a',
      ko: '310016c3a0eb9c0b',
      pl: '6910cd071b826dd1',
      pt: 'c15dc41684580ea0',
      ro: 'e47e878cf9296931',
      ru: 'e2456336bfbedebb',
      es: '13e03b31bb03e5d7',
      th: 'e2ab9410c972e8bb',
      vi: '84355666225f2775',
      ar: '0aa7e5d985bf64b3',
      bn: '7c43da65a7578c07',
      ca: '9c3fe9ae9f5cbe18',
      cs: '04b574688950da49',
      el: 'bb3a41cb536cb2fa',
      eu: '4b10432802cb21a4',
      fa: '2f1333b4d0ed6461',
      fil: 'bbd2af29b824d1c7',
      hi: '89263818bd5ece6d',
      hu: '4f08769b1aaf3aad',
      id: '82b8304d7316c9c6',
      'sr-Latn': '0b0f459c279a40ca',
      tr: 'bdbb0fdd32f588d0',
      uk: 'fcb9e143f75ce578',
      ur: 'c95559c7f8a6afe4',
      'zh-Hant': 'c23195d2d843b663',
    });
  });
});
