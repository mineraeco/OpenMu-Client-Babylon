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

    expect(KEYS.length).toBe(2948);
    expect(hashes).toEqual({
      en: '6a23f358ae07f465',
      bg: 'a2d0c4c4bc7de355',
      zh: 'acfa32c22d768133',
      fr: '779e47ca9a3dea27',
      de: 'ed805531e337e2df',
      it: '9c4774cf33a6d33f',
      ja: '6df2482fe110d0cd',
      ko: '04a113d0072a00da',
      pl: 'd2d75022ca3968ba',
      pt: '8db92751f071610f',
      ro: '8d8cf913ecc31a88',
      ru: '41bcca0ab882c76f',
      es: '57d8e21e3e833289',
      th: '814a6d246e9e94df',
      vi: '398c1f211806e1b2',
      ar: '77f9bfccca315663',
      bn: 'ca3dd691d2a3fdf5',
      ca: '2af3eabd836e410e',
      cs: 'd8793514ee0f61ed',
      el: '2c2050f783e4064e',
      eu: '44a4f0740ec5900b',
      fa: 'ab2c52c3275e52d8',
      fil: 'fc182f3c7c118eeb',
      hi: '50f214e60c64c49e',
      hu: '1762d213727ffdc2',
      id: 'b13560abd97adcbd',
      'sr-Latn': 'bf71a3954c6673b8',
      tr: '1b3c1c1337ed1eeb',
      uk: '6aa5f04f0d10156a',
      ur: 'de381e39914f15b8',
      'zh-Hant': '33259781a0325916',
    });
  });
});
