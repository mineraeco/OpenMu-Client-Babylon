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

    expect(KEYS.length).toBe(2768);
    expect(hashes).toEqual({
      en: '8141d3b44196686e',
      bg: '1534eabe727a5ebc',
      zh: 'af07e30daea72dbc',
      fr: '4b120801d8715431',
      de: '376ded1942a267a6',
      it: '41521e97a9f4cfd4',
      ja: '156567130f5d3dcc',
      ko: '06fb5d44d4451d78',
      pl: '1a878d9574947938',
      pt: 'd08776b8dd05bd09',
      ro: '0c11d08a067bf9b2',
      ru: '1ec8aef1a6338f24',
      es: 'cf44504602615e67',
      th: '959b47b8ee6a3071',
      vi: '2e7e4a7827f8eb36',
      ar: 'dc18fd3dfdd12734',
      bn: '51aba45da0fde385',
      ca: '4dde83560bfefbc4',
      cs: '0ca598674d982f88',
      el: '848eff2d379c4c4e',
      eu: 'd4f2193c8cf07aa1',
      fa: 'c8b8e2ade8affc72',
      fil: '1bdc07693577cb75',
      hi: 'b12db98090085171',
      hu: 'dbf4587c88403c5a',
      id: '1f2f878336dc2f94',
      'sr-Latn': 'f07215f4d83dfe57',
      tr: '7b97d2a930c488d5',
      uk: 'af5f1095d99a4568',
      ur: '161e8f16707129ae',
      'zh-Hant': '9cc3084b7aa81667',
    });
  });
});
