/**
 * `clocks/nixie`: the time on Nixie tubes, warm orange digits behind glass
 * with neon bulbs for the colons. Now and then a tube flickers, and at the
 * top of every hour all the tubes run through their digits, as real Nixie
 * clocks do to keep their cathodes from wearing.
 */
import { defineWidget, t, type AnimationFrame, type Graphics } from '@kiosko/sdk';
import { clipped, hash, hmsOf, hour12Of, timeFormatOption, timeZoneOption, wallClock, type Ctx } from './common.ts';
import { L } from './i18n.ts';
import { glowOf, spritesFor } from './nixie.ts';

const options = t.object({
  showSeconds: t.boolean({ label: L('Seconds', 'Segundos', 'Sekunden', '秒', '秒'), help: L('Two more tubes; repaints every second.', 'Dos tubos más; repinta cada segundo.', 'Zwei Röhren mehr; zeichnet jede Sekunde neu.', '多两个管；每秒重绘一次。', '多兩個管；每秒重繪一次。') }),
  flicker: t.boolean({ default: true, label: L('Flicker now and then', 'Parpadeo de vez en cuando', 'Ab und zu flackern', '偶尔闪烁', '偶爾閃爍'), help: L('A tube flickers for a moment every minute or so, like an old one.', 'Un tubo parpadea un instante cada minuto o así, como uno viejo.', 'Etwa jede Minute flackert eine Röhre kurz, wie eine alte.', '大约每分钟有一个管闪一下，像老管子一样。', '大約每分鐘有一個管閃一下，像老管子一樣。') }),
  cycle: t.boolean({ default: true, label: L('Run the digits on the hour', 'Recorrer las cifras a cada hora', 'Zur vollen Stunde alle Ziffern durchlaufen', '整点时轮转所有数字', '整點時輪轉所有數字'), help: L('As real Nixie clocks do, to keep every cathode alive.', 'Como hacen los relojes Nixie de verdad, para que no se gaste ningún cátodo.', 'Wie echte Nixie-Uhren, damit keine Kathode verschleißt.', '真正的辉光管时钟也这样做，让每个阴极都保持活性。', '真正的輝光管時鐘也這樣做，讓每個陰極都保持活性。') }),
  glow: t.enum(['neon', 'theme'] as const, {
    label: L('Glow', 'Brillo', 'Leuchten', '辉光颜色', '輝光顏色'),
    labels: { neon: L('Neon orange', 'Naranja neón', 'Neonorange', '霓虹橙', '霓虹橙'), theme: L('Theme accent', 'Acento del tema', 'Akzent des Themas', '主题强调色', '主題強調色') },
  }),
  timeFormat: timeFormatOption,
  timeZone: timeZoneOption,
});

type Opts = { showSeconds: boolean; flicker: boolean; cycle: boolean; glow: 'neon' | 'theme'; timeFormat: string; timeZone: string };

/** The digits per group: [[1,5],[4,2]]; a blank first tube (null) for 1-9 on a 12-hour clock. */
export function groupsOf(at: number, seconds: boolean, hour12: boolean): (number | null)[][] {
  const { h, m, s } = hmsOf(at);
  const hh = hour12 ? h % 12 || 12 : h;
  const out: (number | null)[][] = [
    [hour12 && hh < 10 ? null : Math.floor(hh / 10), hh % 10],
    [Math.floor(m / 10), m % 10],
  ];
  if (seconds) out.push([Math.floor(s / 10), s % 10]);
  return out;
}

const ASPECT = 1.85;

interface Place {
  x: number;
  y: number;
}

/** Where each tube and each colon goes: in one row, or one group per row on a tall tile. */
export function layout(box: { x: number; y: number; w: number; h: number }, groups: number) {
  const n = groups * 2;
  const gap = 0.07;
  const colon = 0.42;
  // One row.
  const rowW = n + (n - groups) * gap + (groups - 1) * colon;
  const twRow = Math.min(box.w / rowW, box.h / ASPECT);
  // A group per row.
  const vgap = 0.1;
  const twCol = Math.min(box.w / (2 + gap), box.h / (groups * ASPECT + (groups - 1) * vgap * ASPECT));
  const stacked = twCol > twRow * 1.15;
  const tw = Math.max(4, Math.floor(stacked ? twCol : twRow));
  const th = Math.max(8, Math.floor(tw * ASPECT));
  const tubes: Place[] = [];
  const colons: Place[] = [];
  if (!stacked) {
    const w = tw * rowW;
    let x = box.x + (box.w - w) / 2;
    const y = box.y + (box.h - th) / 2;
    for (let gi = 0; gi < groups; gi++) {
      if (gi) {
        colons.push({ x: x + (tw * colon) / 2, y: y + th * 0.44 });
        x += tw * colon;
      }
      tubes.push({ x, y });
      x += tw * (1 + gap);
      tubes.push({ x, y });
      x += tw;
    }
  } else {
    const w = tw * (2 + gap);
    const hh = groups * th + (groups - 1) * th * vgap;
    const x = box.x + (box.w - w) / 2;
    for (let gi = 0; gi < groups; gi++) {
      const y = box.y + (box.h - hh) / 2 + gi * th * (1 + vgap);
      tubes.push({ x, y }, { x: x + tw * (1 + gap), y });
    }
  }
  return { tw, th, tubes, colons, stacked };
}

/** How bright a flickering tube is at frame `i` of `frames` (1 at both ends). */
export function flickerAt(seed: number, i: number, frames: number): number {
  if (i <= 0 || i >= frames - 1) return 1;
  const r = hash(seed, i) / 4294967296;
  return r < 0.35 ? 0.15 + r : 0.75 + r * 0.25;
}

/** The digit tube `j` shows at frame `i` of the hourly run: every digit in turn, settling from the left. */
export function cycleDigit(real: number | null, j: number, i: number, frames: number): number | null {
  if (i <= 0 || i >= frames - 1) return real;
  const settle = frames - 1 - (6 - j) * 2;
  if (i >= settle) return real;
  return ((real ?? 0) + i + j * 3) % 10;
}

function paint(g: Graphics, ctx: Ctx, o: Opts, anim: AnimationFrame | undefined): void {
  const { box } = ctx;
  const at = wallClock(ctx.now, o.timeZone ?? '');
  const groups = groupsOf(at, o.showSeconds, hour12Of(ctx, o.timeFormat));
  const L0 = layout(box, groups.length);
  const glow = glowOf(o.glow === 'theme' ? ctx.theme.colors.accent : null);
  const sp = spritesFor(ctx.canvas, L0.tw, L0.th, glow);
  const digits = groups.flat();
  const plan = anim?.plan;
  const params = (plan?.params ?? {}) as { tube?: number; seed?: number };
  digits.forEach((d0, j) => {
    const p = L0.tubes[j]!;
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    g.drawImage(sp.tube, x, y);
    let d = d0;
    let alpha = 1;
    if (plan?.id === 'cycle') d = cycleDigit(d0, j, anim!.i, plan.frames);
    if (plan?.id === 'flicker' && params.tube === j) alpha = flickerAt(params.seed ?? 1, anim!.i, plan.frames);
    if (d === null) return;
    g.save();
    g.globalAlpha = alpha;
    g.drawImage(sp.digits[d]!, x, y);
    g.restore();
  });
  for (const c of L0.colons) {
    const bw = sp.bulb.width;
    const bh = sp.bulb.height;
    g.drawImage(sp.bulb, Math.round(c.x - bw / 2), Math.round(c.y - L0.th * 0.13 - bh / 2));
    g.drawImage(sp.bulb, Math.round(c.x - bw / 2), Math.round(c.y + L0.th * 0.13 - bh / 2));
  }
}

/** The hour each tile last ran its digits, so it runs once per hour. */
const cycled = new Map<string, number>();

export const nixie = defineWidget({
  id: 'nixie',
  name: L('Nixie tubes', 'Tubos Nixie', 'Nixie-Röhren', '辉光管时钟', '輝光管時鐘'),
  description: L(
    'The time on Nixie tubes: warm orange digits behind glass, with the unlit cathodes showing faintly and neon bulbs for the colons. Now and then a tube flickers, and on the hour every tube runs through its digits, as real Nixie clocks do. Drawn, not photographed.',
    'La hora en tubos Nixie: cifras de un naranja cálido tras el cristal, con los cátodos apagados apenas visibles y bombillas de neón como dos puntos. De vez en cuando un tubo parpadea, y a cada hora todos recorren sus cifras, como los relojes Nixie de verdad. Dibujado, no fotografiado.',
    'Die Uhrzeit auf Nixie-Röhren: warm orange Ziffern hinter Glas, die dunklen Kathoden schwach sichtbar, Neonlämpchen als Doppelpunkte. Ab und zu flackert eine Röhre, und zur vollen Stunde laufen alle Röhren ihre Ziffern durch, wie bei echten Nixie-Uhren. Gezeichnet, nicht fotografiert.',
    '辉光管上的时间：玻璃后温暖的橙色数字，未点亮的阴极隐约可见，冒号是两个氖灯泡。偶尔会有一个管闪烁，整点时所有管轮转一遍数字，就像真正的辉光管时钟。全部为程序绘制，并非照片。',
    '輝光管上的時間：玻璃後溫暖的橙色數字，未點亮的陰極隱約可見，冒號是兩個氖燈泡。偶爾會有一個管閃爍，整點時所有管輪轉一遍數字，就像真正的輝光管時鐘。全部為程式繪製，並非照片。',
  ),
  icon: 'flame',
  category: 'time',
  tags: ['clock', 'time', 'nixie', 'retro'],
  chrome: 'bare',
  size: { min: { w: 100, h: 40 }, preferred: { w: 480, h: 200 } },
  options,
  redraw: ({ options: o }) => (o.showSeconds ? 'second' : 'minute'),
  // Nothing to fetch: it paints the time.
  demo: () => ({}),
  animationGap: { minMs: 25_000, maxMs: 70_000 },
  animation({ options: o, now, box, rnd }) {
    const at = wallClock(now, o.timeZone ?? '');
    const { m } = hmsOf(at);
    const hourKey = Math.floor(at / 3_600_000);
    const key = `${box.x},${box.y},${box.w},${box.h}`;
    if (o.cycle && m === 0 && cycled.get(key) !== hourKey) {
      cycled.set(key, hourKey);
      return { id: 'cycle', frames: 26, fps: 12, interruptible: false };
    }
    if (!o.flicker || rnd() < 0.4) return null;
    const tubes = (o.showSeconds ? 6 : 4);
    return { id: 'flicker', frames: 8, fps: 12, params: { tube: Math.floor(rnd() * tubes), seed: Math.floor(rnd() * 1e9) } };
  },
  render(g, ctx) {
    clipped(g, ctx.box, () => paint(g, ctx, ctx.options as Opts, ctx.anim));
  },
});
