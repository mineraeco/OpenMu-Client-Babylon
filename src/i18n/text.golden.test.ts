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

    expect(KEYS.length).toBe(3097);
    expect(hashes).toEqual({
      en: 'd1117d37e0e11ef9',
      bg: '4a9ffa71b49dad6a',
      zh: '65703c4525ea91a0',
      fr: '5c91ce3cf7d1a900',
      de: '8eafb409f147e1d6',
      it: '0ddf3c847356ab20',
      ja: '7cfb5e1639c7d8d8',
      ko: '9dacf84472f8a7d9',
      pl: 'e95494c3f6eff7c1',
      pt: '4bf435fb734ba8d7',
      ro: '54119eaf3b5ececd',
      ru: 'ad396caccb8f2940',
      es: '611666fc54884f45',
      th: 'f0addfd2da7f5c53',
      vi: 'bdffe85d94ab5299',
      ar: '2eae8aeb5a9fd645',
      bn: 'ebfd8513f776a987',
      ca: 'c87ed71292a1dc95',
      cs: 'ca60e6bb36a8626d',
      el: '47f71c8b149bd237',
      eu: '781d5219dd81e9ea',
      fa: '52e6afc1963d154f',
      fil: 'a5e20b0c34e44d59',
      hi: 'f948f3b52a682783',
      hu: '1fb29165f3fa943f',
      id: 'c43211cbc8c6abf2',
      'sr-Latn': 'e28f8e479087c392',
      tr: 'b2e83ee26367528f',
      uk: '23e6d5e6bb5fd7ef',
      ur: '280e149ac770b0c8',
      'zh-Hant': '025eed2f173f64b0',
    });
  });
});
