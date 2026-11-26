/**
 * `clocks/hourglass`: the working day as an hourglass. The sand starts
 * falling when the day starts and the top is empty when it ends; before it
 * the hourglass waits full, after it the sand is all down, and on a day off
 * it lies on its side. The time left in words beside it.
 */
import { defineWidget, t, type Graphics } from '@kiosko/sdk';
import { clamp, clipped, hash, MIN_PX, mixHex, rgba, type Ctx } from './common.ts';
import { dayState, type DayState } from './hourglass.ts';
import { fill, L } from './i18n.ts';

const options = t.object({
  falling: t.boolean({
    default: true,
    label: L('Falling grains', 'Granos cayendo', 'Fallende Körner', '沙粒下落', '沙粒下落'),
    help: L('The stream of sand moves while the day runs (a repaint a second); off, it repaints once a minute.', 'El chorro de arena se mueve mientras corre la jornada (un repintado por segundo); sin ello, repinta una vez por minuto.', 'Der Sandstrahl bewegt sich, solange der Tag läuft (einmal pro Sekunde neu gezeichnet); aus: einmal pro Minute.', '工作时沙流会动（每秒重绘一次）；关闭后每分钟重绘一次。', '工作時沙流會動（每秒重繪一次）；關閉後每分鐘重繪一次。'),
  }),
  showText: t.boolean({ default: true, label: L('Time left in words', 'El tiempo que queda, en texto', 'Restzeit als Text', '用文字显示剩余时间', '用文字顯示剩餘時間') }),
});

type Opts = { falling: boolean; showText: boolean };

const LEFT_UNTIL = L('left · until {t}', 'quedan · hasta las {t}', 'übrig · bis {t}', '剩余 · {t} 下班', '剩餘 · {t} 下班');
const STARTS = L('the day starts', 'empieza la jornada', 'beginnt der Arbeitstag', '开始上班', '開始上班');
const IN = L('in {d}', 'dentro de {d}', 'in {d}', '{d}后', '{d}後');
const DONE = L('Done for today', 'Jornada hecha', 'Feierabend', '今天下班了', '今天下班了');
const HOLIDAY = L('Holiday', 'Festivo', 'Feiertag', '节假日', '節假日');
const DAY_OFF = L('Day off', 'Día libre', 'Frei', '休息日', '休息日');
const NEXT = L('next: {when}', 'la próxima: {when}', 'weiter: {when}', '下次：{when}', '下次：{when}');
const TOMORROW = L('tomorrow {t}', 'mañana a las {t}', 'morgen {t}', '明天 {t}', '明天 {t}');

const dayNumber = (at: number) => {
  const d = new Date(at);
  return Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86_400_000);
};

/** "9:00", "tomorrow 9:00", "Mon 9:00". */
export function whenText(ctx: Pick<Ctx, 'now' | 'fmt' | 't' | 'locale'>, at: number): string {
  const days = dayNumber(at) - dayNumber(ctx.now);
  const time = ctx.fmt.time(at);
  if (days <= 0) return time;
  if (days === 1) return fill(ctx.t(TOMORROW), { t: time });
  const wd = new Intl.DateTimeFormat(ctx.locale, { weekday: 'short' }).format(at);
  return `${wd} ${time}`;
}

/** What to say: a big line and the smaller ones under it. */
export function textsOf(ctx: Ctx, s: DayState): { main: string; sub: string[] } {
  const next = s.next !== undefined ? fill(ctx.t(NEXT), { when: whenText(ctx, s.next) }) : '';
  if (s.phase === 'working') return { main: ctx.fmt.duration(s.leftMs ?? 0, { round: 'up' }), sub: [fill(ctx.t(LEFT_UNTIL), { t: ctx.fmt.time(s.end!) })] };
  if (s.phase === 'before') return { main: ctx.fmt.time(s.start!), sub: [ctx.t(STARTS), fill(ctx.t(IN), { d: ctx.fmt.duration(s.start! - ctx.now, { round: 'up' }) })] };
  if (s.phase === 'after') return { main: ctx.t(DONE), sub: next ? [next] : [] };
  return { main: ctx.t(s.holiday ? HOLIDAY : DAY_OFF), sub: next ? [next] : [] };
}

// ── The hourglass ──────────────────────────────────────────────────────────
interface Geo {
  W: number;
  H: number;
  cx: number;
  mid: number;
  plate: number;
  top: number;
  bottom: number;
  bw: number;
  nw: number;
  /** Half-width of the glass at each sampled height of the top bulb, from the top down to the neck. */
  samples: { y: number; hw: number }[];
}

function bez(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function geometry(W: number, H: number): Geo {
  const plate = H * 0.065;
  const top = plate;
  const bottom = H - plate;
  const mid = H / 2;
  const cx = W / 2;
  const bw = W * 0.37;
  const nw = Math.max(1, W * 0.03);
  const bulbH = mid - top;
  const P = [
    [cx + bw * 0.9, top],
    [cx + bw * 1.16, top + bulbH * 0.62],
    [cx + nw * 1.6, mid - bulbH * 0.32],
    [cx + nw, mid],
  ] as const;
  const samples: { y: number; hw: number }[] = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    samples.push({ y: bez(P[0][1], P[1][1], P[2][1], P[3][1], t), hw: bez(P[0][0], P[1][0], P[2][0], P[3][0], t) - cx });
  }
  return { W, H, cx, mid, plate, top, bottom, bw, nw, samples };
}

/** The right half of the top bulb, from the top to the neck, as a path continuing the current one. */
function bulbPath(g: Graphics, geo: Geo, x0: number, y0: number, flipY: boolean): void {
  const { cx, mid, top, bw, nw } = geo;
  const bulbH = mid - top;
  const Y = (y: number) => y0 + (flipY ? geo.H - y : y);
  const X = (x: number) => x0 + x;
  const mirror = (x: number) => 2 * cx - x;
  g.moveTo(X(mirror(cx + bw * 0.9)), Y(top));
  g.lineTo(X(cx + bw * 0.9), Y(top));
  g.bezierCurveTo(X(cx + bw * 1.16), Y(top + bulbH * 0.62), X(cx + nw * 1.6), Y(mid - bulbH * 0.32), X(cx + nw), Y(mid));
  g.lineTo(X(mirror(cx + nw)), Y(mid));
  g.bezierCurveTo(X(mirror(cx + nw * 1.6)), Y(mid - bulbH * 0.32), X(mirror(cx + bw * 1.16)), Y(top + bulbH * 0.62), X(mirror(cx + bw * 0.9)), Y(top));
  g.closePath();
}

/** The area of the top bulb between height `y` and the neck. */
function areaBelow(geo: Geo, y: number): number {
  let a = 0;
  const s = geo.samples;
  for (let i = 1; i < s.length; i++) {
    const y0 = Math.max(y, s[i - 1]!.y);
    const y1 = s[i]!.y;
    if (y1 <= y0) continue;
    a += (y1 - y0) * (s[i - 1]!.hw + s[i]!.hw);
  }
  return a;
}

/** The height in the top bulb down to which `share` of the full load fills it from its wide end (for the pile, mirrored). */
export function levelFromWide(geo: Geo, share: number): number {
  const top = geo.top + (geo.mid - geo.top) * 0.14;
  const cap = areaBelow(geo, top);
  const want = clamp(share, 0, 1) * cap;
  const above = (y: number) => areaBelow(geo, geo.top) - areaBelow(geo, y);
  let lo = geo.top;
  let hi = geo.mid;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (above(m) < want) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** The height of sand in a bulb holding `share` of what the full one holds (measured from its narrow end). */
export function levelFor(geo: Geo, share: number): number {
  const cap = areaBelow(geo, geo.top + (geo.mid - geo.top) * 0.14);
  const want = clamp(share, 0, 1) * cap;
  let lo = geo.top;
  let hi = geo.mid;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (areaBelow(geo, m) > want) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

function sandFill(ctx: Ctx, g: Graphics, y0: number, y1: number): CanvasGradient | string {
  const c = ctx.theme.colors;
  const grad = g.createLinearGradient(0, y0, 0, y1);
  grad.addColorStop(0, mixHex(c.warn, '#ffffff', 0.18));
  grad.addColorStop(1, mixHex(c.warn, c.bg, 0.35));
  return grad as unknown as CanvasGradient;
}

type CanvasGradient = ReturnType<Graphics['createLinearGradient']>;

function paintUpright(g: Graphics, ctx: Ctx, o: Opts, s: DayState, x0: number, y0: number, W: number, H: number): void {
  const geo = geometry(W, H);
  const c = ctx.theme.colors;
  const { cx, mid, bottom } = geo;
  const left = 1 - s.fraction;
  const running = s.phase === 'working';
  // Sand on top: from its level down to the neck, with a dip where it drains.
  if (left > 0.001) {
    const lvl = levelFor(geo, left);
    g.save();
    g.beginPath();
    bulbPath(g, geo, x0, y0, false);
    g.clip();
    const dip = running ? (mid - lvl) * 0.12 : 0;
    g.beginPath();
    g.moveTo(x0, y0 + lvl);
    g.quadraticCurveTo(x0 + cx, y0 + lvl + dip * 2, x0 + W, y0 + lvl);
    g.lineTo(x0 + W, y0 + mid);
    g.lineTo(x0, y0 + mid);
    g.closePath();
    g.fillStyle = sandFill(ctx, g, y0 + lvl, y0 + mid);
    g.fill();
    g.restore();
  }
  // The pile below: a mound growing from the bottom.
  let pileTop = bottom;
  if (s.fraction > 0.001) {
    const y = H - levelFromWide(geo, s.fraction);
    const mound = Math.min((mid - geo.top) * 0.22, (bottom - y) * 0.9 + 2);
    pileTop = y - mound * 0.6;
    g.save();
    g.beginPath();
    bulbPath(g, geo, x0, y0, true);
    g.clip();
    g.beginPath();
    g.moveTo(x0, y0 + y + mound * 0.45);
    g.quadraticCurveTo(x0 + cx, y0 + y - mound * 1.25, x0 + W, y0 + y + mound * 0.45);
    g.lineTo(x0 + W, y0 + H);
    g.lineTo(x0, y0 + H);
    g.closePath();
    g.fillStyle = sandFill(ctx, g, y0 + pileTop, y0 + bottom);
    g.fill();
    g.restore();
  }
  // The stream through the neck, and a few grains in it.
  if (running && left > 0.001) {
    g.fillStyle = mixHex(c.warn, '#ffffff', 0.1);
    const sw = Math.max(1, geo.nw * 0.8);
    g.fillRect(x0 + cx - sw / 2, y0 + mid - 1, sw, pileTop - mid + 1);
    if (o.falling) {
      const sec = Math.floor(ctx.now / 1000);
      const r = Math.max(0.8, geo.nw * 0.55);
      for (let i = 0; i < 4; i++) {
        const k = hash(sec, i) / 4294967296;
        const gy = mid + (pileTop - mid) * k;
        g.beginPath();
        g.arc(x0 + cx + (k - 0.5) * sw * 1.4, y0 + gy, r, 0, Math.PI * 2);
        g.fillStyle = mixHex(c.warn, '#ffffff', 0.45);
        g.fill();
      }
    }
  }
  paintGlass(g, ctx, geo, x0, y0);
}

/** The glass, the frame's plates and pillars, drawn over the sand. */
function paintGlass(g: Graphics, ctx: Ctx, geo: Geo, x0: number, y0: number): void {
  const c = ctx.theme.colors;
  const { W, H, plate } = geo;
  const lw = Math.max(1, W * 0.025);
  g.save();
  g.beginPath();
  bulbPath(g, geo, x0, y0, false);
  bulbPath(g, geo, x0, y0, true);
  g.fillStyle = rgba(c.ink, 0.05);
  g.fill();
  g.lineWidth = lw;
  g.strokeStyle = rgba(c.ink, 0.45);
  g.stroke();
  // A gleam down the left of each bulb.
  g.strokeStyle = rgba('#ffffff', 0.14);
  g.lineWidth = Math.max(1, W * 0.03);
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x0 + geo.cx - geo.bw * 0.78, y0 + geo.top + (geo.mid - geo.top) * 0.2);
  g.quadraticCurveTo(x0 + geo.cx - geo.bw * 0.86, y0 + geo.top + (geo.mid - geo.top) * 0.45, x0 + geo.cx - geo.bw * 0.6, y0 + geo.top + (geo.mid - geo.top) * 0.66);
  g.moveTo(x0 + geo.cx - geo.bw * 0.6, y0 + H - geo.top - (geo.mid - geo.top) * 0.66);
  g.quadraticCurveTo(x0 + geo.cx - geo.bw * 0.86, y0 + H - geo.top - (geo.mid - geo.top) * 0.45, x0 + geo.cx - geo.bw * 0.78, y0 + H - geo.top - (geo.mid - geo.top) * 0.2);
  g.stroke();
  // Pillars and plates.
  const wood = mixHex(c.inkDim, c.warn, 0.25);
  g.fillStyle = rgba(wood, 0.8);
  const pw = Math.max(1.5, W * 0.035);
  g.fillRect(x0 + W * 0.05, y0 + plate, pw, H - plate * 2);
  g.fillRect(x0 + W * 0.95 - pw, y0 + plate, pw, H - plate * 2);
  for (const py of [0, H - plate]) {
    const grad = g.createLinearGradient(0, y0 + py, 0, y0 + py + plate);
    grad.addColorStop(0, mixHex(wood, '#ffffff', 0.15));
    grad.addColorStop(1, mixHex(wood, c.bg, 0.3));
    g.fillStyle = grad;
    g.beginPath();
    g.roundRect(x0, y0 + py, W, plate, plate * 0.35);
    g.fill();
  }
  g.restore();
}

/** On a day off: lying on its side, the sand settled in the bulb it was in. */
function paintLying(g: Graphics, ctx: Ctx, cx: number, cy: number, W: number, H: number): void {
  const geo = geometry(W, H);
  const turn = () => {
    g.translate(cx, cy);
    g.rotate(-Math.PI / 2);
    g.translate(-W / 2, -H / 2);
  };
  // The (former) top bulb, now on the left: its path is built turned, the sand filled upright.
  g.save();
  turn();
  g.beginPath();
  bulbPath(g, geo, 0, 0, false);
  g.restore();
  g.save();
  g.clip();
  const sandTop = cy + W * 0.02;
  g.fillStyle = sandFill(ctx, g, sandTop, cy + W / 2);
  g.beginPath();
  g.moveTo(cx - H / 2, sandTop + W * 0.03);
  g.quadraticCurveTo(cx - H / 4, sandTop - W * 0.06, cx, sandTop + W * 0.05);
  g.lineTo(cx, cy + W);
  g.lineTo(cx - H / 2, cy + W);
  g.closePath();
  g.fill();
  g.restore();
  g.save();
  turn();
  paintGlass(g, ctx, geo, 0, 0);
  g.restore();
}

/** Fits the texts in `w` × `h`: the main line as big as it goes, the rest smaller. */
function paintTexts(g: Graphics, ctx: Ctx, texts: { main: string; sub: string[] }, x: number, y: number, w: number, h: number, align: 'left' | 'center'): void {
  const { kit, theme } = ctx;
  const c = theme.colors;
  const fBig = (size: number) => ({ size, family: theme.fonts.sansBold });
  let big = clamp(Math.floor(Math.min(h * 0.5, 96)), MIN_PX, 96);
  while (big > MIN_PX && kit.measureTracked(g, texts.main, fBig(big)) > w) big--;
  const small = clamp(Math.round(big * 0.42), MIN_PX, 26);
  const fSmall = { size: small, family: theme.fonts.sans, color: c.inkDim, ...(align === 'center' ? { align: 'center' as const } : {}) };
  const room = Math.floor((h - big * 1.15) / (small * 1.35));
  // A line too long for the width is split at its " · ", when there are lines to spare.
  const lines: string[] = [];
  for (const s of texts.sub) {
    if (kit.measureTracked(g, s, fSmall) <= w) lines.push(s);
    else if (s.includes(' · ')) lines.push(...s.split(' · '));
    else lines.push(...kit.wrapLines(g, s, w, 2, { ...fSmall, size: Math.max(MIN_PX, Math.round(small * 0.85)) }));
  }
  const subs = (lines.length <= room ? lines : texts.sub).slice(0, Math.max(0, room));
  const block = big * 1.05 + subs.length * small * 1.35;
  let yy = y + (h - block) / 2 + big * 0.86;
  const ax = align === 'center' ? x + w / 2 : x;
  kit.drawTracked(g, kit.truncate(g, texts.main, w, fBig(big)), ax, yy, { ...fBig(big), color: c.ink, ...(align === 'center' ? { align: 'center' as const } : {}) });
  yy += big * 0.2;
  for (const s of subs) {
    yy += small * 1.35;
    // Smaller rather than cut, down to the smallest readable size.
    let size = small;
    while (size > MIN_PX && kit.measureTracked(g, s, { ...fSmall, size }) > w) size--;
    const f = { ...fSmall, size };
    kit.drawTracked(g, kit.truncate(g, s, w, f), ax, yy - small * 0.25, f);
  }
}

/** A thin bar of the day, start to end, on a long strip. */
function paintBar(g: Graphics, ctx: Ctx, s: DayState, x: number, y: number, w: number, h: number): void {
  const { kit, theme } = ctx;
  const c = theme.colors;
  const bh = clamp(h * 0.12, 4, 12);
  const ls = clamp(Math.round(h * 0.13), MIN_PX, 18);
  const label = ls + 2 <= h * 0.3 && s.start !== undefined;
  const by = y + (h - bh - (label ? ls * 1.6 : 0)) / 2;
  g.fillStyle = rgba(c.inkFaint, 0.5);
  g.beginPath();
  g.roundRect(x, by, w, bh, bh / 2);
  g.fill();
  if (s.fraction > 0) {
    g.fillStyle = c.warn;
    g.beginPath();
    g.roundRect(x, by, Math.max(bh, w * s.fraction), bh, bh / 2);
    g.fill();
  }
  if (label) {
    const f = { size: ls, family: theme.fonts.sans, color: c.inkDim };
    kit.drawTracked(g, ctx.fmt.time(s.start!), x, by + bh + ls * 1.3, f);
    kit.drawTracked(g, ctx.fmt.time(s.end!), x + w, by + bh + ls * 1.3, { ...f, align: 'right' });
  }
}

function render(g: Graphics, ctx: Ctx): void {
  const o = ctx.options as Opts;
  const { box } = ctx;
  const s = dayState(ctx.workday, ctx.now);
  const texts = textsOf(ctx, s);
  const lying = s.phase === 'off';
  const paintGlassAt = (cx: number, cy: number, slot: number) => {
    const H = slot * 0.94;
    const W = H / 1.55;
    if (lying) paintLying(g, ctx, cx, cy + (slot - W) * 0.3, W, H);
    else paintUpright(g, ctx, o, s, cx - W / 2, cy - H / 2, W, H);
  };
  if (!o.showText) return paintGlassAt(box.x + box.w / 2, box.y + box.h / 2, Math.min(box.h, box.w * 1.4));
  const side = box.w >= box.h * 1.15;
  if (side) {
    const slot = Math.min(box.h, box.w * 0.38);
    const sw = lying ? slot : slot * 0.75;
    paintGlassAt(box.x + sw / 2, box.y + box.h / 2, slot);
    const tx = box.x + sw + Math.max(6, slot * 0.1);
    let tw = box.x + box.w - tx;
    // A long strip: the day as a bar after the words.
    if (box.w > box.h * 5 && s.start !== undefined && s.phase !== 'off') {
      const textW = Math.min(tw * 0.45, box.h * 4.5);
      paintBar(g, ctx, s, tx + textW + box.h * 0.3, box.y, tw - textW - box.h * 0.3, box.h);
      tw = textW;
    }
    return paintTexts(g, ctx, texts, tx, box.y, tw, box.h, 'left');
  }
  const slot = Math.min(box.w * 1.1, box.h * 0.62);
  paintGlassAt(box.x + box.w / 2, box.y + slot / 2, slot);
  paintTexts(g, ctx, texts, box.x, box.y + slot + 4, box.w, box.h - slot - 4, 'center');
}

export const hourglass = defineWidget({
  id: 'hourglass',
  name: L('Workday hourglass', 'Reloj de arena de la jornada', 'Sanduhr des Arbeitstags', '工作日沙漏', '工作日沙漏'),
  description: L(
    'Your working day as an hourglass: the sand falls from when the day starts to when it ends, with the time left beside it. Before work it waits full, after work the sand is all down, and on a day off it lies on its side with when the next day starts. From your working week in Settings (days, hours and holidays).',
    'Tu jornada como un reloj de arena: la arena cae desde que empieza hasta que acaba, con el tiempo que queda al lado. Antes de empezar espera lleno, al acabar la arena está toda abajo y en un día libre descansa tumbado, con cuándo empieza la siguiente. Según tu semana laboral de Ajustes (días, horas y festivos).',
    'Dein Arbeitstag als Sanduhr: Der Sand fällt von Arbeitsbeginn bis Feierabend, die Restzeit daneben. Vor der Arbeit wartet sie voll, danach ist aller Sand unten, und an einem freien Tag liegt sie auf der Seite, mit dem nächsten Arbeitsbeginn. Nach deiner Arbeitswoche aus den Einstellungen (Tage, Zeiten und Feiertage).',
    '把工作日变成沙漏：沙子从上班开始落下，到下班时漏完，旁边显示剩余时间。上班前沙漏是满的，下班后沙子全部落下，休息日沙漏横躺休息，并显示下次上班时间。按照设置中的工作周（工作日、时间和节假日）。',
    '把工作日變成沙漏：沙子從上班開始落下，到下班時漏完，旁邊顯示剩餘時間。上班前沙漏是滿的，下班後沙子全部落下，休息日沙漏橫躺休息，並顯示下次上班時間。依照設定中的工作週（工作日、時間和假日）。',
  ),
  icon: 'hourglass',
  category: 'productivity',
  tags: ['clock', 'time', 'work', 'hourglass', 'workday'],
  size: { min: { w: 100, h: 40 }, preferred: { w: 320, h: 200 } },
  options,
  // Nothing to fetch: it paints the time.
  demo: () => ({}),
  redraw: ({ options: o, workday, now }) => (o.falling && dayState(workday, now).phase === 'working' ? 'second' : 'minute'),
  render(g, ctx) {
    clipped(g, ctx.box, () => render(g, ctx));
  },
});
