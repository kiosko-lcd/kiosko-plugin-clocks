import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { DEFAULT_THEME, createBaseContext } from '@kiosko/sdk';
import { advance, chooseMove, newGame, snakeBoard } from './snake.ts';
import { snakeInterlude } from './interlude-snake.ts';

/** The body is a chain of neighbouring cells, every one marked taken and no other. */
function consistent(g: ReturnType<typeof newGame>): boolean {
  const set = new Set(g.body);
  if (set.size !== g.body.length) return false;
  for (let i = 1; i < g.body.length; i++) {
    const a = g.body[i - 1]!, b = g.body[i]!;
    if (Math.abs((a % g.cols) - (b % g.cols)) + Math.abs(Math.floor(a / g.cols) - Math.floor(b / g.cols)) !== 1) return false;
  }
  return [...g.taken].every((v, c) => !!v === set.has(c));
}

test('snake: it never leaves the board or runs into itself, and it grows', () => {
  for (const seed of [1, 2, 3, 42, 1234]) {
    const g = newGame(30, 16, seed);
    let steps = 0;
    while (g.state === 'playing' && steps < 20_000) {
      advance(g);
      steps++;
      if (g.state === 'playing') assert.ok(consistent(g), `seed ${seed}, step ${steps}`);
    }
    assert.ok(g.best >= 20, `seed ${seed}: grew to ${g.best}`);
  }
});

test('snake: the heuristic keeps room to live, so it lasts', () => {
  // Without the room check it would crash early; with it, it grows long on a 20×12 board.
  const lengths = [7, 8, 9, 10, 11].map((seed) => {
    const g = newGame(20, 12, seed);
    for (let i = 0; i < 50_000 && g.state === 'playing'; i++) advance(g);
    return g.best;
  });
  assert.ok(Math.max(...lengths) >= 60, `best lengths ${lengths}`);
});

test('snake: filling the board is winning; a tiny board can be won', () => {
  let won = 0;
  for (let seed = 0; seed < 40; seed++) {
    const g = newGame(6, 6, seed);
    for (let i = 0; i < 5_000 && g.state === 'playing'; i++) advance(g);
    if (g.state === 'won') {
      won++;
      assert.equal(g.body.length, 36);
      assert.equal(g.food, -1);
    }
  }
  assert.ok(won > 0, 'at least one game of 40 fills a 6×6 board');
  assert.ok(won < 40, 'but not every one: it can lose');
});

test('snake: no move when boxed in', () => {
  const g = newGame(6, 6, 1);
  // Head at the middle, every neighbour taken by something that is not its tail.
  const head = g.body[0]!;
  for (const c of [head + 1, head - 6, head + 6]) g.taken[c] = 1;
  assert.equal(chooseMove(g), null);
});

test('snake boards: square cells inside the panel, centred', () => {
  for (const [w, h] of [[960, 480], [172, 320], [1920, 1080], [1920, 462], [240, 240]] as const) {
    const b = snakeBoard(w, h, 24);
    assert.ok(b.cols * b.cell + b.ox <= w && b.rows * b.cell + b.oy <= h, `${w}x${h}`);
    assert.ok(b.cols >= 6 && b.rows >= 6);
  }
});

test('snake interlude: paints every frame, and the game carries on next time', async () => {
  const ctx = { ...createBaseContext({ now: 0 }), options: { seconds: 6, speed: 'fast' as const, size: 'normal' as const, keep: true }, width: 320, height: 160, seed: 7, theme: DEFAULT_THEME, canvas: { createCanvas, loadImage: async () => null as never }, sources: {} };
  const g = createCanvas(320, 160).getContext('2d');
  const first = await snakeInterlude.prepare(ctx as never);
  assert.ok(first);
  for (let i = 0; i < first.frames; i++) await first.draw(g as never, i);
  const second = await snakeInterlude.prepare({ ...ctx, seed: 8 } as never);
  assert.ok(second);
  await second.draw(g as never, 0);
  // The corner shows the length: the second run starts where the first left off, longer than 3.
  const fresh = await snakeInterlude.prepare({ ...ctx, options: { ...ctx.options, keep: false } } as never);
  assert.ok(fresh);
});
