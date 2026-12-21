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

    expect(KEYS.length).toBe(3700);
    expect(hashes).toEqual({
      en: '958b34efe3fed72d',
      bg: 'cdf6f07160ac1f54',
      zh: 'e7f1cd950f43fd1f',
      fr: '5f0b83803f049427',
      de: '070a5a737618123b',
      it: '19e5606f436d851d',
      ja: '29609ad389f9a3a8',
      ko: 'c22bca14db8dbdbd',
      pl: '50d3d341e9dd31e8',
      pt: 'fa601a3ee78a652f',
      ro: '21e964d559756c06',
      ru: '46e9700706cbff31',
      es: '46c3bfe0df4e5279',
      th: 'a6816fc4440b00cc',
      vi: 'c6b6b78664254196',
      ar: '01dda36900054b0b',
      bn: '898fa74d1c514043',
      ca: 'bf18bd5eb9065ad8',
      cs: 'fbc1532ab651fb95',
      el: '869014fd11f0db78',
      eu: 'd708627267e27980',
      fa: 'e033655c7006c112',
      fil: '27df5f6a3d885365',
      hi: 'e04ba8cbd8353a30',
      hu: '55fcd699725e4f3e',
      id: '7e23f66e2245c827',
      'sr-Latn': '349fa82b0d805bf1',
      tr: '4b01bafc9c401a6b',
      uk: '033cef3acbb8b2e1',
      ur: '7305a17a86a06c26',
      'zh-Hant': '372dc9323c695cf5',
    });
  });
});
