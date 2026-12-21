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

    expect(KEYS.length).toBe(3686);
    expect(hashes).toEqual({
      en: 'c490be24349724a5',
      bg: '8dbd6eeb81f91ba3',
      zh: '7d8a9442fd52b0d3',
      fr: '5792ffaa95902b4c',
      de: '0941f208f7fd4a4c',
      it: '2545b0727540bd63',
      ja: '8af2e87317272d11',
      ko: '647264317e6dbd7e',
      pl: '21e6cfce21cf5d1f',
      pt: 'f5ac3ef0b382be80',
      ro: '7125af807200e37b',
      ru: '05583516ec8539e5',
      es: '1b36e4eda7c88ed6',
      th: '6cf142dcbe264e64',
      vi: '4dbf16a19a8e6cd7',
      ar: 'f039385e3e5c199c',
      bn: '59abb2d7c318ee4a',
      ca: 'bd01846a39e0a421',
      cs: 'c95a11e7d9b11497',
      el: '0575dc47d5373b5e',
      eu: '135d1ecd622cc7f1',
      fa: '7aebb95815b6d140',
      fil: '37e53b55c651b86c',
      hi: 'fd095152ca1687ee',
      hu: 'd1abb49cee0dd77c',
      id: '1f15cdf016cc0b94',
      'sr-Latn': '52b4216f81401c5e',
      tr: '7596d9b8f4523a04',
      uk: '2196c69ffaf2a1cc',
      ur: 'd86664008662c6b2',
      'zh-Hant': 'f7636d84d9547900',
    });
  });
});
