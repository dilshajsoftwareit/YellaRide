// Local ISO-18004 Byte-mode QR code generator (EC Level M, Versions 1-8). No network/dependencies.

interface BlockSpec {
  count: number;
  dataBytes: number;
  ecBytes: number;
}

interface VersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  remainderBits: number;
  alignments: number[];
  blocks: BlockSpec[];
  versionBits?: number;
}

const VERSIONS: VersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 16, remainderBits: 0, alignments: [], blocks: [{ count: 1, dataBytes: 16, ecBytes: 10 }] },
  { version: 2, size: 25, dataCodewords: 28, remainderBits: 7, alignments: [6, 18], blocks: [{ count: 1, dataBytes: 28, ecBytes: 16 }] },
  { version: 3, size: 29, dataCodewords: 44, remainderBits: 7, alignments: [6, 22], blocks: [{ count: 1, dataBytes: 44, ecBytes: 26 }] },
  { version: 4, size: 33, dataCodewords: 64, remainderBits: 7, alignments: [6, 26], blocks: [{ count: 2, dataBytes: 32, ecBytes: 18 }] },
  { version: 5, size: 37, dataCodewords: 86, remainderBits: 7, alignments: [6, 30], blocks: [{ count: 2, dataBytes: 43, ecBytes: 24 }] },
  { version: 6, size: 41, dataCodewords: 108, remainderBits: 7, alignments: [6, 34], blocks: [{ count: 4, dataBytes: 27, ecBytes: 16 }] },
  { version: 7, size: 45, dataCodewords: 124, remainderBits: 0, alignments: [6, 22, 38], blocks: [{ count: 4, dataBytes: 31, ecBytes: 18 }], versionBits: 0x07c94 },
  { version: 8, size: 49, dataCodewords: 154, remainderBits: 0, alignments: [6, 24, 42], blocks: [{ count: 2, dataBytes: 38, ecBytes: 22 }, { count: 2, dataBytes: 39, ecBytes: 22 }], versionBits: 0x085bc },
];

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    EXP[i] = x;
    EXP[i + 255] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const factor = EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeEc(data: number[], ecCount: number): number[] {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Array<number>(data.length + ecCount).fill(0);
  for (let i = 0; i < data.length; i += 1) res[i] = data[i];
  for (let i = 0; i < data.length; i += 1) {
    const factor = res[i];
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        res[i + j] ^= gfMul(gen[j], factor);
      }
    }
  }
  return res.slice(data.length);
}

function encodeUtf8Bytes(input: string): number[] {
  if (typeof TextEncoder !== 'undefined') {
    return Array.from(new TextEncoder().encode(input));
  }
  const encoded = unescape(encodeURIComponent(input));
  const out: number[] = [];
  for (let i = 0; i < encoded.length; i += 1) {
    out.push(encoded.charCodeAt(i) & 0xff);
  }
  return out;
}

export const MAX_QR_PAYLOAD_BYTES =
  VERSIONS[VERSIONS.length - 1].dataCodewords - 2; // 152 bytes for Version 8 EC-M

function chooseVersion(byteLen: number): VersionSpec {
  for (const spec of VERSIONS) {
    const bitsNeeded = 4 + 8 + byteLen * 8;
    if (bitsNeeded <= spec.dataCodewords * 8) return spec;
  }
  return VERSIONS[VERSIONS.length - 1];
}

export function buildCodewords(bytes: number[], spec: VersionSpec): number[] {
  const maxCapacity = spec.dataCodewords - 2;
  if (bytes.length > maxCapacity) {
    throw new Error(
      `QR payload (${bytes.length} bytes) exceeds Version ${spec.version} capacity (${maxCapacity} bytes).`,
    );
  }
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };
  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  for (let i = 0; i < bytes.length; i += 1) pushBits(bytes[i], 8);

  const totalDataBits = spec.dataCodewords * 8;
  const term = Math.min(4, totalDataBits - bits.length);
  for (let i = 0; i < term; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let cw = 0;
    for (let b = 0; b < 8; b += 1) cw = (cw << 1) | bits[i + b];
    codewords.push(cw);
  }
  const pads = [0xec, 0x11];
  let pIdx = 0;
  while (codewords.length < spec.dataCodewords) {
    codewords.push(pads[pIdx % 2]);
    pIdx += 1;
  }

  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let cursor = 0;
  for (const grp of spec.blocks) {
    for (let i = 0; i < grp.count; i += 1) {
      const slice = codewords.slice(cursor, cursor + grp.dataBytes);
      cursor += grp.dataBytes;
      dataBlocks.push(slice);
      ecBlocks.push(computeEc(slice, grp.ecBytes));
    }
  }

  const interleaved: number[] = [];
  const maxD = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxD; i += 1) {
    for (const blk of dataBlocks) {
      if (i < blk.length) interleaved.push(blk[i]);
    }
  }
  const maxE = Math.max(...ecBlocks.map((b) => b.length));
  for (let i = 0; i < maxE; i += 1) {
    for (const blk of ecBlocks) {
      if (i < blk.length) interleaved.push(blk[i]);
    }
  }

  const bitStream: number[] = [];
  for (const cw of interleaved) {
    for (let b = 7; b >= 0; b -= 1) bitStream.push((cw >> b) & 1);
  }
  for (let r = 0; r < spec.remainderBits; r += 1) bitStream.push(0);
  return bitStream;
}

function getFormatBits(mask: number): number {
  const data = (0b00 << 3) | (mask & 0x7); // EC level M = 00
  let rem = data << 10;
  for (let i = 4; i >= 0; i -= 1) {
    if ((rem >> (i + 10)) & 1) rem ^= 0x537 << i;
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function applyMaskPattern(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

/**
 * Builds a UPI payment URI with critical settlement fields (pa, cu, am, tn) placed BEFORE
 * the optional payee display name (`pn`). If the full URI exceeds QR byte capacity, `pn` is
 * shortened safely so `am` (amount) and `tn` (reference) are NEVER truncated.
 */
export function buildUpiPaymentUri(input: {
  pa: string;
  am?: string | number;
  tn: string;
  pn?: string;
  cu?: string;
}): string {
  const cleanAmount =
    typeof input.am === 'number'
      ? input.am > 0
        ? input.am.toFixed(2).replace(/\.00$/, '')
        : undefined
      : input.am?.trim() || undefined;

  const coreParams = [
    `pa=${encodeURIComponent(input.pa)}`,
    `cu=${encodeURIComponent(input.cu ?? 'INR')}`,
    ...(cleanAmount ? [`am=${encodeURIComponent(cleanAmount)}`] : []),
    `tn=${encodeURIComponent(input.tn)}`,
  ];
  const baseUri = `upi://pay?${coreParams.join('&')}`;
  if (encodeUtf8Bytes(baseUri).length > MAX_QR_PAYLOAD_BYTES) {
    throw new Error('Core UPI payment parameters exceed maximum QR payload capacity.');
  }

  let candidateName = (input.pn ?? '').trim();
  if (!candidateName) return baseUri;

  while (candidateName.length > 0) {
    const fullUri = `${baseUri}&pn=${encodeURIComponent(candidateName)}`;
    if (encodeUtf8Bytes(fullUri).length <= MAX_QR_PAYLOAD_BYTES) {
      return fullUri;
    }
    candidateName = candidateName.slice(0, -1).trimEnd();
  }
  return baseUri;
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = encodeUtf8Bytes(text);
  const spec = chooseVersion(bytes.length);
  const n = spec.size;
  const bitStream = buildCodewords(bytes, spec);

  const grid: number[][] = Array.from({ length: n }, () => new Array(n).fill(-1));
  const reserved: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));

  const setModule = (r: number, c: number, dark: boolean, isFunc = true) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return;
    grid[r][c] = dark ? 1 : 0;
    if (isFunc) reserved[r][c] = true;
  };

  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || c < 0 || r >= n || c >= n) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setModule(r, c, inOuter && (onBorder || inCenter), true);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  for (let i = 8; i < n - 8; i += 1) {
    setModule(6, i, i % 2 === 0, true);
    setModule(i, 6, i % 2 === 0, true);
  }

  for (const ar of spec.alignments) {
    for (const ac of spec.alignments) {
      if ((ar === 6 && ac === 6) || (ar === 6 && ac === n - 7) || (ar === n - 7 && ac === 6)) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setModule(ar + dr, ac + dc, dark, true);
        }
      }
    }
  }

  setModule(4 * spec.version + 9, 8, true, true);

  // Reserve format info cells
  for (let i = 0; i < 9; i += 1) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][n - 1 - i] = true;
    if (i < 7) reserved[n - 1 - i][8] = true;
  }

  if (spec.versionBits !== undefined) {
    for (let i = 0; i < 18; i += 1) {
      const dark = ((spec.versionBits >> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = i % 3;
      setModule(a, n - 11 + b, dark, true);
      setModule(n - 11 + b, a, dark, true);
    }
  }

  // Place data bits in zig-zag columns right-to-left
  let bitIdx = 0;
  let upward = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let step = 0; step < n; step += 1) {
      const r = upward ? n - 1 - step : step;
      for (let dx = 0; dx < 2; dx += 1) {
        const c = col - dx;
        if (!reserved[r][c]) {
          grid[r][c] = bitIdx < bitStream.length ? bitStream[bitIdx] : 0;
          bitIdx += 1;
        }
      }
    }
    upward = !upward;
  }

  const placeFormat = (target: number[][], mask: number) => {
    const bits = getFormatBits(mask);
    for (let i = 0; i < 15; i += 1) {
      const val = (bits >> i) & 1;
      if (i < 6) target[i][8] = val;
      else if (i < 8) target[i + 1][8] = val;
      else target[n - 15 + i][8] = val;

      if (i < 8) target[8][n - 1 - i] = val;
      else if (i < 9) target[8][15 - i] = val;
      else target[8][15 - i - 1] = val;
    }
  };

  let bestPenalty = Number.POSITIVE_INFINITY;
  let bestGrid = grid;
  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = grid.map((row, r) =>
      row.map((val, c) => (!reserved[r][c] && applyMaskPattern(mask, r, c) ? val ^ 1 : val)),
    );
    placeFormat(candidate, mask);
    let penalty = 0;
    for (let r = 0; r < n; r += 1) {
      let run = 1;
      for (let c = 1; c < n; c += 1) {
        if (candidate[r][c] === candidate[r][c - 1]) run += 1;
        else {
          if (run >= 5) penalty += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) penalty += 3 + (run - 5);
    }
    for (let c = 0; c < n; c += 1) {
      let run = 1;
      for (let r = 1; r < n; r += 1) {
        if (candidate[r][c] === candidate[r - 1][c]) run += 1;
        else {
          if (run >= 5) penalty += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) penalty += 3 + (run - 5);
    }
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestGrid = candidate;
    }
  }

  return bestGrid.map((row) => row.map((v) => v === 1));
}
