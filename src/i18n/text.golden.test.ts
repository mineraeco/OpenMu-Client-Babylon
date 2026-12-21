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

    expect(KEYS.length).toBe(3691);
    expect(hashes).toEqual({
      en: '1dc313843ff14dad',
      bg: 'b633362d32103d65',
      zh: '989e4079e04113e0',
      fr: '806d42d1ddf737b4',
      de: '95374273359400d0',
      it: 'fe965ed291572fc9',
      ja: '4ba68e22c4ec4692',
      ko: '8d5ecb43635a93df',
      pl: '0a65638664f3ef9c',
      pt: '163a5a5cc5996f2f',
      ro: '5144d780c33ec3f9',
      ru: '677b920233da4c53',
      es: '35563200961e8f3d',
      th: 'a9c758ce1e08b655',
      vi: '426c2d96d0e369d2',
      ar: 'cefa62eb0fae96a6',
      bn: 'eeeff74b158b38e3',
      ca: 'bfac7891244963a0',
      cs: '215509829e92aad0',
      el: 'ab9f0f02a788817f',
      eu: '20aaa5a3bdaa9a30',
      fa: '68bcb286cd0f5c86',
      fil: '89a0be50d21d2291',
      hi: '8f262746bd865d57',
      hu: '40656323eb958c42',
      id: '3cc9467eabed2c0b',
      'sr-Latn': 'd7dbc7a3c53781dd',
      tr: '684bd35cef314bdd',
      uk: 'faa844fcfedc2996',
      ur: 'dac03fad4d2bd72e',
      'zh-Hant': 'a239e89ce9237a4b',
    });
  });
});
