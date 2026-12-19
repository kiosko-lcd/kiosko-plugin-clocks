import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import * as kit from '@loksly/lcd-canvas-kit';
import { createBaseContext, DEFAULT_WORKDAY, THEMES, validate, type AnimationPlan, type WidgetDefinition, type Workday } from '@kiosko/sdk';
import { renderWidget } from '@kiosko/sdk/testing';
import { MIN_PX } from './common.ts';
import { resetRuns } from './life.ts';
import { binary } from './widget-binary.ts';
import { hourglass } from './widget-hourglass.ts';
import { life, lifeInterlude } from './widget-life.ts';
import { cycleDigit, flickerAt, groupsOf, nixie } from './widget-nixie.ts';
import { words } from './widget-words.ts';

const NOW = new Date(2026, 10, 26, 15, 17, 20).getTime();
const SIZES = [{ w: 172, h: 320 }, { w: 240, h: 70 }, { w: 320, h: 200 }, { w: 320, h: 320 }, { w: 800, h: 160 }, { w: 1920, h: 140 }, { w: 200, h: 36 }, { w: 480, h: 480 }];
const LOCALES = ['en', 'es', 'de', 'zh-Hans', 'zh-Hant'];
/** Three of them per size, turning, so every language meets every size across the variants. */
const localesFor = (i: number) => [0, 1, 2].map((k) => LOCALES[(i + k * 2) % LOCALES.length]!);
const WIDGETS = [words, binary, nixie, hourglass, life] as WidgetDefinition<any, any>[];
/** Options that paint differently, per widget. */
const VARIANTS: Record<string, Record<string, unknown>[]> = {
  words: [{}, { mode: 'sentence' }, { mode: 'grid' }, { showDots: false, showDayPart: false, timeFormat: '12h' }],
  binary: [{}, { style: 'binary', showSeconds: true }, { showSeconds: true, timeFormat: '12h' }, { showDigits: false, shape: 'square' }],
  nixie: [{}, { showSeconds: true }, { timeFormat: '12h', glow: 'theme' }],
  hourglass: [{}, { showText: false }],
  life: [{}, { animate: false, timeFormat: '12h' }],
};

interface Painted {
  error?: string;
  outside: number;
  texts: { text: string; size: number }[];
  ms: number;
}

/** Paints a widget as Kiosko would, with what `renderWidget` doesn't take: a workday, a theme, an animation frame. */
function paint(w: WidgetDefinition<any, any>, o: { size: { w: number; h: number }; locale?: string; theme?: number; options?: Record<string, unknown>; now?: number; workday?: Workday; anim?: { plan: AnimationPlan; i: number } }): Painted {
  const M = 24;
  const canvas = createCanvas(o.size.w + 2 * M, o.size.h + 2 * M);
  const g = canvas.getContext('2d');
  const texts: { text: string; size: number }[] = [];
  const spy = { ...kit, drawTracked: (gg: never, text: string, x: number, y: number, t: { size: number }) => (texts.push({ text, size: t.size }), kit.drawTracked(gg, text, x, y, t as never)) };
  const theme = THEMES[o.theme ?? 0]!;
  const now = o.now ?? NOW;
  const options = validate(w.options as never, o.options ?? {}).value;
  const ctx = {
    ...createBaseContext({ now, locale: o.locale ?? 'en', workday: o.workday ?? DEFAULT_WORKDAY }),
    options, data: undefined, sources: {}, working: true, box: { x: M, y: M, w: o.size.w, h: o.size.h }, theme, fonts: theme.fonts, kit: spy, canvas: { createCanvas, loadImage }, preview: false,
    ...(o.anim ? { anim: { plan: o.anim.plan, i: o.anim.i, t: o.anim.i / (o.anim.plan.frames - 1) }, frame: o.anim.i } : {}),
  };
  let error: string | undefined;
  const t0 = performance.now();
  try {
    w.render(g as never, ctx as never);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  const ms = performance.now() - t0;
  // Only the margin around the box is read: reading the whole canvas back is what costs.
  let outside = 0;
  const W = canvas.width;
  const H = canvas.height;
  for (const [x, y, w2, h2] of [[0, 0, W, M], [0, H - M, W, M], [0, M, M, H - 2 * M], [W - M, M, M, H - 2 * M]] as const) {
    const px = g.getImageData(x, y, w2, h2).data;
    for (let k = 3; k < px.length; k += 4) if (px[k]! > 24) outside++;
  }
  return { ...(error ? { error } : {}), outside, texts, ms };
}

test('every widget paints at 8 sizes × 3 languages, in every variant, without throwing, spilling or text under 11 px', () => {
  for (const w of WIDGETS)
    for (const [vi, options] of VARIANTS[w.id]!.entries())
      for (const [si, size] of SIZES.entries())
        for (const [li, locale] of localesFor(vi + si).entries()) {
          const r = paint(w, { size, locale, options, theme: (li + si + vi) % THEMES.length });
          const where = `${w.id} ${JSON.stringify(options)} ${size.w}x${size.h} ${locale}`;
          assert.equal(r.error, undefined, where);
          assert.equal(r.outside, 0, where);
          assert.deepEqual(r.texts.filter((x) => x.size < MIN_PX), [], where);
        }
});

test('every theme, with the SDK’s own renderer: no errors, nothing outside', () => {
  for (const w of WIDGETS)
    for (const theme of THEMES)
      for (const size of [{ w: 320, h: 320 }, { w: 240, h: 70 }]) {
        const r = renderWidget(w, { size, theme: theme.id, locale: 'es', now: NOW });
        assert.equal(r.error, undefined, `${w.id} ${theme.id}`);
        assert.equal(r.outside, 0, `${w.id} ${theme.id}`);
      }
});

test('word clock: the sentence on a strip, in the panel’s language or the one chosen', () => {
  const es = paint(words, { size: { w: 800, h: 160 }, locale: 'es' });
  assert.deepEqual(es.texts.map((t) => t.text).slice(0, 5), ['Son', 'las', 'tres', 'y', 'cuarto']);
  const de = paint(words, { size: { w: 800, h: 160 }, locale: 'es', options: { language: 'de' } });
  assert.equal(de.texts.map((t) => t.text).slice(0, 5).join(' '), 'Es ist Viertel nach drei');
  const zh = paint(words, { size: { w: 800, h: 160 }, locale: 'zh-Hant', options: { timeFormat: '12h' } });
  assert.equal(zh.texts.map((t) => t.text).join(''), '下午三點十五分');
  // On a square tile, the board: one character per call, every letter of it.
  const grid = paint(words, { size: { w: 480, h: 480 }, locale: 'en' });
  assert.ok(grid.texts.length >= 121, `${grid.texts.length}`);
  assert.ok(grid.texts.every((t) => [...t.text].length === 1));
});

test('hourglass: the time left while working, the next start on a day off', () => {
  const work = paint(hourglass, { size: { w: 320, h: 200 }, locale: 'en', timeFormat: undefined } as never);
  assert.ok(work.texts.some((t) => t.text === '1 h 43'), work.texts.map((t) => t.text).join(' | '));
  const sat = paint(hourglass, { size: { w: 320, h: 200 }, locale: 'es', now: new Date(2026, 10, 28, 11, 0).getTime() });
  assert.equal(sat.texts[0]!.text, 'Día libre');
  assert.ok(sat.texts.some((t) => /lun/.test(t.text) && /09:00/.test(t.text)), sat.texts.map((t) => t.text).join(' | '));
  const hol = paint(hourglass, { size: { w: 320, h: 200 }, locale: 'en', now: new Date(2026, 11, 8, 11, 0).getTime(), workday: { ...DEFAULT_WORKDAY, holidays: ['2026-12-08'] } });
  assert.equal(hol.texts[0]!.text, 'Holiday');
  const before = paint(hourglass, { size: { w: 320, h: 200 }, locale: 'de', now: new Date(2026, 10, 26, 7, 30).getTime() });
  // The words may wrap where the fonts say: what counts is the time, then the whole sentence.
  const texts = before.texts.map((t) => t.text);
  assert.equal(texts[0], '09:00');
  assert.ok(texts.slice(1, 3).join(' ').startsWith('beginnt der Arbeitstag'), texts.join(' | '));
  assert.equal(hourglass.redraw instanceof Function && hourglass.redraw({ options: { falling: true, showText: true }, now: NOW, workday: DEFAULT_WORKDAY } as never), 'second');
  assert.equal(hourglass.redraw instanceof Function && hourglass.redraw({ options: { falling: true, showText: true }, now: new Date(2026, 10, 28, 11).getTime(), workday: DEFAULT_WORKDAY } as never), 'minute');
});

test('nixie: a blank first tube on a 12-hour clock; flicker and the hourly run start and end on the still picture', () => {
  assert.deepEqual(groupsOf(NOW, false, true), [[null, 3], [1, 7]]);
  assert.deepEqual(groupsOf(NOW, true, false), [[1, 5], [1, 7], [2, 0]]);
  assert.equal(flickerAt(3, 0, 8), 1);
  assert.equal(flickerAt(3, 7, 8), 1);
  assert.ok([1, 2, 3, 4, 5, 6].some((i) => flickerAt(3, i, 8) < 1));
  for (let j = 0; j < 4; j++) {
    assert.equal(cycleDigit(7, j, 0, 26), 7);
    assert.equal(cycleDigit(7, j, 25, 26), 7);
  }
  const seen = new Set<number | null>();
  for (let i = 0; i < 26; i++) seen.add(cycleDigit(0, 0, i, 26));
  assert.ok(seen.size >= 10, `the first tube shows every digit: ${[...seen]}`);
  const still = paint(nixie, { size: { w: 480, h: 200 } });
  for (const plan of [{ id: 'cycle', frames: 26, fps: 12 }, { id: 'flicker', frames: 8, fps: 12, params: { tube: 1, seed: 5 } }])
    for (let i = 0; i < plan.frames; i++) {
      const r = paint(nixie, { size: { w: 480, h: 200 }, anim: { plan, i } });
      assert.equal(r.error, undefined);
      assert.equal(r.outside, 0);
    }
  assert.equal(still.error, undefined);
});

test('nixie asks for its hourly run once, in the first minute of the hour', () => {
  const ask = (now: number, box = { x: 0, y: 0, w: 480, h: 200 }) =>
    nixie.animation!({ options: { showSeconds: false, flicker: false, cycle: true, glow: 'neon', timeFormat: 'inherit', timeZone: '' }, now, box, trigger: 'idle', rnd: () => 0.9, data: undefined, sources: {}, working: true, workday: DEFAULT_WORKDAY });
  const top = new Date(2026, 10, 26, 16, 0, 10).getTime();
  assert.equal(ask(top)?.id, 'cycle');
  assert.equal(ask(top + 20_000), null);
  assert.equal(ask(top + 60_000), null);
});

/** The best of `n` paints, after one to warm up (fonts, sprites, the Life board). */
function cost(w: WidgetDefinition<any, any>, size: { w: number; h: number }, options: Record<string, unknown>, stepMs: number, n = 6): number {
  let t = NOW;
  paint(w, { size, options, now: t });
  let best = Infinity;
  for (let i = 0; i < n; i++) {
    t += stepMs;
    best = Math.min(best, paint(w, { size, options, now: t }).ms);
  }
  return best;
}

test('a frame costs little: the animated ones well under a frame’s time', () => {
  resetRuns();
  const rows: string[] = [];
  const limits: [WidgetDefinition<any, any>, Record<string, unknown>, number, number][] = [
    [life, { speed: 'normal' }, 500, 15],
    [life, { speed: 'lively' }, 250, 15],
    [nixie, { showSeconds: true }, 1000, 10],
    [binary, { showSeconds: true }, 1000, 15],
    [hourglass, {}, 1000, 15],
    [words, {}, 60_000, 30],
  ];
  for (const [w, options, step, limit] of limits)
    for (const size of [{ w: 320, h: 320 }, { w: 480, h: 480 }, { w: 1920, h: 140 }]) {
      const ms = cost(w, size, options, step);
      rows.push(`${w.id} ${JSON.stringify(options)} ${size.w}x${size.h}: ${ms.toFixed(2)} ms`);
      assert.ok(ms < limit, `${w.id} ${size.w}x${size.h}: ${ms.toFixed(1)} ms`);
    }
  console.log(rows.join('\n'));
});

test('the Life interlude plays: the time forms and every frame is cheap', async () => {
  const theme = THEMES[0]!;
  const player = await lifeInterlude.prepare({
    ...createBaseContext({ now: NOW, locale: 'en' }),
    options: { seconds: 8, timeFormat: '24h' }, width: 480, height: 128, seed: 42, theme, canvas: { createCanvas, loadImage }, sources: {},
  } as never);
  assert.ok(player);
  assert.equal(player!.frames, 64);
  const c = createCanvas(480, 128);
  const g = c.getContext('2d');
  let worst = 0;
  const lit: number[] = [];
  for (let i = 0; i < player!.frames; i++) {
    const t0 = performance.now();
    await player!.draw(g as never, i);
    worst = Math.max(worst, performance.now() - t0);
    const px = g.getImageData(0, 0, 480, 128).data;
    let bright = 0;
    for (let k = 0; k < px.length; k += 4) if (px[k]! + px[k + 1]! + px[k + 2]! > 600) bright++;
    lit.push(bright);
  }
  // Bright (ink) cells only while the digits are formed.
  assert.equal(lit[2], 0);
  assert.ok(lit[40]! > 500, `digits at frame 40: ${lit[40]}`);
  assert.ok(worst < 40, `worst frame ${worst.toFixed(1)} ms`);
});
