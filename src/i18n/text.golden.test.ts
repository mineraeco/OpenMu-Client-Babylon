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

    expect(KEYS.length).toBe(3497);
    expect(hashes).toEqual({
      en: 'd01d82681b6aaedb',
      bg: '4267370eb4444076',
      zh: 'c59e223a51d58f8c',
      fr: '3b25746afcd7e082',
      de: '6635ecc2454ca645',
      it: '0d14a21e8f457545',
      ja: '045e607c0af03f82',
      ko: 'bf9298c7b3bcd6f3',
      pl: '894a83766b1184a6',
      pt: 'ba398cb7116e9742',
      ro: '6e4e2f45a668e773',
      ru: '34b8d90dc881ca7b',
      es: 'e1be58d46bbf86f8',
      th: 'b56cf2c3b05c571c',
      vi: '10896a9e586f2614',
      ar: '82e65cebe66c7a74',
      bn: '82f80d87729f056b',
      ca: '732ff8649d352778',
      cs: '0fd726c37f9ba1b8',
      el: '543dc09f657a6804',
      eu: '035a9824e8d084cc',
      fa: 'b18d508aaefc3555',
      fil: 'a50ce3a7e31efbab',
      hi: 'e375f4841408a801',
      hu: '2bcc2bc92c14afb4',
      id: 'c029b58df3dfc53a',
      'sr-Latn': 'bce6f4fc4c6f3f7a',
      tr: '64974d544c20bf32',
      uk: 'cffebce71cd59e1f',
      ur: 'd5d70b6bc416cb18',
      'zh-Hant': 'e15436fdd2990312',
    });
  });
});
