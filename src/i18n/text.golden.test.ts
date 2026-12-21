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

    expect(KEYS.length).toBe(3654);
    expect(hashes).toEqual({
      en: '8c55c72a5f221569',
      bg: '9f3b191291b8639e',
      zh: '3e8ec229ce157475',
      fr: '52d6ec7ed3554f81',
      de: '6a748eb28c021a80',
      it: '27378cd0919bcc1d',
      ja: 'dda48f662bc593e1',
      ko: '98e2ceaed93e14dd',
      pl: '49920c7514a04df9',
      pt: '43ea20c33f30adf1',
      ro: 'c3b38b897370e119',
      ru: '0bbedeae5327c899',
      es: 'eefc7f98d40c8f73',
      th: 'd6370c40498c2990',
      vi: '33e1679f0aa1ebf0',
      ar: '6e39e3b080f86698',
      bn: 'd60ea1c1b8947aca',
      ca: '3d7d0d343b7f98c6',
      cs: '7c9e952026c28508',
      el: '3494709b75d7afb5',
      eu: '5de26a812eb95a39',
      fa: '6fe24ed2c2c8b2b8',
      fil: 'f49d42e37d7b3ade',
      hi: '88d786f6b17846ae',
      hu: 'aa4373e473a9a2d3',
      id: 'b855c97bcc2ee2a8',
      'sr-Latn': 'c6f859103c90bb67',
      tr: '0cfcc5a4151abea7',
      uk: '9ddf91f98b673f52',
      ur: '827121bf3e218b29',
      'zh-Hant': '1d59c29ffb1d40f1',
    });
  });
});
