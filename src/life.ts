/**
 * Conway's Game of Life that draws the time. Each minute, the digits of the
 * new time form out of the living cells, hold while the colony goes on
 * around them, and at the end of the minute they are let go: they become
 * live cells themselves and burst into new life, until the next minute's
 * digits form.
 *
 * Deterministic: the board at any instant is a function of that instant
 * (and the board's size) alone. Every minute's colony starts at the moment
 * the previous digits are let go, from those digits and a sprinkle of cells
 * seeded by the minute, and evolves a fixed number of generations per
 * second. Painting frame after frame only steps one generation further
 * (the last board is kept); a cold start computes at most a minute's worth.
 */

/** Digits and colon on a 3×5 grid, rows top to bottom. */
const FONT: Record<string, string[]> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '001', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  ':': ['0', '1', '0', '1', '0'],
};

export interface Pattern {
  w: number;
  h: number;
  /** Row by row, 1 = on. */
  bits: Uint8Array;
}

/** `"15:42"` in the 3×5 font, one gap between characters; stacked puts the hours over the minutes (no colon). */
export function pattern(text: string, stacked: boolean): Pattern {
  const lines = stacked ? text.split(':') : [text];
  const widthOf = (s: string) => [...s].reduce((a, ch) => a + (FONT[ch]?.[0]?.length ?? 3), 0) + Math.max(0, s.length - 1);
  const w = Math.max(...lines.map(widthOf));
  const h = lines.length * 5 + (lines.length - 1);
  const bits = new Uint8Array(w * h);
  lines.forEach((line, li) => {
    let x = Math.floor((w - widthOf(line)) / 2);
    const y0 = li * 6;
    for (const ch of line) {
      const glyph = FONT[ch] ?? FONT['0']!;
      glyph.forEach((row, r) => [...row].forEach((b, c) => b === '1' && (bits[(y0 + r) * w + x + c] = 1)));
      x += glyph[0]!.length + 1;
    }
  });
  return { w, h, bits };
}

export interface Board {
  /** Cell size in px, and the board in cells. */
  cell: number;
  cols: number;
  rows: number;
  /** Font pixel size in cells, and whether the hours go over the minutes. */
  scale: number;
  stacked: boolean;
  /** Offset of the board in the box, to centre it. */
  ox: number;
  oy: number;
}

/**
 * The board for a box: the digits (sized for "00:00") as big as possible
 * while cells stay small enough to look like Life (2.5 to 10 px).
 */
export function boardFor(w: number, h: number): Board {
  let best: Board | null = null;
  let bestArea = -1;
  for (const stacked of [false, true]) {
    const p = pattern('00:00', stacked);
    for (let s = 1; s <= 6; s++) {
      const cell = Math.floor(Math.min((w * 0.84) / (p.w * s + 2), (h * 0.8) / (p.h * s + 2)) * 2) / 2;
      if (cell < 2.5) continue;
      const c = Math.min(cell, 10);
      const area = p.w * s * c * p.h * s * c;
      // Bigger digits win; among close ones, the finer board.
      if (area > bestArea * 1.12 || (area > bestArea * 0.88 && c < (best?.cell ?? Infinity))) {
        const cellPx = Math.max(2, Math.floor(c));
        const cols = Math.max(p.w * s + 2, Math.floor(w / cellPx));
        const rows = Math.max(p.h * s + 2, Math.floor(h / cellPx));
        best = { cell: cellPx, cols, rows, scale: s, stacked, ox: (w - cols * cellPx) / 2, oy: (h - rows * cellPx) / 2 };
        bestArea = Math.max(bestArea, area);
      }
    }
  }
  return best ?? { cell: 2, cols: Math.max(1, Math.floor(w / 2)), rows: Math.max(1, Math.floor(h / 2)), scale: 1, stacked: false, ox: 0, oy: 0 };
}

export interface Mask {
  cells: Uint8Array;
  /** The digits' rectangle with a margin, in cells. */
  zone: { x: number; y: number; w: number; h: number };
}

/** The time's digits on the board, centred. */
export function maskFor(b: Board, text: string): Mask {
  const p = pattern(text, b.stacked);
  const s = b.scale;
  const pw = p.w * s;
  const ph = p.h * s;
  const x0 = Math.floor((b.cols - pw) / 2);
  const y0 = Math.floor((b.rows - ph) / 2);
  const cells = new Uint8Array(b.cols * b.rows);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      if (!p.bits[y * p.w + x]) continue;
      for (let dy = 0; dy < s; dy++)
        for (let dx = 0; dx < s; dx++) {
          const cx = x0 + x * s + dx;
          const cy = y0 + y * s + dy;
          if (cx >= 0 && cy >= 0 && cx < b.cols && cy < b.rows) cells[cy * b.cols + cx] = 1;
        }
    }
  const m = Math.max(1, Math.ceil(s / 2));
  return { cells, zone: { x: x0 - m, y: y0 - m, w: pw + 2 * m, h: ph + 2 * m } };
}

/** One generation of Life on a torus: `from` → `to`. */
export function step(from: Uint8Array, to: Uint8Array, cols: number, rows: number): void {
  for (let y = 0; y < rows; y++) {
    const up = ((y + rows - 1) % rows) * cols;
    const row = y * cols;
    const down = ((y + 1) % rows) * cols;
    for (let x = 0; x < cols; x++) {
      const l = x === 0 ? cols - 1 : x - 1;
      const r = x === cols - 1 ? 0 : x + 1;
      const n = from[up + l]! + from[up + x]! + from[up + r]! + from[row + l]! + from[row + r]! + from[down + l]! + from[down + x]! + from[down + r]!;
      to[row + x] = n === 3 || (n === 2 && from[row + x]!) ? 1 : 0;
    }
  }
}

/** A deterministic 32-bit hash of integers. */
function hash(...n: number[]): number {
  let h = 0x811c9dc5;
  for (const v of n) {
    h ^= v | 0;
    h = Math.imul(h, 0x01000193);
    h ^= h >>> 13;
  }
  // murmur3's finalizer: every input bit reaches every output bit.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export const unit = (...n: number[]): number => hash(...n) / 4294967296;

/** When in the minute the digits are let go, and how long the new ones take to form. */
export const RELEASE_MS = 52_000;
export const FORM_MS = 3_000;
/** Share of the board sown with live cells when a minute's colony starts. */
export const SPRINKLE = 0.12;
const MINUTE = 60_000;

/** The colony's start: the digits being let go and a sprinkle of cells seeded by the minute. */
export function seedBoard(b: Board, digits: Mask | null, seed: number, density: number): Uint8Array {
  const cells = digits ? digits.cells.slice() : new Uint8Array(b.cols * b.rows);
  // mulberry32, seeded: the same minute, the same sprinkle.
  let a = seed >>> 0;
  for (let i = 0; i < cells.length; i++) {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    if (((x ^ (x >>> 14)) >>> 0) / 4294967296 < density) cells[i] = 1;
  }
  return cells;
}

export type TimeText = (at: number) => string;

interface Run {
  key: string;
  gen: number;
  cur: Uint8Array;
  prev: Uint8Array;
}

const runs = new Map<string, Run>();

export interface Frame {
  /** What's alive, and what was alive a generation ago (for the fading trail). */
  cur: Uint8Array;
  prev: Uint8Array;
  /** The digits to show, and how far they have formed (0: not at all, 1: whole). */
  mask: Mask | null;
  formed: number;
  /** Just after the digits are let go: the old colony fading away (1, then 0.5), so the new one doesn't replace it at a stroke. */
  ghost?: { cells: Uint8Array; strength: number };
}

/** The colony of minute `k` (started when the digits of minute `k` are let go) at generation `gen`. */
function runAt(b: Board, k: number, gen: number, gps: number, text: TimeText): Run {
  const key = `${b.cols}x${b.rows}|${b.scale}|${b.stacked}|${gps}|${k}|${text(k * MINUTE)}`;
  let run = runs.get(key);
  if (!run || run.gen > gen) {
    const cur = seedBoard(b, maskFor(b, text(k * MINUTE)), hash(k, b.cols, b.rows), SPRINKLE);
    run = { key, gen: 0, cur, prev: cur.slice() };
    runs.delete(key);
    if (runs.size > 12) runs.delete(runs.keys().next().value!);
    runs.set(key, run);
  }
  while (run.gen < gen) {
    const t = run.prev;
    step(run.cur, t, b.cols, b.rows);
    run.prev = run.cur;
    run.cur = t;
    run.gen++;
  }
  return run;
}

/** How long the old colony takes to fade after the digits are let go. */
const GHOST_MS = 2_000;

/**
 * The board at wall-clock instant `at` (local time as from `wallClock`),
 * at `gps` generations a second. `text` writes a minute's time ("15:42").
 */
export function frameAt(b: Board, at: number, gps: number, text: TimeText): Frame {
  const k = Math.floor((at - RELEASE_MS) / MINUTE);
  const start = k * MINUTE + RELEASE_MS;
  const gen = Math.floor(((at - start) * gps) / 1000);
  let ghost: Frame['ghost'];
  if (at - start < GHOST_MS) {
    // The colony that was on the board the instant before: a minute's generations of the one before.
    const old = runAt(b, k - 1, Math.floor((MINUTE * gps) / 1000) - 1, gps, text);
    ghost = { cells: old.cur.slice(), strength: at - start < GHOST_MS / 2 ? 1 : 0.5 };
  }
  const run = runAt(b, k, gen, gps, text);
  const minuteStart = (k + 1) * MINUTE;
  if (at < minuteStart) return { cur: run.cur, prev: run.prev, mask: null, formed: 0, ...(ghost ? { ghost } : {}) };
  const p = Math.min(1, (at - minuteStart) / FORM_MS);
  return { cur: run.cur, prev: run.prev, mask: maskFor(b, text(minuteStart)), formed: p * p * (3 - 2 * p) };
}

/** What a cell shows: 2 a digit cell, 1 alive, 0.5 just died (a faint trail), 0.25 the old colony fading, 0 nothing. */
export function cellAt(f: Frame, b: Board, x: number, y: number): number {
  const i = y * b.cols + x;
  const z = f.mask?.zone;
  if (f.mask && z && x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) {
    // In the digits' rectangle, each cell turns from life into the digit at its own moment.
    if (unit(x, y, 7) < f.formed) return f.mask.cells[i] ? 2 : 0;
  }
  if (f.cur[i]) return 1;
  if (f.ghost?.cells[i]) return f.ghost.strength >= 1 ? 0.5 : 0.25;
  return f.prev[i] ? 0.5 : 0;
}

/** For tests and the cost check: forget the kept boards. */
export function resetRuns(): void {
  runs.clear();
}
