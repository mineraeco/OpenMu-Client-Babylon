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

    expect(KEYS.length).toBe(3706);
    expect(hashes).toEqual({
      en: 'b9dd05594f8fcb49',
      bg: '918da1af0833ea43',
      zh: '08ce75d9ed23e98b',
      fr: '27d28b1a9302be60',
      de: '9f3de668388346e3',
      it: '3bf2125c8e83aa09',
      ja: 'cdc0d503ae525a2b',
      ko: '360277db5ab5c1b3',
      pl: 'cd0e41739bbf6026',
      pt: 'cd3f438263e3c782',
      ro: '7ecda2015cc9557c',
      ru: 'bd08de903398b6cb',
      es: '02fb1fa170d87f1c',
      th: '17d402cc8d5d7b72',
      vi: '1db2591485cac689',
      ar: '9eddbc0ec64018d0',
      bn: 'a6cb3b1c6a4c2275',
      ca: '4a0172135f1ba76e',
      cs: 'fcf86f99ee33cad6',
      el: '35d00db320f4fec6',
      eu: '61170972916328b0',
      fa: '0fe9341f91748762',
      fil: 'f97af597ece48683',
      hi: '6d165925f8cabdaa',
      hu: '049b327081ca79b5',
      id: '50a209f432159c3a',
      'sr-Latn': 'd9320cafc70e1d78',
      tr: 'fc3930a9941c52dc',
      uk: 'a7df4b3509136fe4',
      ur: '873d628e5c48baf4',
      'zh-Hant': 'ddbfec77f7bca7e5',
    });
  });
});
