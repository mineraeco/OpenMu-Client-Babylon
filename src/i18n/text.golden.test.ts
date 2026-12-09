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

    expect(KEYS.length).toBe(3184);
    expect(hashes).toEqual({
      en: 'ab86dfbb0f7cff97',
      bg: '718fbd7adcf576a4',
      zh: '4f148553a1969620',
      fr: '3f9d509cce1bd988',
      de: 'e1986aa3eb726c11',
      it: '2b485c7cddd1458e',
      ja: '64251921de507b84',
      ko: '08c5d494d3979784',
      pl: 'fcadc82d188015ac',
      pt: '4833077211b9b5ac',
      ro: 'f09dda50a26cbbc7',
      ru: 'f9b47bd661793d93',
      es: '1c0c05c82ee2af5c',
      th: '58c45d9b44fea796',
      vi: '2fc33e33d691675a',
      ar: 'bf991bf07a331063',
      bn: '7d4a6b178a88a8eb',
      ca: '24739a1513300a5b',
      cs: 'd499096379111914',
      el: '64bb01e74f7a884d',
      eu: '367454443f826fef',
      fa: '1b5658b42d6e65f7',
      fil: 'a72a99bb2a92ed50',
      hi: '1a5c2515b889811a',
      hu: '30464cf5521016a5',
      id: 'd85f76c643f75512',
      'sr-Latn': '061ff203a7183383',
      tr: '8eceb1fd748915fd',
      uk: 'ecd1f634ae4a8eee',
      ur: 'c3b5bf82db60949c',
      'zh-Hant': 'c098dd4a8144df9b',
    });
  });
});
