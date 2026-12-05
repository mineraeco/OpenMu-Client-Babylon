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

    expect(KEYS.length).toBe(2792);
    expect(hashes).toEqual({
      en: 'f6e4c920b65fb036',
      bg: 'a2a4674c49ec783a',
      zh: 'df5220171cdbabfe',
      fr: 'd7090641f0a559dc',
      de: 'cbdd731f9838025a',
      it: 'cf57610ebc422a6a',
      ja: '76038321bb26824b',
      ko: '3feebb044e395726',
      pl: 'b2f94b7a7043661e',
      pt: 'ada8e73a408b10a7',
      ro: 'b95302c20eb29e6d',
      ru: '693e222170181751',
      es: 'bdcc48019b8c283a',
      th: '47de9b31de4fb26b',
      vi: '85294485be938f03',
      ar: '6a63abbd9c631518',
      bn: '730f05db6ab5ee86',
      ca: 'ca44940eb7addabf',
      cs: '74ed1825b623b775',
      el: '7bf26dd0076efcb7',
      eu: 'c50fe615614b0978',
      fa: 'd4bd51c8a1127517',
      fil: 'fb1267db26eb7e4d',
      hi: '3f1d530d4ea04eb8',
      hu: 'bd29942e80ad68cf',
      id: '2570a3c4c5efa501',
      'sr-Latn': 'eb98ab43713110d0',
      tr: '74d8a39c301a60b5',
      uk: '998d30ab4b7a200e',
      ur: '72b4961bab4f43b4',
      'zh-Hant': '3d182568715e8c10',
    });
  });
});
