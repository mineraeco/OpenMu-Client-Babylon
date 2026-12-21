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

    expect(KEYS.length).toBe(3653);
    expect(hashes).toEqual({
      en: '3ef4aad03c1dcc4e',
      bg: 'fae5f123c1b3d2f5',
      zh: '8dbd06afd14c1043',
      fr: 'c221f7ec94791e3b',
      de: '493e7c25150f10f7',
      it: '8f0720901ee383b0',
      ja: 'fe5a27f55b5c0284',
      ko: 'cb274843827ac16b',
      pl: '7dc3c2ebae2b5b16',
      pt: '26db19c41f68e916',
      ro: 'b87a935920c1bfa1',
      ru: 'e21cf72c51ee43c3',
      es: 'b55a469934821571',
      th: 'c9619015a043ef74',
      vi: 'db3f1ad21bc00621',
      ar: '562e193036baee90',
      bn: '505464e44da5e7a0',
      ca: '6418571ae4422b96',
      cs: '8ede91145531db20',
      el: '613c19cc07c4e9d7',
      eu: '95646323a842fb07',
      fa: 'f6eae5920d5f317d',
      fil: '1fcb258cf51c2077',
      hi: 'd1f3bbd82ee5a466',
      hu: '958e104a3b4bb91c',
      id: 'e44f6c9934374ec4',
      'sr-Latn': '1151dca6a9bdb2e1',
      tr: '552bc3aa66148ccf',
      uk: 'a293f88b021b1ad8',
      ur: '486b3ad6a3fa248c',
      'zh-Hant': 'da7d7fd2748e923b',
    });
  });
});
