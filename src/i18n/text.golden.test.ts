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

    expect(KEYS.length).toBe(3699);
    expect(hashes).toEqual({
      en: '6cde657bca2fbe1c',
      bg: 'a67b2711e4ffc543',
      zh: 'b722bd3029245731',
      fr: '9adc48f1b0d8f705',
      de: '2aff985c666fd6ff',
      it: 'b463624531bf2be3',
      ja: '41668d84245e37aa',
      ko: '4ce2d3d6a3d092c4',
      pl: 'a761e211ad8843e5',
      pt: '4b1002002ad8a7e3',
      ro: '10c4e5896a00e1a8',
      ru: 'a5dff89161c3f1f4',
      es: 'b7fe5e25190081b2',
      th: '0558448108dbf1aa',
      vi: '3079cd26fa5cdbf3',
      ar: '47450e610ec6a40c',
      bn: '0b7e4e29aa80c11e',
      ca: '446c8661863871f3',
      cs: '6d63ad45871c4dc7',
      el: '49274fe8d9965b04',
      eu: '001255a6babb9d93',
      fa: '084edfea03060ab1',
      fil: '7e33c553c9920e86',
      hi: 'f5760d4cc8d83b96',
      hu: '121e8479b9dc5324',
      id: '9a4e17a67d8f820b',
      'sr-Latn': '5f5f8c0d45b08f67',
      tr: 'baca0aef7f98cc2e',
      uk: '8595a59d57d2d942',
      ur: 'ac352f05a64dac79',
      'zh-Hant': '90d791ea83749001',
    });
  });
});
