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

    expect(KEYS.length).toBe(3603);
    expect(hashes).toEqual({
      en: '84f7eb3aa06beaaf',
      bg: '23d0b426af4be5bf',
      zh: 'f058088e5942d693',
      fr: '60fa0f159c80106f',
      de: '6c55235468034806',
      it: 'df0ebdf22278e76b',
      ja: '3e75736e712269c3',
      ko: '9f0b015948d488ee',
      pl: '55e017981d6667a5',
      pt: '1ffd93d53a40baa3',
      ro: 'd04cb243a7ae1880',
      ru: 'd30cc28321f05479',
      es: '28ce9831f9819781',
      th: '14f483357cd0ac5d',
      vi: '0e59b2c757deaee6',
      ar: '3e34bcc7538765e1',
      bn: '98fed119382ec89e',
      ca: '304c09e3a74d70b5',
      cs: '0169b1fef7f70111',
      el: '307a182c6cc52500',
      eu: 'f6d874f842b65c9d',
      fa: '47d843aeb0c09711',
      fil: '13b81d6979cec74c',
      hi: '6f691e1ff4bb0d63',
      hu: '3c8b3c9bf4af8bfe',
      id: 'cbda7dbd579a6066',
      'sr-Latn': '4b8f25ad597499eb',
      tr: '5dc2dd37cca28572',
      uk: '4e81364df87f9b18',
      ur: 'ccdca2d43b2bf4a8',
      'zh-Hant': 'c7e6fded8989d163',
    });
  });
});
