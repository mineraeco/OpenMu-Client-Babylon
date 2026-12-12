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

    expect(KEYS.length).toBe(3190);
    expect(hashes).toEqual({
      en: '8f0d49412529b4e1',
      bg: '845936054751bc57',
      zh: '7cde7fe2173cda25',
      fr: '2441482d4a25d177',
      de: '0a1edad24ec1b556',
      it: 'a1670fe2d5ecaf79',
      ja: '3247faf8a354d559',
      ko: '3f64131f40011672',
      pl: '87da29bf3faffeac',
      pt: 'd4866e8207a31954',
      ro: 'f0c6d3a4128ada50',
      ru: '09d70fc9c9044d39',
      es: '0e0980dd6f6a8ba4',
      th: '39cff2bb8816df57',
      vi: '145b3755647c0d25',
      ar: 'f1b161920eeb7376',
      bn: '1d901e666ef4482d',
      ca: '7e8d783bc945a363',
      cs: 'df50f8201a1a2f59',
      el: '26efab3a11f17a1c',
      eu: '602a02bacfa6d890',
      fa: 'ea4da730f86fd748',
      fil: '16671bf280a09f72',
      hi: 'abbff8f02a136c5d',
      hu: 'aef257be3e5817b0',
      id: '8cf6c28aa71fcff3',
      'sr-Latn': '8c88b83c4d46f9a5',
      tr: '6947cd1170530e2b',
      uk: '27710fc47c09b022',
      ur: '65ac79bc942d783d',
      'zh-Hant': '123a9aec8b2bfdeb',
    });
  });
});
