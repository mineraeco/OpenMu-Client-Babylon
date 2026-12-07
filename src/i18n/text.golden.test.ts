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

    expect(KEYS.length).toBe(2961);
    expect(hashes).toEqual({
      en: '769b6a3007841a22',
      bg: '93de0f08941fea36',
      zh: '5fe061f498006697',
      fr: 'de917026a2da3afb',
      de: 'f8d9a8e4c518d074',
      it: '8b0b9afae8c01734',
      ja: '49ab3d6bfc1084d0',
      ko: '88fc18831305170b',
      pl: '194771c936757998',
      pt: 'df8b0c4c6fbcbb78',
      ro: '9ebeb7edd9c190cc',
      ru: '896c3567fccfdc2e',
      es: '9d51c6f4f24b9682',
      th: '1500c7f97945ac62',
      vi: '4a49d4a5f105093d',
      ar: '3da0166a510a29df',
      bn: 'd0091c61e25cef93',
      ca: '78f0866052972a32',
      cs: '15358b65281ad568',
      el: '4b2138d01f9b7ded',
      eu: 'cccd6a1a5289c42f',
      fa: 'd3c9bb7196027c37',
      fil: '1fa2bd7d81d53f3d',
      hi: 'f4d3b3eaf7a3b491',
      hu: '08157bd46362a964',
      id: '5edd86d91ad1198f',
      'sr-Latn': 'cfef9448910fec14',
      tr: '8dbd62e76c74c6d0',
      uk: 'e05f632c2c748d7e',
      ur: '6271606b7b61d68e',
      'zh-Hant': '4cb0d642a1588581',
    });
  });
});
