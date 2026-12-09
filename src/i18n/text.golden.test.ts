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

    expect(KEYS.length).toBe(3167);
    expect(hashes).toEqual({
      en: '4cbaf95113ea0f23',
      bg: '30ffa2675956b986',
      zh: 'a83b3b8f375dbfd0',
      fr: '48b57556304cfaf1',
      de: 'b737ecdebdc8ae18',
      it: '9adb65acc30c1b94',
      ja: '7d6f81f5731635c9',
      ko: 'df6c3d9a764701fa',
      pl: '3dce83be88962cd1',
      pt: '52756ff3607b0036',
      ro: '0f8ff13a7adc39a4',
      ru: 'a9b8eadff95bd2f7',
      es: '5d26c5cb4d0cc2e7',
      th: '02d6376067a93912',
      vi: '8a669b6144907d9c',
      ar: '199757d40733ae3c',
      bn: '4965fed2a4afcaea',
      ca: 'f008f48a83cbf241',
      cs: '52dde439135dad80',
      el: 'cccde38f3644555c',
      eu: 'bb5be2ae22c477c0',
      fa: '457376e49b067acb',
      fil: '089e2c30acb3ca37',
      hi: '2b19779db30725db',
      hu: 'db522b7f3d9ea17a',
      id: '8f642b30ae56b7bb',
      'sr-Latn': '6962958c30d23082',
      tr: 'f0c0e4f2e3c4257d',
      uk: '44027aa004dce500',
      ur: '004c397482390b85',
      'zh-Hant': '442bfb74086bff23',
    });
  });
});
