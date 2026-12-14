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

    expect(KEYS.length).toBe(3292);
    expect(hashes).toEqual({
      en: '4924952bcab21609',
      bg: '00a195d3d24d8b61',
      zh: 'd5c7ead5e6f2810a',
      fr: '87b695ad57fbc85b',
      de: '864c2c6cc1a71b03',
      it: '19d398111b895cf8',
      ja: '17c525bc3611855d',
      ko: '73bbe447453ae8c4',
      pl: '6f8de480024ccd7f',
      pt: '25c83a792c0ec4be',
      ro: '6c2db1c91ffe8b27',
      ru: '3136e9a6e4bdd2d3',
      es: '8b93b8cb8329f4c2',
      th: '813e799f02a39470',
      vi: '24fdabcd1a312298',
      ar: 'b5ba6d5454aaa904',
      bn: 'a464e43c2ca9e649',
      ca: 'f2e00f93ad2c158a',
      cs: 'f0c36df079ca387c',
      el: '302baf00ffedfcde',
      eu: 'ec05de5ea2b23fe1',
      fa: '255cbce33c87dff7',
      fil: '4b0b41ca2f33010d',
      hi: 'dbdbe50c8fa54b45',
      hu: '8f54fa99d82b743b',
      id: '31979a2305857f91',
      'sr-Latn': '0e523f9e4cc1aa10',
      tr: 'c0f0a91802fd1552',
      uk: 'c8823939a1c84ca9',
      ur: '1e71d6e1da9ad679',
      'zh-Hant': 'fcedae2ebf863523',
    });
  });
});
