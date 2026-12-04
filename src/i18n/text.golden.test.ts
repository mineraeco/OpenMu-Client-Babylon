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

    expect(KEYS.length).toBe(2787);
    expect(hashes).toEqual({
      en: '9613f2f70baaa1a8',
      bg: 'f17cf207a1bd4f74',
      zh: '78895dc774e45fc7',
      fr: 'bb8d906c4cdb8b76',
      de: '8253b63529ed76d0',
      it: 'bb752f2b862dd8cb',
      ja: 'fca44f343066a16f',
      ko: 'ef414003205e98f7',
      pl: '8651c18cb38efc14',
      pt: '0e96a2598c70c88b',
      ro: '598bb22e9ae1e53b',
      ru: 'f20b91fd0c5acc20',
      es: '72185aaa94cdcd32',
      th: '3dcdbfbbc83a8387',
      vi: '7bf1c98126eea964',
      ar: '19e3dbaab48567eb',
      bn: '6652262e334e23fb',
      ca: '1bc75c96c396b15c',
      cs: '4a2d996e7684a3fb',
      el: '83f8fe7db62725ac',
      eu: '74dc0e0c8c530cc6',
      fa: '6ffc0e3a3b939895',
      fil: 'e14ebfefb6ec85cf',
      hi: 'db6217de457568a3',
      hu: 'c8a82ccf78ee9389',
      id: 'be600d8153ff2f97',
      'sr-Latn': '56f65f1049d98502',
      tr: '13cc2b4da92674f3',
      uk: '17dcce96716a05d4',
      ur: 'a1da7e7172cd01f9',
      'zh-Hant': 'ec6b6c2e4e1da84d',
    });
  });
});
