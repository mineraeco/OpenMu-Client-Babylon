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

    expect(KEYS.length).toBe(3207);
    expect(hashes).toEqual({
      en: '5cae351953211e9a',
      bg: 'f536199845d39d47',
      zh: '3b8b80f25a87fd9f',
      fr: '98899935eae39d4d',
      de: '63c6e12d529f949f',
      it: '5ff60b7043cf30bd',
      ja: '73dfeb751db34abe',
      ko: 'c40cec8431707355',
      pl: '90cfe7d911908d12',
      pt: '8f4aec0f92cff6b9',
      ro: 'e80c158be3f027b6',
      ru: 'f2a9447935747eec',
      es: 'a0ec84c5d2d80e1a',
      th: '292cf317625a1e0c',
      vi: 'd983e827afe9db82',
      ar: '2be9f882e16a8ffb',
      bn: '6e28e46481aed4c4',
      ca: '91bbbbf5a00f58ac',
      cs: '29a1b786bd244d37',
      el: '2cc642eb798ce7cc',
      eu: '4ef373ca5c46ad12',
      fa: '8740ac6c0cf0bae9',
      fil: 'd2cd5fe9aef60b48',
      hi: 'cb4f26cd1a2de8a9',
      hu: '2903bb827624c8c2',
      id: 'c71e26572f25f2ce',
      'sr-Latn': 'a324dbdfe47f75ab',
      tr: '920f75ca4824c4ba',
      uk: 'e37e926bcfdf0219',
      ur: '56f1ab93b45cc7c6',
      'zh-Hant': '9f92cde512298153',
    });
  });
});
