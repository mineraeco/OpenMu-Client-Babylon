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

    expect(KEYS.length).toBe(3304);
    expect(hashes).toEqual({
      en: '30a8e091428ecb9a',
      bg: 'f94cbda4cb244b0d',
      zh: '55969d740857fed6',
      fr: 'cf07dc090211444e',
      de: '51ae216640bc4722',
      it: 'f1f25346f7d5aed6',
      ja: '4b55845991212f99',
      ko: 'efa4640099d98dae',
      pl: '40b82551bfdc49bc',
      pt: '0f4fb83c4b9152f0',
      ro: 'ff2756d1d0fca443',
      ru: 'b93c8c12517fa17a',
      es: 'f31bd0482f331411',
      th: 'e37a2118460c3c52',
      vi: '3d86d84dd01002dd',
      ar: 'b4d7e04e542c3dfb',
      bn: '61cb6a89d7e3a54e',
      ca: 'ec80124c783ef20c',
      cs: '8408007ff503f1ef',
      el: 'f24392c6573ba0fb',
      eu: '2288393ee80d1d42',
      fa: 'cf69259ee20cf2bf',
      fil: '32b82f3a0099d789',
      hi: '233b0520e6d5e746',
      hu: '0950751782d5e765',
      id: '8e12afb7c0a6f852',
      'sr-Latn': 'bf6cf3233b16b866',
      tr: 'd7f92fea130ee672',
      uk: '42aff401caf03567',
      ur: '6457bc1541588165',
      'zh-Hant': '78bfab27bf7da602',
    });
  });
});
