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

    expect(KEYS.length).toBe(3599);
    expect(hashes).toEqual({
      en: 'c7a3cefc38b2c3b9',
      bg: '5bd3442ede84e4a8',
      zh: '4088b9e41acd9a69',
      fr: '8595e036ec7dea1d',
      de: 'c54fd99d8dea687f',
      it: 'ac460a4da0bf3b66',
      ja: 'e26bc0f9870c07c9',
      ko: 'a5607c6a8871f0b1',
      pl: '63f8d540db444a03',
      pt: 'cb6dc266567e2863',
      ro: 'a5379f8f17371b3e',
      ru: '726c9a631c84ec67',
      es: '2bb095e15aaae1a5',
      th: 'fb0f73be9d8fc607',
      vi: '937089f7b895214d',
      ar: 'e5ce073f5fbc03eb',
      bn: '06ad26b531b6eaa0',
      ca: 'f0acd2983cae5609',
      cs: 'b8b2b036930808e1',
      el: '1c921e91802e1c1f',
      eu: '75a59cdbbd9e8a77',
      fa: '0347dfc22c61038d',
      fil: '51665858d44e1805',
      hi: '77bd9d4814adc690',
      hu: '6e1bd0a708432690',
      id: '8ba59f8bdb8c75d8',
      'sr-Latn': '4815113c6fc0a411',
      tr: '674bc1abf4664a0e',
      uk: 'c858e996a9d184f7',
      ur: '3199dcfd7e80a8e8',
      'zh-Hant': 'b089f883f9df289f',
    });
  });
});
