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

    expect(KEYS.length).toBe(3583);
    expect(hashes).toEqual({
      en: '2ac7a780ad7673c9',
      bg: '8e51d702f5718c1b',
      zh: 'f6508f0b90e836a4',
      fr: '276481901a15aaa4',
      de: '57aaa1f15b90bf77',
      it: 'acb99a4af9dbe064',
      ja: 'df2ce0c1d427b605',
      ko: '79b92e8e6d9b22fb',
      pl: '8cdd133cd6db53ee',
      pt: 'c86609e7992f3f3f',
      ro: '5015996061e24eb5',
      ru: 'e11e936e3f9fc2b9',
      es: '2ccaac62c04cb01f',
      th: '54daeb482aae0ebe',
      vi: 'f7342f83dfb49cda',
      ar: '419f23771bea398e',
      bn: '849130a986a32372',
      ca: 'c2723e82afdd7491',
      cs: '7bb34f3c85ef7b52',
      el: '6ccc8f6c7be528fa',
      eu: 'd26b2b72e14139a4',
      fa: '9837aba36bea7df4',
      fil: 'ff20eeb265900e34',
      hi: '2366388a0fd3520a',
      hu: '37b91c2ea7b13c0f',
      id: '4451cf52f04812a4',
      'sr-Latn': 'fbb5c3afa713e66f',
      tr: '5fb2c995cb566c3f',
      uk: 'b4625deb20324f4c',
      ur: '9810d219cf2c35d8',
      'zh-Hant': '64b5b8080640a31e',
    });
  });
});
