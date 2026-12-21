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

    expect(KEYS.length).toBe(3696);
    expect(hashes).toEqual({
      en: '717811bee225bb8f',
      bg: '12f3989eac8d5efb',
      zh: '010f7cfb97466aa3',
      fr: 'e6cbe6a45e048cb4',
      de: 'bd897c3c8b50b28e',
      it: '9bf2f9bfc628994e',
      ja: 'e2a53e3ed5abd00f',
      ko: '237f5f25bab37b25',
      pl: '59d1e1b0c07bdd57',
      pt: 'b13ea30164ecea8e',
      ro: '49445de0f44c162d',
      ru: '803c3040eee08114',
      es: 'aaff1635bbc4e7f9',
      th: '2c06bf77da8a1f60',
      vi: 'a616d8a6a1ce6912',
      ar: 'd5784c1f7abba58d',
      bn: '9be66521a2712f67',
      ca: '57eeeafcba6c9ec3',
      cs: '2f525e5d9448b43e',
      el: '1636a182b7137585',
      eu: '53ee6469905eb0dc',
      fa: 'c85624ea45017551',
      fil: '41e05f60154fe9ce',
      hi: 'b3ee68fb194ed480',
      hu: '5e84187e9888af1c',
      id: '50e7bf13d40b0349',
      'sr-Latn': '7679df7f5db50302',
      tr: '320b2452ba4f5e44',
      uk: '6705aa1cb81666b8',
      ur: '8638067dbbf494f9',
      'zh-Hant': '4e6b3162fbaf42c2',
    });
  });
});
