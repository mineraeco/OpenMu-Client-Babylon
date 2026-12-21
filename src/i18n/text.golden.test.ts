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

    expect(KEYS.length).toBe(3635);
    expect(hashes).toEqual({
      en: '087f2d0bf94f4130',
      bg: 'dd00ba9d219b22e9',
      zh: '4e774073ffd2169e',
      fr: '2cf933e656eb086c',
      de: 'a7d2c3f584da1153',
      it: '3b6e113afdf68e10',
      ja: 'd525e1eeee7a7958',
      ko: '909750c743de2ca8',
      pl: 'b4a727c42bc26280',
      pt: '7b87e7f2687589b8',
      ro: '612d7611d0fc855b',
      ru: 'd94b30c01896828d',
      es: '90d0e397d39ba8c8',
      th: '0936e1cf00186f5b',
      vi: '73128372c99ca796',
      ar: '984da4a8cd839d40',
      bn: '3b6ced91d19b3e74',
      ca: '6b368edc1f7af5dd',
      cs: 'cda69f252598bd69',
      el: '5121016b215c3de6',
      eu: 'ad5b266949f1b841',
      fa: '19ea245844819c82',
      fil: 'a314e265d51a9b6c',
      hi: '9fa2b1da00dc5b56',
      hu: '09eef2a499d2bc92',
      id: '57cb743c46f71471',
      'sr-Latn': '7349ed4f638bccdb',
      tr: '1c44463bf0d94946',
      uk: 'b5fcf9154b0f7edb',
      ur: '6a24b8faad6fa90b',
      'zh-Hant': 'ab21d3e06b14607f',
    });
  });
});
