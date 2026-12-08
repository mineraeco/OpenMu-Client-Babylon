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

    expect(KEYS.length).toBe(3018);
    expect(hashes).toEqual({
      en: '56427d7862afd683',
      bg: '7aa3a4f3eea0e9c2',
      zh: '9ef2fd30cb0cd863',
      fr: '7ca42dff567a0fe7',
      de: 'c66e2f937c193558',
      it: 'd23097b0cdd0495d',
      ja: '1b24cab609777e96',
      ko: 'f6e2861c2287a260',
      pl: 'f75b0763a734270b',
      pt: '0345f18b62a613f1',
      ro: '6ee63312b015bebd',
      ru: '719e27bfc692c066',
      es: 'cf6059f69aee34ff',
      th: '57bfc56e6baee4dc',
      vi: 'e432db50c5203dd6',
      ar: 'dfba1ce79e5d6b29',
      bn: 'e9bd5e2b077e4494',
      ca: '468ad515ba9478e7',
      cs: 'b2016ba34e996a1a',
      el: 'f2ac1854e02dd581',
      eu: '99bc656a8649674b',
      fa: '804a93dff2386bca',
      fil: '9e357a5a33944db8',
      hi: 'cb11e3b0966b4e7a',
      hu: '07e9f4396d8f9b7b',
      id: '751b2e5f79ae109b',
      'sr-Latn': 'da82b8e1cd27e613',
      tr: '87d5181b19c2b2a0',
      uk: '60247b4e56c3c541',
      ur: '6eff87955e54895e',
      'zh-Hant': '58563eb8a25cbe2a',
    });
  });
});
