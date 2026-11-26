/**
 * `clocks/words`: the time in words. On a square tile, a board of letters
 * where the words of the time light up among the dim ones; on a strip or a
 * small tile, the sentence itself. Four dots count the minutes past the five.
 */
import { defineWidget, t, type Graphics } from '@kiosko/sdk';
import { clamp, clipped, hmsOf, hour12Of, MIN_PX, rgba, timeFormatOption, timeZoneOption, wallClock, type Ctx } from './common.ts';
import { L } from './i18n.ts';
import { GRIDS, lightCells, phrase, WORD_LANGS, type Lang, type Phrase } from './words.ts';

const options = t.object({
  mode: t.enum(['auto', 'grid', 'sentence'] as const, {
    label: L('Look', 'Aspecto', 'Aussehen', '样式', '樣式'),
    labels: {
      auto: L('By the tile’s shape', 'Según la forma de la tesela', 'Je nach Kachelform', '按格子形状', '依格子形狀'),
      grid: L('Board of letters', 'Tablero de letras', 'Buchstabenfeld', '字格', '字格'),
      sentence: L('Sentence', 'Frase', 'Satz', '句子', '句子'),
    },
    help: L(
      'The board needs a squarish tile with room for its letters; elsewhere the sentence is used.',
      'El tablero necesita una tesela más o menos cuadrada con sitio para sus letras; si no, se usa la frase.',
      'Das Feld braucht eine annähernd quadratische Kachel mit Platz für die Buchstaben; sonst wird der Satz gezeigt.',
      '字格需要接近正方形、放得下字的格子；否则显示句子。',
      '字格需要接近正方形、放得下字的格子；否則顯示句子。',
    ),
  }),
  language: t.enum(['auto', ...WORD_LANGS] as const, {
    label: L('Language', 'Idioma', 'Sprache', '语言', '語言'),
    labels: {
      auto: L('The panel’s', 'La del panel', 'Die des Panels', '跟随面板', '依照面板'),
      en: L('English', 'Inglés', 'Englisch', '英语', '英語'),
      es: L('Spanish', 'Español', 'Spanisch', '西班牙语', '西班牙語'),
      de: L('German', 'Alemán', 'Deutsch', '德语', '德語'),
      'zh-Hans': L('Simplified Chinese', 'Chino simplificado', 'Vereinfachtes Chinesisch', '简体中文', '簡體中文'),
      'zh-Hant': L('Traditional Chinese', 'Chino tradicional', 'Traditionelles Chinesisch', '繁体中文', '繁體中文'),
    },
  }),
  showDots: t.boolean({ default: true, label: L('Dots for the minutes in between', 'Puntos para los minutos sueltos', 'Punkte für die Minuten dazwischen', '用圆点表示零散分钟', '用圓點表示零散分鐘') }),
  showDayPart: t.boolean({
    default: true,
    label: L('Say the part of the day', 'Decir la parte del día', 'Tageszeit nennen', '显示时段', '顯示時段'),
    help: L('"in the afternoon" under the sentence, when there is room.', '«de la tarde» bajo la frase, si cabe.', '„nachmittags“ unter dem Satz, wenn Platz ist.', '在句子中显示“上午”“下午”（12 小时制时）。', '在句子中顯示「上午」「下午」（12 小時制時）。'),
  }),
  dialect: t.enum(['standard', 'east'] as const, {
    label: L('German quarters', 'Cuartos en alemán', 'Viertelstunden auf Deutsch', '德语的刻钟说法', '德語的刻鐘說法'),
    labels: {
      standard: L('Viertel nach drei', 'Viertel nach drei', 'Viertel nach drei', 'Viertel nach drei', 'Viertel nach drei'),
      east: L('viertel vier (regional)', 'viertel vier (regional)', 'viertel vier (regional)', 'viertel vier（地区说法）', 'viertel vier（地區說法）'),
    },
  }),
  timeFormat: { ...timeFormatOption, help: L('Only changes Chinese (下午三点 or 十五点): English, Spanish and German say the hour on 12 hours, with the part of the day.', 'Solo cambia el chino (下午三点 o 十五点): en inglés, español y alemán la hora se dice en 12 horas, con la parte del día.', 'Ändert nur das Chinesische (下午三点 oder 十五点): Englisch, Spanisch und Deutsch sagen die Stunde auf 12 Stunden, mit der Tageszeit.', '只影响中文（下午三点或十五点）：英语、西班牙语和德语按 12 小时说，并附带时段。', '只影響中文（下午三點或十五點）：英語、西班牙語和德語按 12 小時說，並附帶時段。') },
  color: t.enum(['accent', 'ink'] as const, {
    label: L('Lit words', 'Palabras encendidas', 'Leuchtende Wörter', '点亮的字', '點亮的字'),
    labels: { accent: L('Accent', 'Acento', 'Akzent', '强调色', '強調色'), ink: L('Text', 'Texto', 'Text', '文字', '文字') },
  }),
  timeZone: timeZoneOption,
});

type Opts = { mode: 'auto' | 'grid' | 'sentence'; language: 'auto' | Lang; showDots: boolean; showDayPart: boolean; dialect: 'standard' | 'east'; timeFormat: string; color: 'accent' | 'ink'; timeZone: string };

const isCjk = (lang: Lang) => lang.startsWith('zh');

export function langOf(ctx: Pick<Ctx, 'pickLanguage'>, o: Pick<Opts, 'language'>): Lang {
  return o.language !== 'auto' ? o.language : (ctx.pickLanguage(WORD_LANGS) as Lang);
}

export function phraseOf(ctx: Ctx, o: Opts): { lang: Lang; p: Phrase } {
  const lang = langOf(ctx, o);
  const { h, m } = hmsOf(wallClock(ctx.now, o.timeZone ?? ''));
  return { lang, p: phrase(lang, h, m, { hour12: hour12Of(ctx, o.timeFormat), dialect: o.dialect }) };
}

function litColor(ctx: Ctx, o: Opts): string {
  return o.color === 'ink' ? ctx.theme.colors.ink : ctx.theme.colors.accent;
}

/** Four dots, `lit` of them on; in a row centred on `cx`, or at the corners of `corners`. */
function drawDots(g: Graphics, ctx: Ctx, o: Opts, lit: number, at: { row?: { cx: number; cy: number; r: number }; corners?: { x: number; y: number; w: number; h: number; r: number } }): void {
  const c = ctx.theme.colors;
  const pts: [number, number, number][] = [];
  if (at.row) for (let i = 0; i < 4; i++) pts.push([at.row.cx + (i - 1.5) * at.row.r * 3.2, at.row.cy, at.row.r]);
  if (at.corners) {
    const { x, y, w, h, r } = at.corners;
    pts.push([x, y, r], [x + w, y, r], [x + w, y + h, r], [x, y + h, r]);
  }
  pts.forEach(([x, y, r], i) => {
    const on = i < lit;
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    if (on) {
      g.shadowColor = rgba(litColor(ctx, o), 0.8);
      g.shadowBlur = r * 3;
    }
    g.fillStyle = on ? litColor(ctx, o) : c.inkFaint;
    g.globalAlpha = on ? 1 : 0.55;
    g.fill();
    g.restore();
  });
}

/** Cells of frame around the board, for the corner dots. */
const FRAME = 0.8;

/** Cell size of the board in `w` × `h`, with half a cell of frame for the corner dots. */
function gridCell(lang: Lang, w: number, h: number): number {
  const gr = GRIDS[lang];
  return Math.min(w / (gr.rows[0]!.length + FRAME), h / (gr.rows.length + FRAME));
}

const letterRatio = (lang: Lang) => (isCjk(lang) ? 0.72 : 0.66);

/** The board: dim letters, the time's words lit with a glow. */
function drawGrid(g: Graphics, ctx: Ctx, o: Opts, lang: Lang, p: Phrase, x: number, y: number, w: number, h: number): void {
  const gr = GRIDS[lang];
  const cols = gr.rows[0]!.length;
  const rows = gr.rows.length;
  const cell = gridCell(lang, w, h);
  const gw = cell * (cols + FRAME);
  const gh = cell * (rows + FRAME);
  const ox = x + (w - gw) / 2 + (cell * FRAME) / 2;
  const oy = y + (h - gh) / 2 + (cell * FRAME) / 2;
  const lit = new Set(lightCells(gr, p.tokens) ?? []);
  const size = Math.max(MIN_PX, Math.round(cell * letterRatio(lang)));
  const family = isCjk(lang) ? ctx.theme.fonts.sans : ctx.theme.fonts.sansBold;
  const { kit } = ctx;
  const c = ctx.theme.colors;
  const on = litColor(ctx, o);
  const base = size * (isCjk(lang) ? 0.38 : 0.36);
  // Dim letters first, then the lit ones with their glow, then once more crisp on top.
  const dim = { size, family, color: c.inkFaint, align: 'center' as const };
  gr.rows.forEach((row, r) =>
    row.forEach((ch, col) => {
      if (!lit.has(r * cols + col)) kit.drawTracked(g, ch, ox + (col + 0.5) * cell, oy + (r + 0.5) * cell + base, dim);
    }),
  );
  const bright = { size, family, color: on, align: 'center' as const };
  g.save();
  g.shadowColor = rgba(on, 0.85);
  g.shadowBlur = Math.max(4, size * 0.7);
  for (const i of lit) kit.drawTracked(g, gr.rows[Math.floor(i / cols)]![i % cols]!, ox + ((i % cols) + 0.5) * cell, oy + (Math.floor(i / cols) + 0.5) * cell + base, bright);
  g.restore();
  for (const i of lit) kit.drawTracked(g, gr.rows[Math.floor(i / cols)]![i % cols]!, ox + ((i % cols) + 0.5) * cell, oy + (Math.floor(i / cols) + 0.5) * cell + base, bright);
  if (o.showDots) drawDots(g, ctx, o, p.extra, { corners: { x: ox - cell * 0.12, y: oy - cell * 0.12, w: cols * cell + cell * 0.24, h: rows * cell + cell * 0.24, r: clamp(cell * 0.08, 1.5, 7) } });
}

interface Word {
  text: string;
  color: string;
}

/** The sentence's words with their colours: the hour stands out, "it's" steps back. */
function wordsOf(ctx: Ctx, o: Opts, lang: Lang, p: Phrase): Word[] {
  const c = ctx.theme.colors;
  const out: Word[] = [];
  const toks = isCjk(lang) ? p.tokens.filter((x) => x.k !== 'pre') : p.tokens;
  for (const tok of toks) {
    const color = tok.k === 'pre' ? c.inkDim : tok.k === 'h' ? litColor(ctx, o) : c.ink;
    // Chinese has no spaces: every character may start a line, but the words stay whole where they fit.
    if (isCjk(lang)) out.push({ text: tok.w, color });
    else for (const w of tok.w.split(' ')) out.push({ text: w, color });
  }
  if (!isCjk(lang) && out[0]) out[0] = { ...out[0], text: out[0].text.charAt(0).toUpperCase() + out[0].text.slice(1) };
  return out;
}

interface Layout {
  size: number;
  lines: Word[][];
  widths: number[];
}

/** The biggest size at which the words wrap into `w` × `h` in at most `maxLines` lines. */
function fitWords(g: Graphics, ctx: Ctx, words: Word[], cjk: boolean, w: number, h: number, maxLines: number, family: string, lead: number): Layout | null {
  const { kit } = ctx;
  const gap = (s: number) => (cjk ? 0 : kit.measureTracked(g, ' ', { size: s, family }));
  const wrap = (s: number): Layout | null => {
    const lines: Word[][] = [[]];
    const widths = [0];
    for (const wd of words) {
      const ww = kit.measureTracked(g, wd.text, { size: s, family });
      const li = lines.length - 1;
      const add = lines[li]!.length ? gap(s) + ww : ww;
      if (widths[li]! + add <= w || !lines[li]!.length) {
        if (ww > w) return null;
        lines[li]!.push(wd);
        widths[li]! += add;
      } else {
        lines.push([wd]);
        widths.push(ww);
      }
    }
    if (lines.length > maxLines || lines.length * s * lead > h) return null;
    return { size: s, lines, widths };
  };
  let lo = MIN_PX;
  let hi = Math.max(MIN_PX, Math.floor(Math.min(h / lead, 220)));
  let best = wrap(lo);
  if (!best) return null;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const r = wrap(mid);
    if (r) {
      best = r;
      lo = mid;
    } else hi = mid - 1;
  }
  return best;
}

/** The sentence, as big as it fits, with the part of the day and the dots under it (or the dots beside it on a thin strip). */
function drawSentence(g: Graphics, ctx: Ctx, o: Opts, lang: Lang, p: Phrase, x: number, y: number, w: number, h: number): void {
  const { kit, theme } = ctx;
  const c = theme.colors;
  const cjk = isCjk(lang);
  const family = theme.fonts.sansBold;
  const words = wordsOf(ctx, o, lang, p);
  const part = o.showDayPart && p.part ? p.part : '';
  let lead = 1.18;
  let best: (Layout & { side: boolean }) | null = null;
  // On a very thin strip, tighter lines before giving up.
  for (const l of [1.18, 0.98]) {
    lead = l;
    // Below the text: the part of the day and the dots, sized from the text.
    const under = (s: number) => (part ? Math.max(MIN_PX, Math.round(s * 0.42)) * 1.5 : 0) + (o.showDots ? clamp(s * 0.08, 2, 7) * 4 : 0);
    for (const maxLines of [1, 2, 3, 4]) {
      // Shrink the room for the text until what goes under it fits too.
      let room = h;
      for (let i = 0; i < 12; i++) {
        const r = fitWords(g, ctx, words, cjk, w, room, maxLines, family, lead);
        if (!r) break;
        if (r.lines.length * r.size * lead + under(r.size) <= h) {
          if (!best || r.size > best.size) best = { ...r, side: false };
          break;
        }
        room = h - under(r.size) - 1;
      }
    }
    // On a thin strip, the dots go beside the text instead, and the part of the day is left out if it doesn't fit.
    if (o.showDots) {
      const dotsW = clamp(h * 0.12, 2, 7) * 2 * 2.2 + 8;
      const r = fitWords(g, ctx, words, cjk, w - dotsW, h, 1, family, lead);
      if (r && (!best || r.size > best.size * 1.15)) best = { ...r, side: true };
    }

    if (best) break;
  }
  if (!best) {
    // Too small for anything: as much of the sentence as fits, at the smallest size.
    const f = { size: MIN_PX, family, color: c.ink };
    kit.drawTracked(g, kit.truncate(g, words.map((x) => x.text).join(cjk ? '' : ' '), w, f), x, y + h / 2 + MIN_PX * 0.36, f);
    return;
  }
  const s = best.size;
  const partSize = Math.max(MIN_PX, Math.round(s * 0.42));
  const showPart = !!part && !best.side && best.lines.length * s * lead + partSize * 1.5 + (o.showDots ? clamp(s * 0.08, 2, 7) * 4 : 0) <= h;
  const dotR = best.side ? clamp(h * 0.12, 2, 7) : clamp(s * 0.08, 2, 7);
  const textH = best.lines.length * s * lead;
  const block = textH + (showPart ? partSize * 1.5 : 0) + (o.showDots && !best.side ? dotR * 4 : 0);
  const textW = Math.max(...best.widths);
  const sideW = best.side ? dotR * 2 * 2.2 + 8 : 0;
  let yy = y + (h - block) / 2;
  const left = x + (w - textW - sideW) / 2;
  const space = cjk ? 0 : kit.measureTracked(g, ' ', { size: s, family });
  best.lines.forEach((line, i) => {
    yy += s * lead;
    let xx = left + (textW - best!.widths[i]!) / 2;
    for (const wd of line) {
      xx += kit.drawTracked(g, wd.text, xx, yy - s * (lead - 1) - s * 0.06, { size: s, family, color: wd.color }) + space;
    }
  });
  if (showPart) {
    yy += partSize * 1.5;
    kit.drawTracked(g, part, x + w / 2, yy - partSize * 0.35, { size: partSize, family: theme.fonts.sans, color: c.inkDim, align: 'center' });
  }
  if (o.showDots) {
    if (best.side) {
      // A 2×2 square of dots after the text, centred on its lines.
      const cx = left + textW + 8 + dotR * 2.2;
      const cy = y + h / 2;
      drawDots(g, ctx, o, p.extra, { corners: { x: cx - dotR * 1.1, y: cy - dotR * 1.1, w: dotR * 2.2, h: dotR * 2.2, r: dotR } });
    } else drawDots(g, ctx, o, p.extra, { row: { cx: x + w / 2, cy: yy + dotR * 2.2, r: dotR } });
  }
}

/** Whether the board's letters are big enough to read in `w` × `h`. */
export function gridFits(lang: Lang, w: number, h: number): boolean {
  return gridCell(lang, w, h) * letterRatio(lang) >= (isCjk(lang) ? 14 : 12.5);
}

function render(g: Graphics, ctx: Ctx): void {
  const o = ctx.options as Opts;
  const { box } = ctx;
  const { lang, p } = phraseOf(ctx, o);
  const mode = o.mode === 'auto' ? (gridFits(lang, box.w, box.h) && box.w <= box.h * 2.4 && box.h <= box.w * 1.6 ? 'grid' : 'sentence') : o.mode;
  if (mode === 'sentence' || !gridFits(lang, Math.min(box.w, box.h * 1.2), box.h)) return drawSentence(g, ctx, o, lang, p, box.x, box.y, box.w, box.h);
  // A wide tile: the board on the left, the sentence beside it.
  const side = box.w >= box.h * 1.75;
  if (side) {
    const bw = Math.min(box.w * 0.55, box.h * 1.1);
    drawGrid(g, ctx, o, lang, p, box.x, box.y, bw, box.h);
    const gap = box.h * 0.08;
    return drawSentence(g, ctx, { ...o, showDots: false }, lang, p, box.x + bw + gap, box.y, box.w - bw - gap, box.h);
  }
  drawGrid(g, ctx, o, lang, p, box.x, box.y, box.w, box.h);
}

export const words = defineWidget({
  id: 'words',
  name: L('Word clock', 'Reloj de palabras', 'Wortuhr', '文字时钟', '文字時鐘'),
  description: L(
    'The time in words, the way it is said: "It\'s quarter past three", «Son las tres y cuarto», „Es ist Viertel nach drei“, 三点十五分. On a squarish tile, a board of letters where the words light up among the dim ones; on a strip, the sentence itself. Rounded to five minutes, with dots for the minutes in between.',
    'La hora en palabras, como se dice: «Son las tres y cuarto», "It\'s quarter past three", „Es ist Viertel nach drei“, 三点十五分. En una tesela cuadrada, un tablero de letras donde se encienden las palabras entre las apagadas; en una tira, la frase. Redondeada a cinco minutos, con puntos para los minutos sueltos.',
    'Die Uhrzeit in Worten, wie man sie sagt: „Es ist Viertel nach drei“, "It\'s quarter past three", «Son las tres y cuarto», 三点十五分. Auf einer quadratischen Kachel ein Buchstabenfeld, in dem die Wörter zwischen den dunklen aufleuchten; auf einem Streifen der Satz selbst. Auf fünf Minuten gerundet, mit Punkten für die Minuten dazwischen.',
    '用文字说出时间：三点十五分、"It\'s quarter past three"、«Son las tres y cuarto»、„Es ist Viertel nach drei“。在方形格子里是一块字格，表示时间的字在暗字中亮起；在长条上直接显示句子。按五分钟取整，零散的分钟用圆点表示。',
    '用文字說出時間：三點十五分、"It\'s quarter past three"、«Son las tres y cuarto»、„Es ist Viertel nach drei“。在方形格子裡是一塊字格，表示時間的字在暗字中亮起；在長條上直接顯示句子。按五分鐘取整，零散的分鐘用圓點表示。',
  ),
  icon: 'type',
  category: 'time',
  tags: ['clock', 'time', 'words', 'word clock'],
  size: { min: { w: 120, h: 30 }, preferred: { w: 320, h: 320 } },
  options,
  // Nothing to fetch: it paints the time.
  demo: () => ({}),
  redraw: 'minute',
  render(g, ctx) {
    clipped(g, ctx.box, () => render(g, ctx));
  },
});
