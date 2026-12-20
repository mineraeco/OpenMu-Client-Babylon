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

    expect(KEYS.length).toBe(3633);
    expect(hashes).toEqual({
      en: '42d1be58cbd55d24',
      bg: '1b1c8529c3ae7ddc',
      zh: '56c5ee101d39a592',
      fr: '9ff2f6db2ee18043',
      de: '47e35e03847fbdf2',
      it: 'ceeb5591d08c118e',
      ja: '7de74ea2300bac7a',
      ko: '622dc506716513f3',
      pl: '2a5a4d09bed01749',
      pt: '5426b5c46e466ec9',
      ro: 'c16c5124a4a1fab0',
      ru: '6d6b3352529f9e1f',
      es: 'f62330aee69bb499',
      th: 'fdcc56fc63e70d8b',
      vi: '40a0d7767a5bf4ec',
      ar: '6d4e06b1f92d7bde',
      bn: '8bc7644fde64603c',
      ca: '731955d1350d4c7b',
      cs: 'dd6a32851bd87cae',
      el: '2be6208409407a1c',
      eu: '3a6f50ab8a3fe2c4',
      fa: '6b7ac8a2a98f3305',
      fil: 'd991cb26af6abab6',
      hi: 'e005bad1586a8904',
      hu: 'b300fe4a57c11e94',
      id: '9faec1526a8e128b',
      'sr-Latn': 'aaf60f67c5426381',
      tr: '033ec3f3349dea5f',
      uk: '76bea9089df2e6fa',
      ur: 'b4750d309640d112',
      'zh-Hant': 'd9056b26f415d9b6',
    });
  });
});
