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

    expect(KEYS.length).toBe(3650);
    expect(hashes).toEqual({
      en: 'aa3bdf65a9fb17a7',
      bg: 'cd9bef510848f361',
      zh: 'c0f27e2423509369',
      fr: 'b17c83734b32ca7c',
      de: '71842fcee48bfc18',
      it: '37e3160a6f3fbe59',
      ja: 'ca09318f1e204114',
      ko: '5d758713e3389066',
      pl: 'ef73be2d9fe4f99c',
      pt: '9daff0e46004ad41',
      ro: '799075375dcf2fe8',
      ru: '0c67bd6b6caba244',
      es: 'de072b333ac05216',
      th: 'a69a2117275f5b7a',
      vi: '85bdc7dad6123ed3',
      ar: 'afbb9a97a74d1d82',
      bn: '30e0b47511be2883',
      ca: '8c3e893c03f08df0',
      cs: 'd6b8a80d98f0d671',
      el: '0f8c8aa6ba35f274',
      eu: '266966e50525472b',
      fa: '9624bae650d7840c',
      fil: '52bbfe9e13a93d35',
      hi: '2357eca1b6f732f7',
      hu: 'd2613791eaae866a',
      id: '001a341776738075',
      'sr-Latn': 'b190f7e5371121bb',
      tr: '80bf26b309290bf2',
      uk: 'e173ba3777925cb5',
      ur: 'eba02d6be12b3eba',
      'zh-Hant': 'b68901ba13d6275e',
    });
  });
});
