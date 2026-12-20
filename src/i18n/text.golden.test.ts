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

    expect(KEYS.length).toBe(3576);
    expect(hashes).toEqual({
      en: 'ee56b53ff94f0a1b',
      bg: 'ba8bf21f4c489b2c',
      zh: '754b32665ea9ea13',
      fr: 'e8d3627711b9fdf1',
      de: '80dcb8222fdaeae8',
      it: '7f1122125670eee0',
      ja: '4d77183c55ec36de',
      ko: '14c5ef79ba95dc4c',
      pl: '7c63bf136e68baf9',
      pt: '520cdd7bdd45153d',
      ro: 'e270347a5b1922c9',
      ru: '515c6f1f57f90303',
      es: '9445ee179bda639f',
      th: 'a653c5e049d660ea',
      vi: 'c7198b220ff78198',
      ar: '84532662bd74c82d',
      bn: '608a836981cb6da1',
      ca: '8f5ceeb31c673c24',
      cs: 'b5ce8564cdb0aa93',
      el: 'abf9bbe130735f39',
      eu: 'c0d1f1d59386ef50',
      fa: 'ed069548d9ced52e',
      fil: '4a8da0e649abc73b',
      hi: '5650c8a1d681ab6f',
      hu: '2b51b6ca7949fdef',
      id: '0a661de1776d55ac',
      'sr-Latn': '33a7d17b992c0a14',
      tr: '71bcc5f2fc101a32',
      uk: 'bb9262fdfb7e9816',
      ur: '028a914b04c81da6',
      'zh-Hant': 'd6ae3317c89940b9',
    });
  });
});
