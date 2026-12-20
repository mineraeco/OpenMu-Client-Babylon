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

    expect(KEYS.length).toBe(3627);
    expect(hashes).toEqual({
      en: 'eb49b45039fc070d',
      bg: '30406e4e8b59b7d0',
      zh: '05745a02abcc24c6',
      fr: '287cc90226ff85bc',
      de: '8ce983608a7de97f',
      it: '4d678110b5937257',
      ja: 'd3d36fd3cd6a662e',
      ko: 'b3bae33bdfbff849',
      pl: '074388b414daa746',
      pt: 'bd8433024d620e1f',
      ro: 'a793925f64940a9c',
      ru: '93353856bebf1ec6',
      es: 'e42cb9e4c330af72',
      th: '97a8b4a6486402e6',
      vi: 'e387abb6ee56eccf',
      ar: 'a9abc5969de3b21d',
      bn: '2502768549872080',
      ca: '35e4ec6e6a6ecb1e',
      cs: '85f7b0c7ea0c52f0',
      el: '92d815bfad679c12',
      eu: 'e6df01ef7b45b326',
      fa: '09254faa316826b1',
      fil: '9d62222d46816b62',
      hi: 'eb0645394ba80c75',
      hu: 'd7a65fae70ae5cd9',
      id: '7371412eb38ab999',
      'sr-Latn': '9a5e58031c689b0a',
      tr: '4b286806a0af8219',
      uk: '7261d21a7083216b',
      ur: '1f97a4836845644b',
      'zh-Hant': 'a8be0b865fef059a',
    });
  });
});
