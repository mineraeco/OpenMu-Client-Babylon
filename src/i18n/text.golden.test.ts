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

    expect(KEYS.length).toBe(3288);
    expect(hashes).toEqual({
      en: 'b10f223942c9ee8a',
      bg: '2956313bc32b9c52',
      zh: 'ce6235e05c37aa10',
      fr: 'd99b5631c3426c49',
      de: '2e326183a3003588',
      it: '8e58609554fe91a0',
      ja: '1491517a6490aeb8',
      ko: '17a69d52be7e4200',
      pl: 'c355f7619733280a',
      pt: 'f55a41c175cbfdaa',
      ro: '3808f1ef3b9186d6',
      ru: 'f6d160ae18247f49',
      es: 'eeea84248d38f1d0',
      th: '661662479275d560',
      vi: 'bca573cddeaaa9aa',
      ar: '2164e5eaf921f22a',
      bn: '2905726b9ceae26f',
      ca: 'f45e976a3f2d065e',
      cs: '3849052b4afda455',
      el: '05dda3fb15b2ef0c',
      eu: 'a43d0aea3e7715e3',
      fa: 'eb2974f9fb0c2ab5',
      fil: 'a22e83788dfae8eb',
      hi: '2f3273eec9ed37f1',
      hu: '6927ce7c99d5d04b',
      id: '6575d20dedfb4f8a',
      'sr-Latn': 'beef931c730f9e0e',
      tr: '6c2e487c0113fffa',
      uk: '41b993c94562be68',
      ur: 'dfcabc81c0c1dd4c',
      'zh-Hant': '95fc1d80e928d4a7',
    });
  });
});
