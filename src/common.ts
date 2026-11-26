/** What the clocks share: the time they show, a few options and drawing helpers. */
import { t, usesHour12, type Graphics, type RenderContext } from '@kiosko/sdk';
import { L } from './i18n.ts';

/** The smallest text drawn, in px of the box: readable on a panel across the desk. */
export const MIN_PX = 11;

export type Ctx = RenderContext<any, any>;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/**
 * `now` moved so that this computer's local clock reads what a clock in
 * `timeZone` reads (the same as Kiosko's own clock widget): every clock here
 * reads local hours and minutes from it. Empty or unknown zone: `now`.
 */
export function wallClock(now: number, timeZone: string): number {
  const zone = timeZone.trim();
  if (!zone) return now;
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(now);
    const n = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    return new Date(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second'), ((now % 1000) + 1000) % 1000).getTime();
  } catch {
    return now;
  }
}

/** Hours, minutes and seconds on the wall clock. */
export interface Hms {
  h: number;
  m: number;
  s: number;
}

export function hmsOf(at: number): Hms {
  const d = new Date(at);
  return { h: d.getHours(), m: d.getMinutes(), s: d.getSeconds() };
}

export const timeZoneOption = t.string({
  placeholder: 'America/New_York',
  label: L('Time zone', 'Zona horaria', 'Zeitzone', '时区', '時區'),
  help: L(
    "Empty: this computer's. A zone name (Europe/London, Asia/Tokyo) makes it the clock of another office; give the widget a title.",
    'Vacía: la de este ordenador. Con el nombre de una zona (Europe/London, Asia/Tokyo) es el reloj de otra oficina; ponle un título al widget.',
    'Leer: die dieses Computers. Ein Zonenname (Europe/London, Asia/Tokyo) macht sie zur Uhr eines anderen Büros; gib dem Widget einen Titel.',
    '留空：使用这台电脑的时区。填写时区名称（Europe/London、Asia/Tokyo）就成了另一个办公室的时钟；记得给小组件加个标题。',
    '留空：使用這台電腦的時區。填入時區名稱（Europe/London、Asia/Tokyo）就成了另一間辦公室的時鐘；記得幫小工具加上標題。',
  ),
});

export const timeFormatOption = t.enum(['inherit', '24h', '12h'] as const, {
  label: L('Time format', 'Formato de hora', 'Zeitformat', '时间格式', '時間格式'),
  labels: {
    inherit: L('As in Settings', 'Como en Ajustes', 'Wie in den Einstellungen', '跟随设置', '依照設定'),
    '24h': L('24 hours', '24 horas', '24 Stunden', '24 小时制', '24 小時制'),
    '12h': L('12 hours', '12 horas', '12 Stunden', '12 小时制', '12 小時制'),
  },
});

/** Whether this widget shows a 12-hour clock: its own option, or Settings. */
export function hour12Of(ctx: Pick<Ctx, 'fmt' | 'locale'>, format: string | undefined): boolean {
  if (format === '12h') return true;
  if (format === '24h') return false;
  return ctx.fmt?.hour12 ?? usesHour12(ctx.locale);
}

/** Paints inside the box only, whatever happens (glows spill otherwise). */
export function clipped(g: Graphics, box: { x: number; y: number; w: number; h: number }, paint: () => void): void {
  g.save();
  g.beginPath();
  g.rect(box.x, box.y, box.w, box.h);
  g.clip();
  try {
    paint();
  } finally {
    g.restore();
  }
}

/** `#rrggbb` → [r, g, b]. */
export function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

export function rgba(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** Between two colours, `t` of the way from `a` to `b`. */
export function mixHex(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  const c = x.map((v, i) => Math.round(v + (y[i]! - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Relative luminance, 0 (black) to 1 (white): to tell a light theme. */
export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export const isLight = (ctx: Pick<Ctx, 'theme'>): boolean => luminance(ctx.theme.colors.bg) > 0.4;

/** A small seeded generator (mulberry32): the same seed, the same numbers. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** A deterministic 32-bit hash of integers. */
export function hash(...n: number[]): number {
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
