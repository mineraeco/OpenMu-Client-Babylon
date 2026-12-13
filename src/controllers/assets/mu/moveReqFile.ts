import { convertBux } from '../../terrain/mapFileEncryption';
import { onLanguageChanged } from '@/i18n';
import { decodeLocalText, downloadLocalDataFile } from './localData';

/**
 * `Local/<lang>/MoveReq_<lang>.bmd`, the Move window rows, decoded like
 * `CMoveCommandData::Create` (MoveCommandData.cpp:37). See assets/readme.md.
 */

const FILE = 'MoveReq';
const RECORD_SIZE = 84;
const NAME_LENGTH = 32;

export type MoveReqEntry = {
  /** `MOVEREQINFO.index` - what `WarpCommandRequest.WarpInfoIndex` carries. */
  index: number;
  /** `szMainMapName`: the name printed in the window. */
  name: string;
  /** `szSubMapName`: the `/move` alias. */
  alias: string;
  /** `iReqLevel`, before the class reduction. */
  reqLevel: number;
  /** `m_iReqMaxLevel`: kept for completeness; neither the S6 window nor OpenMU enforces it. */
  reqMaxLevel: number;
  /** `iReqZen`. */
  zen: number;
  /** `iGateNum`. */
  gate: number;
};

let pending: Promise<readonly MoveReqEntry[]> | null = null;

function readName(bytes: Uint8Array, offset: number): string {
  return decodeLocalText(bytes, offset, NAME_LENGTH);
}

function parse(bytes: Uint8Array): MoveReqEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getInt32(0, true);
  const entries: MoveReqEntry[] = [];

  for (let i = 0; i < count; i++) {
    const offset = 4 + i * RECORD_SIZE;
    if (offset + RECORD_SIZE > bytes.length) break;

    const record = bytes.subarray(offset, offset + RECORD_SIZE);
    convertBux(record, RECORD_SIZE);

    entries.push({
      index: view.getInt32(offset, true),
      name: readName(bytes, offset + 4),
      alias: readName(bytes, offset + 4 + NAME_LENGTH),
      reqLevel: view.getInt32(offset + 68, true),
      reqMaxLevel: view.getInt32(offset + 72, true),
      zen: view.getInt32(offset + 76, true),
      gate: view.getInt32(offset + 80, true),
    });
  }

  return withMekkaRows(entries);
}

/** MekkaMU: the Move window says Raklion for the data name LaCleon. */
const RENAMED: Readonly<Record<string, string>> = { LaCleon: 'Raklion' };

/**
 * MekkaMU: rows the server's warp list has and the file has not, put after the row they follow.
 * Raklion2 (index 49) lands at 80,115 on Raklion; its gate is the first Raklion row's, which only
 * tells the window the map.
 */
const EXTRA_ROWS: readonly { after: number; row: (base: MoveReqEntry) => MoveReqEntry }[] = [
  { after: 34, row: base => ({ ...base, index: 49, name: 'Raklion2', alias: 'Raklion2' }) },
];

export function withMekkaRows(entries: MoveReqEntry[]): MoveReqEntry[] {
  const out: MoveReqEntry[] = [];
  for (const entry of entries) {
    out.push({ ...entry, name: RENAMED[entry.name] ?? entry.name });
    for (const extra of EXTRA_ROWS) {
      if (extra.after === entry.index && !entries.some(e => e.index === extra.row(entry).index)) out.push(extra.row(out[out.length - 1]));
    }
  }
  return out;
}

/** The move list, in file order (the order the window shows). Cached after the first call. */
export function loadMoveReqList(): Promise<readonly MoveReqEntry[]> {
  if (!pending) {
    pending = downloadLocalDataFile(FILE).then(parse, err => {
      pending = null;
      throw err;
    });
  }
  return pending;
}

// The map names come out of the language pack, so a language change has to
// drop the cache; the window re-reads on its next open.
onLanguageChanged(() => {
  pending = null;
});
