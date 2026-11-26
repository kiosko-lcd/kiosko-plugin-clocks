/**
 * `clocks/binary`: the time as lights. BCD, a column of bits per digit
 * (the classic binary clock), or true binary, a row of bits each for the
 * hours, the minutes and the seconds.
 */
import { createFormatters, defineWidget, t, type Graphics } from '@kiosko/sdk';
import { bcd, binaryRows } from './binary.ts';
import { clamp, clipped, hmsOf, hour12Of, MIN_PX, rgba, timeFormatOption, timeZoneOption, wallClock, type Ctx } from './common.ts';
import { L } from './i18n.ts';

const options = t.object({
  style: t.enum(['bcd', 'binary'] as const, {
    label: L('Encoding', 'Codificación', 'Kodierung', '编码', '編碼'),
    labels: {
      bcd: L('BCD: a column per digit', 'BCD: una columna por cifra', 'BCD: eine Spalte je Ziffer', 'BCD：每位数字一列', 'BCD：每位數字一欄'),
      binary: L('Binary: a row per unit', 'Binario: una fila por unidad', 'Binär: eine Zeile je Einheit', '二进制：每个单位一行', '二進位：每個單位一列'),
    },
  }),
  showSeconds: t.boolean({ label: L('Seconds', 'Segundos', 'Sekunden', '秒', '秒'), help: L('Repaints every second.', 'Repinta cada segundo.', 'Zeichnet jede Sekunde neu.', '每秒重绘一次。', '每秒重繪一次。') }),
  showDigits: t.boolean({ default: true, label: L('Show the digits too', 'Mostrar también las cifras', 'Auch die Ziffern zeigen', '同时显示数字', '同時顯示數字'), help: L('For when the bits are still new to you.', 'Para cuando los bits aún no te salen solos.', 'Solange die Bits noch nicht von allein gehen.', '在还不熟悉二进制时帮你对照。', '在還不熟悉二進位時幫你對照。') }),
  shape: t.enum(['round', 'square'] as const, {
    label: L('Lights', 'Luces', 'Lichter', '灯的形状', '燈的形狀'),
    labels: { round: L('Round', 'Redondas', 'Rund', '圆形', '圓形'), square: L('Square', 'Cuadradas', 'Eckig', '方形', '方形') },
  }),
  timeFormat: timeFormatOption,
  timeZone: timeZoneOption,
});

type Opts = { style: 'bcd' | 'binary'; showSeconds: boolean; showDigits: boolean; shape: 'round' | 'square'; timeFormat: string; timeZone: string };

function light(g: Graphics, ctx: Ctx, o: Opts, cx: number, cy: number, r: number, on: boolean): void {
  const c = ctx.theme.colors;
  g.save();
  g.beginPath();
  if (o.shape === 'square') g.roundRect(cx - r, cy - r, r * 2, r * 2, r * 0.3);
  else g.arc(cx, cy, r, 0, Math.PI * 2);
  if (on) {
    g.shadowColor = rgba(c.accent, 0.7);
    g.shadowBlur = r * 1.2;
    const grad = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, c.accent);
    grad.addColorStop(1, c.accent);
    g.fillStyle = grad;
    g.fill();
  } else {
    g.fillStyle = rgba(c.inkFaint, 0.35);
    g.fill();
    g.lineWidth = Math.max(1, r * 0.12);
    g.strokeStyle = rgba(c.inkFaint, 0.8);
    g.stroke();
  }
  g.restore();
}

/** "PM", "下午": the mark of a 12-hour clock, apart from the digits. */
function ampmOf(ctx: Ctx, at: number): string {
  const f = createFormatters({ locale: ctx.locale, timeFormat: '12h', now: at });
  const full = f.time(at);
  return full.replace(f.time(at, { ampm: false }), '').trim();
}

/**
 * BCD in whichever arrangement gives the biggest lights: columns with the
 * digits under them (the classic), columns with the time written beside
 * them (a strip), or a row per digit (a tall tile).
 */
function renderBcd(g: Graphics, ctx: Ctx, o: Opts, at: number, hour12: boolean): void {
  const { box, kit, theme } = ctx;
  const c = theme.colors;
  const { h, m, s } = hmsOf(at);
  const cols = bcd(h, m, o.showSeconds ? s : null, hour12);
  const n = cols.length;
  const groups = n + (n / 2 - 1) * 0.6;
  const timeText = `${cols[0]!.digit}${cols[1]!.digit}:${cols[2]!.digit}${cols[3]!.digit}${o.showSeconds ? `:${cols[4]!.digit}${cols[5]!.digit}` : ''}`;
  const mono = theme.fonts.monoBold;
  // Width of the time beside the lights, in cells, at 1.5 cells high.
  const besideW = (kit.measureTracked(g, timeText, { size: 100, family: mono }) / 100) * 1.5 + 0.9;
  const cands: { kind: 'under' | 'beside' | 'rows' | 'plain'; cell: number; uw: number; uh: number }[] = [];
  const add = (kind: 'under' | 'beside' | 'rows' | 'plain', uw: number, uh: number, textAt: number) => {
    const cell = Math.min(box.w / uw, box.h / uh);
    if (kind === 'plain' || cell * textAt >= MIN_PX) cands.push({ kind, cell, uw, uh });
  };
  if (o.showDigits) {
    add('under', groups + 1, 5.1, 0.42);
    add('beside', groups + besideW, 4, 1.0);
    add('rows', 5.4, groups, 0.55);
  }
  add('plain', groups, 4, 0);
  add('rows', 4, groups, 0);
  // Without the digits the lights could be bigger: only worth it when much bigger.
  const score = (x: (typeof cands)[number]) => x.cell * (o.showDigits && (x.kind === 'plain' || x.uw === 4) ? 0.7 : 1);
  const best = cands.reduce((a, b) => (score(b) > score(a) * 1.05 ? b : a));
  const cell = best.cell;
  const x0 = box.x + (box.w - cell * best.uw) / 2;
  const y0 = box.y + (box.h - cell * best.uh) / 2;
  const r = cell * 0.36;
  const dim = { family: theme.fonts.mono, color: c.inkFaint };
  if (best.kind === 'rows') {
    // A row per digit, 8 4 2 1 from the left, the digit after it.
    cols.forEach((col, i) => {
      const cy = y0 + (i + Math.floor(i / 2) * 0.6 + 0.5) * cell;
      for (let b = 0; b < 4; b++) {
        const bit = 3 - b;
        if (bit >= col.bits) continue;
        light(g, ctx, o, x0 + (b + 0.5) * cell, cy, r, col.value[col.bits - 1 - bit] === 1);
      }
      if (best.uw > 4) {
        const fs = Math.max(MIN_PX, Math.round(cell * 0.55));
        kit.drawTracked(g, String(col.digit), x0 + 4.4 * cell, cy + fs * 0.36, { size: fs, family: mono, color: c.inkDim });
      }
    });
    return;
  }
  const lx = x0 + (best.kind === 'under' ? cell : 0);
  cols.forEach((col, i) => {
    const cx = lx + (i + Math.floor(i / 2) * 0.6 + 0.5) * cell;
    for (let b = 0; b < 4; b++) {
      const bit = 3 - b;
      if (bit >= col.bits) continue;
      light(g, ctx, o, cx, y0 + (b + 0.5) * cell, r, col.value[col.bits - 1 - bit] === 1);
    }
    if (best.kind === 'under') kit.drawTracked(g, String(col.digit), cx, y0 + 4 * cell + cell * 0.8, { size: Math.max(MIN_PX, Math.round(cell * 0.5)), family: mono, color: c.inkDim, align: 'center' });
  });
  if (best.kind === 'under') {
    const ws = Math.max(MIN_PX, Math.round(cell * 0.42));
    [8, 4, 2, 1].forEach((v, b) => kit.drawTracked(g, String(v), lx - cell * 0.3, y0 + (b + 0.5) * cell + ws * 0.36, { ...dim, size: ws, align: 'right' }));
    const pm = hour12 ? ampmOf(ctx, at) : '';
    const pf = { size: Math.max(MIN_PX, Math.round(cell * 0.38)), family: theme.fonts.sans, color: c.inkFaint, align: 'right' as const };
    if (pm && lx - cell * 0.3 - kit.measureTracked(g, pm, pf) >= box.x) kit.drawTracked(g, pm, lx - cell * 0.3, y0 + 4 * cell + cell * 0.8, pf);
  }
  if (best.kind === 'beside') {
    const fs = Math.round(cell * 1.5);
    const tx = lx + groups * cell + cell * 0.9;
    kit.drawTracked(g, timeText, tx, y0 + 2 * cell + fs * 0.36, { size: fs, family: mono, color: c.inkDim });
    if (hour12) kit.drawTracked(g, ampmOf(ctx, at), tx, y0 + 2 * cell + fs * 0.36 + Math.max(MIN_PX, cell * 0.5) * 1.3, { size: Math.max(MIN_PX, Math.round(cell * 0.5)), family: theme.fonts.sans, color: c.inkFaint });
  }
}

function renderBinary(g: Graphics, ctx: Ctx, o: Opts, at: number, hour12: boolean): void {
  const { box, kit, theme } = ctx;
  const c = theme.colors;
  const { h, m, s } = hmsOf(at);
  const rows = binaryRows(h, m, o.showSeconds ? s : null, hour12);
  const n = rows.length;
  const mono = theme.fonts.monoBold;
  // Lying: a row per unit, weights over the columns, the value after each row. Standing (a tall
  // tile): a column per unit, 32 at the top, the value under each column.
  const valueW = (cell: number) => kit.measureTracked(g, '00', { size: Math.max(MIN_PX, Math.round(cell * 0.55)), family: mono }) / cell + 0.5;
  const lyingCell = (withText: boolean) => Math.min(box.w / (6 + (withText ? 1.9 : 0)), box.h / (n + (withText ? 0.9 : 0)));
  const standingCell = (withText: boolean) => Math.min(box.w / (n + (withText ? 1 : 0)), box.h / (6 + (withText ? 1.1 : 0)));
  const text = (cell: number) => o.showDigits && cell * 0.42 >= MIN_PX;
  const lc = lyingCell(o.showDigits && text(lyingCell(true)));
  const sc = standingCell(o.showDigits && text(standingCell(true)));
  const standing = sc > lc * 1.1;
  const pm = hour12 ? ampmOf(ctx, at) : '';
  if (standing) {
    const withText = o.showDigits && text(standingCell(true));
    const cell = standingCell(withText);
    const x0 = box.x + (box.w - cell * (n + (withText ? 1 : 0))) / 2 + (withText ? cell : 0);
    const y0 = box.y + (box.h - cell * (6 + (withText ? 1.1 : 0))) / 2;
    const r = cell * 0.36;
    if (withText) {
      const ws = Math.max(MIN_PX, Math.round(cell * 0.38));
      [32, 16, 8, 4, 2, 1].forEach((v, i) => kit.drawTracked(g, String(v), x0 - cell * 0.3, y0 + (i + 0.5) * cell + ws * 0.36, { size: ws, family: theme.fonts.mono, color: c.inkFaint, align: 'right' }));
    }
    rows.forEach((row, j) => {
      const cx = x0 + (j + 0.5) * cell;
      row.bits.forEach((bit, i) => light(g, ctx, o, cx, y0 + (6 - row.bits.length + i + 0.5) * cell, r, bit === 1));
      if (withText) {
        const fs = Math.max(MIN_PX, Math.round(cell * 0.5));
        kit.drawTracked(g, String(row.value).padStart(2, '0'), cx, y0 + 6 * cell + cell * 0.8, { size: fs, family: mono, color: c.inkDim, align: 'center' });
      }
    });
    if (withText && pm && x0 - cell * 0.3 - kit.measureTracked(g, pm, { size: Math.max(MIN_PX, Math.round(cell * 0.36)), family: theme.fonts.sans }) >= box.x) kit.drawTracked(g, pm, x0 - cell * 0.3, y0 + 6 * cell + cell * 0.8, { size: Math.max(MIN_PX, Math.round(cell * 0.36)), family: theme.fonts.sans, color: c.inkFaint, align: 'right' });
    return;
  }
  const withText = o.showDigits && text(lyingCell(true));
  const cell = lyingCell(withText);
  const totalW = cell * 6 + (withText ? valueW(cell) * cell : 0);
  const totalH = cell * (n + (withText ? 0.9 : 0));
  const x0 = box.x + (box.w - totalW) / 2;
  const y0 = box.y + (box.h - totalH) / 2 + (withText ? cell * 0.9 : 0);
  const r = cell * 0.36;
  if (withText) {
    const ws = Math.max(MIN_PX, Math.round(cell * 0.38));
    [32, 16, 8, 4, 2, 1].forEach((v, i) => kit.drawTracked(g, String(v), x0 + (i + 0.5) * cell, y0 - cell * 0.25, { size: ws, family: theme.fonts.mono, color: c.inkFaint, align: 'center' }));
  }
  rows.forEach((row, j) => {
    const cy = y0 + (j + 0.5) * cell;
    row.bits.forEach((bit, i) => light(g, ctx, o, x0 + (6 - row.bits.length + i + 0.5) * cell, cy, r, bit === 1));
    if (!withText) return;
    const fs = Math.max(MIN_PX, Math.round(cell * 0.55));
    const w = kit.drawTracked(g, String(row.value).padStart(2, '0'), x0 + 6 * cell + cell * 0.5, cy + fs * 0.36, { size: fs, family: mono, color: c.inkDim });
    // AM/PM beside the hours, where there is room for it.
    if (j === 0 && pm) {
      const ms = Math.max(MIN_PX, Math.round(cell * 0.32));
      const px = x0 + 6 * cell + cell * 0.5 + w + ms * 0.4;
      if (px + kit.measureTracked(g, pm, { size: ms, family: theme.fonts.sans }) <= box.x + box.w) kit.drawTracked(g, pm, px, cy + fs * 0.36, { size: ms, family: theme.fonts.sans, color: c.inkFaint });
    }
  });
}

export const binary = defineWidget({
  id: 'binary',
  name: L('Binary clock', 'Reloj binario', 'Binäruhr', '二进制时钟', '二進位時鐘'),
  description: L(
    'The time as lights: BCD, a column of bits for each digit like the classic binary clock, or true binary, a row each for the hours, the minutes and the seconds. With the digits beside them while you learn to read it.',
    'La hora en luces: BCD, una columna de bits por cifra como el reloj binario clásico, o binario de verdad, una fila para las horas, otra para los minutos y otra para los segundos. Con las cifras al lado mientras aprendes a leerlo.',
    'Die Uhrzeit als Lichter: BCD, eine Bitspalte je Ziffer wie bei der klassischen Binäruhr, oder echt binär, je eine Zeile für Stunden, Minuten und Sekunden. Mit den Ziffern daneben, solange du das Lesen lernst.',
    '用灯光表示时间：BCD 每位数字一列，就像经典的二进制时钟；或真正的二进制，时、分、秒各一行。学会读之前，旁边会显示数字。',
    '用燈光表示時間：BCD 每位數字一欄，就像經典的二進位時鐘；或真正的二進位，時、分、秒各一列。學會讀之前，旁邊會顯示數字。',
  ),
  icon: 'binary',
  category: 'time',
  tags: ['clock', 'time', 'binary', 'bcd'],
  size: { min: { w: 100, h: 40 }, preferred: { w: 320, h: 240 } },
  options,
  redraw: ({ options: o }) => (o.showSeconds ? 'second' : 'minute'),
  render(g, ctx) {
    const o = ctx.options as Opts;
    const at = wallClock(ctx.now, o.timeZone ?? '');
    const hour12 = hour12Of(ctx, o.timeFormat);
    clipped(g, ctx.box, () => (o.style === 'binary' ? renderBinary(g, ctx, o, at, hour12) : renderBcd(g, ctx, o, at, hour12)));
  },
  demo: () => ({ options: { showSeconds: true } }),
});
