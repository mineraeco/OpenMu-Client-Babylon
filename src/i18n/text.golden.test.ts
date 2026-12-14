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

    expect(KEYS.length).toBe(3514);
    expect(hashes).toEqual({
      en: '6b0a1291740013f7',
      bg: '3c05c08d4e6e8dff',
      zh: '592b004f1d3db465',
      fr: 'b992dec1bc902f69',
      de: 'a7bb93e65f294619',
      it: 'cfb5a0631c133322',
      ja: '8b99de72bc3e5536',
      ko: '298a345acfc5a503',
      pl: 'b19fb4b7cef779c5',
      pt: '7249e0a4c8606563',
      ro: 'f7b5a9ad19551efa',
      ru: '467494fc085307ca',
      es: '59651adacd013bba',
      th: '9da1f68157ee7292',
      vi: 'd697502bcb0bb68c',
      ar: '0fba090d6fcce590',
      bn: '4252d6d481b76162',
      ca: '826958fc0895f772',
      cs: 'b2e95a3b7e99009b',
      el: 'bdf2505fb315bdd3',
      eu: '7d426a99def90df6',
      fa: 'c695a1f9c7ddc417',
      fil: '918bbaeed9771fcb',
      hi: 'e178dd669ae5036c',
      hu: '92984985da21028b',
      id: '94ce663ccdca847d',
      'sr-Latn': '6c2cec510a3ababd',
      tr: '8dbf231f7c2c9513',
      uk: '4e03b36ddaf603be',
      ur: 'b4c51329a67f00f6',
      'zh-Hant': 'bd55d6720f237e21',
    });
  });
});
