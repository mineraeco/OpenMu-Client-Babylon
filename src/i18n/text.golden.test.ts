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

    expect(KEYS.length).toBe(3091);
    expect(hashes).toEqual({
      en: '358cde0797541f20',
      bg: '2fbe76bd4b43079e',
      zh: 'd0a3367b22263d55',
      fr: 'c539614a08a7f125',
      de: 'f5afdfa4b02b2965',
      it: 'a3fe10ffe82cf549',
      ja: '8175a5892bafa439',
      ko: '29ed240dcde81293',
      pl: 'c1e78221b61fa694',
      pt: '78cc4ff98f1e5241',
      ro: '7a608d88e67beec7',
      ru: '7e718ffe3293e9b3',
      es: 'b021405b382afb52',
      th: '252b1b1ec439e05d',
      vi: '8781006073c68db7',
      ar: '63e80a20855883ae',
      bn: 'd4c5ab0789b7e857',
      ca: 'f6787c76ff9db61d',
      cs: '03960fc2d281c122',
      el: 'cb495a2f41efd610',
      eu: 'f96430523c16f772',
      fa: 'f8bbb956789da6c1',
      fil: '5876c54f37d98291',
      hi: 'a258af455c08f0cb',
      hu: 'a1ce5ea93a3decdf',
      id: '1041a739de378170',
      'sr-Latn': '8365ca7577f0518d',
      tr: '1f844a524df38bc4',
      uk: '32f823e916f05010',
      ur: '84034de8463eb2ce',
      'zh-Hant': '6034964ec384d680',
    });
  });
});
