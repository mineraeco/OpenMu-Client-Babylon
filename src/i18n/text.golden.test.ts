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

    expect(KEYS.length).toBe(2949);
    expect(hashes).toEqual({
      en: 'a93d4e1653453cd2',
      bg: '9fcf3019f3dbfda1',
      zh: '2971dd5feadd222c',
      fr: '1c3bcd9ddcf838ea',
      de: 'bc003f9a639facef',
      it: 'ff738d12e88fda68',
      ja: '0697473d9f637fdd',
      ko: '3d79642698772603',
      pl: 'ce3a20e5551bcc11',
      pt: '21b558b58074359a',
      ro: '8fca78aa8993fd36',
      ru: '30362d0bcb3d15e5',
      es: '33c324ca46a18a8c',
      th: '0790f7291066afe0',
      vi: 'cf57ed46e58bdb53',
      ar: 'c9ead759bd172899',
      bn: '153b83c097767048',
      ca: 'd2a45bf31ec8be2d',
      cs: '9c61921419c61fd0',
      el: '6507da52606573a5',
      eu: '821d233e7c2ce1a7',
      fa: 'e026d5a4742f1080',
      fil: '87d4adff15a3d669',
      hi: '80d076ab8cc1fe8a',
      hu: '78b216b7ec686693',
      id: 'c77ce4415d16a89f',
      'sr-Latn': '3c65e06ca5e7987e',
      tr: '988cd1aaa876b3e5',
      uk: 'd9d3f616525b8ebc',
      ur: '64f499613925e45b',
      'zh-Hant': 'c14c700202195e3b',
    });
  });
});
