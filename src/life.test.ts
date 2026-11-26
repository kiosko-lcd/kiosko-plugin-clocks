import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardFor, cellAt, FORM_MS, frameAt, maskFor, pattern, RELEASE_MS, resetRuns, step } from './life.ts';

const T0 = new Date(2026, 10, 26, 15, 17, 0).getTime();
const text = (at: number) => {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

test('Life rules: a blinker blinks, a block stays, on a torus', () => {
  const cols = 5;
  const rows = 5;
  const a = new Uint8Array(25);
  a[2 * 5 + 1] = a[2 * 5 + 2] = a[2 * 5 + 3] = 1;
  const b = new Uint8Array(25);
  step(a, b, cols, rows);
  assert.deepEqual([...b].map((v, i) => (v ? i : -1)).filter((i) => i >= 0), [7, 12, 17]);
  const c = new Uint8Array(25);
  step(b, c, cols, rows);
  assert.deepEqual(c, a);
  const block = new Uint8Array(25);
  block[0] = block[1] = block[5] = block[6] = 1;
  const d = new Uint8Array(25);
  step(block, d, cols, rows);
  assert.deepEqual(d, block);
});

test('the digits font: HH:MM in a row is 17 × 5; stacked, 7 × 11', () => {
  assert.deepEqual([pattern('15:42', false).w, pattern('15:42', false).h], [17, 5]);
  assert.deepEqual([pattern('15:42', true).w, pattern('15:42', true).h], [7, 11]);
  assert.equal(pattern('8', false).bits.reduce((a, b) => a + b, 0), 13);
});

test('boards: the digits fit, the cells stay small, tall tiles stack', () => {
  for (const [w, h] of [[172, 320], [240, 70], [320, 200], [480, 240], [800, 160], [1920, 140], [200, 36], [320, 480], [480, 480]] as const) {
    const b = boardFor(w, h);
    const p = pattern('00:00', b.stacked);
    assert.ok(p.w * b.scale <= b.cols && p.h * b.scale <= b.rows, `${w}x${h}`);
    assert.ok(b.cols * b.cell <= w && b.rows * b.cell <= h, `${w}x${h} inside`);
    assert.ok(b.cell >= 2 && b.cell <= 10, `${w}x${h} cell ${b.cell}`);
  }
  assert.equal(boardFor(172, 320).stacked, true);
  assert.equal(boardFor(1920, 140).stacked, false);
});

test('deterministic: the same instant paints the same board, from cold or frame after frame', () => {
  const b = boardFor(480, 240);
  const target = T0 + 20_000;
  resetRuns();
  const cold = frameAt(b, target, 2, text).cur.slice();
  resetRuns();
  for (let t = T0 - 8_000; t < target; t += 500) frameAt(b, t, 2, text);
  assert.deepEqual(frameAt(b, target, 2, text).cur, cold);
  // A step back in time (another tile, a preview) recomputes the same.
  frameAt(b, target + 5_000, 2, text);
  assert.deepEqual(frameAt(b, target, 2, text).cur, cold);
});

test('the digits form at the start of the minute, hold, and are let go before the next', () => {
  const b = boardFor(480, 240);
  const mask = maskFor(b, '15:17');
  const shown = (at: number) => {
    const f = frameAt(b, at, 2, text);
    let digit = 0;
    let wrong = 0;
    const z = mask.zone;
    for (let y = z.y; y < z.y + z.h; y++)
      for (let x = z.x; x < z.x + z.w; x++) {
        const v = cellAt(f, b, x, y);
        if (v === 2) digit++;
        if ((v === 2) !== !!mask.cells[y * b.cols + x]) wrong++;
      }
    return { digit, wrong };
  };
  const total = mask.cells.reduce((a, c) => a + c, 0);
  // Before the minute: none; half-way through forming: some; formed: exactly the digits, nothing else in their place.
  assert.equal(shown(T0 - 1_000).digit, 0);
  const mid = shown(T0 + FORM_MS / 2).digit;
  assert.ok(mid > total * 0.2 && mid < total, `forming: ${mid} of ${total}`);
  for (const s of [FORM_MS, 20_000, RELEASE_MS - 1])
    assert.deepEqual(shown(T0 + s), { digit: total, wrong: 0 }, `at ${s} ms`);
  // Let go: the digits are live cells now, no longer pinned.
  assert.equal(shown(T0 + RELEASE_MS + 100).digit, 0);
});

test('the colony stays alive through the minute (it does not die out into a blank board)', () => {
  const b = boardFor(1920, 140);
  const f = frameAt(b, T0 + RELEASE_MS - 1_000, 2, text);
  const alive = f.cur.reduce((a, c) => a + c, 0);
  assert.ok(alive > b.cols * b.rows * 0.02, `${alive} alive`);
});
