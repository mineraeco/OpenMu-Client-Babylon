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

    expect(KEYS.length).toBe(3496);
    expect(hashes).toEqual({
      en: 'c03c2e7b4b98d204',
      bg: '4339b93cf48efe96',
      zh: 'd8de1e2c5eb459fb',
      fr: '32351b022b0dfb64',
      de: 'f792e19b702e860f',
      it: 'a3a7176eb8ccbf6c',
      ja: 'fef151b3db5e2f30',
      ko: 'd59ca58c99e566ef',
      pl: 'd84d02a4b0f7cd4e',
      pt: 'bd208e9d03a10a71',
      ro: 'a96bd25795f16e1a',
      ru: 'eb9cda6e7b6afd64',
      es: '3eeab23b688c01bf',
      th: 'cfc125abad599738',
      vi: 'ffecd41bee366786',
      ar: 'e136c9d7d42358b0',
      bn: '7fce5b622791ee36',
      ca: '2fb2f1ab0151428e',
      cs: '833db1ff9e5c4dbb',
      el: 'd6249126e3caa89e',
      eu: 'bf7d1fd644c81bb6',
      fa: '588e803fc1be6b67',
      fil: 'b68d51932df5d617',
      hi: '93ce2845a1b70fd2',
      hu: 'ccc46ab8ead9179c',
      id: 'ed5a14a0a51ba8d5',
      'sr-Latn': '58138df414926ee1',
      tr: 'b503032dafc6e9d0',
      uk: '84203b8e16545d25',
      ur: '3a3929a90c2d09f8',
      'zh-Hant': '682767399c42f75c',
    });
  });
});
