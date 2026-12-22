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

    expect(KEYS.length).toBe(3705);
    expect(hashes).toEqual({
      en: '568c4a31b34ae051',
      bg: '785210b0fdbec65c',
      zh: 'c57109c999ccaf4d',
      fr: 'be752a73c7097d0d',
      de: '7b1786e63de1e131',
      it: '95e517fa9a800589',
      ja: '08e1e0be6e159b20',
      ko: 'e23b28bf6eb3eb52',
      pl: '161b9a1ada47a22e',
      pt: '9c4c8dab96bd54f1',
      ro: '736a5a3d9b7bdbb5',
      ru: '37479e2836458845',
      es: 'cc5236b7f277013f',
      th: '42b504c8ce057042',
      vi: '1bb91d753e6ab6d6',
      ar: 'e656606943d9097a',
      bn: '9c90a3b6a305e996',
      ca: 'd73997a9e823e58c',
      cs: 'ffc4e18f982c9444',
      el: '3c35e0cb099b08ab',
      eu: 'ca8f0ba4e2a03243',
      fa: 'd112a9d3784cfffb',
      fil: 'b2f827867f21342f',
      hi: 'dc31c2cec6bfa3e0',
      hu: '84a571860a255114',
      id: 'c24037e7692127fd',
      'sr-Latn': '04950b436141f864',
      tr: '0316fac43180e1be',
      uk: '61d0a8e2860a9325',
      ur: '3e9ad5b3b0377f0e',
      'zh-Hant': '8796a8e7b1f14bc7',
    });
  });
});
