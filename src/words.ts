/**
 * The time in words, the way people say it: «Son las tres y cuarto», "It's
 * quarter past three", „Es ist Viertel nach drei“, 三点十五分. Rounded down
 * to five minutes like every word clock; the minutes in between are the
 * dots (`extra`, 0-4).
 *
 * Each phrase is also a list of tokens, the words to light on the letter
 * grid (see `GRIDS`): which section of the grid each one lives in, so a
 * minute "five" never lights the hour "five".
 */

export type Lang = 'en' | 'es' | 'de' | 'zh-Hans' | 'zh-Hant';
export const WORD_LANGS: readonly Lang[] = ['en', 'es', 'de', 'zh-Hans', 'zh-Hant'];

/** Where on the grid a word is looked for: before the minutes, the minutes, past/to, half, the hour, after it, the part of the day. */
export type Kind = 'pre' | 'm' | 'conn' | 'half' | 'h' | 'post' | 'part';

export interface Token {
  k: Kind;
  /** The words as spelt on the grid, upper case, each in one row (in Chinese, one character each). */
  g: string[];
  /** As written in the sentence. */
  w: string;
}

export interface Phrase {
  tokens: Token[];
  /** The sentence: "It's quarter past three". */
  text: string;
  /** The part of the day, to say under it ("in the afternoon"); Chinese says it in the sentence. */
  part?: string;
  /** Minutes past the five shown: the dots, 0-4. */
  extra: number;
}

export interface PhraseOptions {
  /** Chinese: 下午三点 (12 h) or 十五点 (24 h). The other languages say the hour the way it's spoken, on 12 hours, and the part of the day apart. */
  hour12?: boolean;
  /** German: `east` says "viertel vier" and "dreiviertel vier" for quarter past three and quarter to four. */
  dialect?: 'standard' | 'east';
}

const t = (k: Kind, g: string | string[], w: string): Token => ({ k, g: Array.isArray(g) ? g : [g], w });

// ── English ────────────────────────────────────────────────────────────────
const EN_H = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
const EN_M: Record<number, [string[], string]> = { 5: [['FIVE'], 'five'], 10: [['TEN'], 'ten'], 15: [['QUARTER'], 'quarter'], 20: [['TWENTY'], 'twenty'], 25: [['TWENTY', 'FIVE'], 'twenty-five'], 30: [['HALF'], 'half'] };

function enHour(h: number): Token {
  const n = ((h % 24) + 24) % 24;
  if (n === 0) return t('h', 'MIDNIGHT', 'midnight');
  if (n === 12) return t('h', 'NOON', 'noon');
  const w = EN_H[n % 12]!;
  return t('h', w.toUpperCase(), w);
}

function enPart(h: number): string {
  const n = ((h % 24) + 24) % 24;
  return n >= 5 && n < 12 ? 'in the morning' : n >= 12 && n < 18 ? 'in the afternoon' : n >= 18 && n < 22 ? 'in the evening' : 'at night';
}

function english(h: number, m5: number): { tokens: Token[]; part?: string } {
  const pre = t('pre', ['IT', 'IS'], "It's");
  const H = m5 > 30 ? h + 1 : h;
  const hour = enHour(H);
  const plain = hour.w !== 'noon' && hour.w !== 'midnight';
  const part = plain ? enPart(H) : undefined;
  if (m5 === 0) return { tokens: plain ? [pre, hour, t('post', 'OCLOCK', "o'clock")] : [pre, hour], ...(part ? { part } : {}) };
  const [g, w] = EN_M[m5 > 30 ? 60 - m5 : m5]!;
  return { tokens: [pre, t('m', g, w), t('conn', m5 > 30 ? 'TO' : 'PAST', m5 > 30 ? 'to' : 'past'), hour], ...(part ? { part } : {}) };
}

// ── Spanish ────────────────────────────────────────────────────────────────
const ES_H = ['doce', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once'];
const ES_M: Record<number, [string, string]> = { 5: ['CINCO', 'cinco'], 10: ['DIEZ', 'diez'], 15: ['CUARTO', 'cuarto'], 20: ['VEINTE', 'veinte'], 25: ['VEINTICINCO', 'veinticinco'], 30: ['MEDIA', 'media'] };

function esPart(H: number): string {
  const n = ((H % 24) + 24) % 24;
  return n >= 1 && n < 6 ? 'de la madrugada' : n >= 6 && n < 12 ? 'de la mañana' : n >= 12 && n < 14 ? 'del mediodía' : n >= 14 && n < 21 ? 'de la tarde' : 'de la noche';
}

function spanish(h: number, m5: number): { tokens: Token[]; part?: string } {
  if (m5 === 0 && (h === 0 || h === 12)) return { tokens: [t('pre', 'ES', 'es'), h === 0 ? t('h', 'MEDIANOCHE', 'medianoche') : t('h', 'MEDIODÍA', 'mediodía')] };
  const H = m5 > 30 ? h + 1 : h;
  const w = ES_H[((H % 12) + 12) % 12]!;
  const pre = w === 'una' ? t('pre', ['ES', 'LA'], 'es la') : t('pre', ['SON', 'LAS'], 'son las');
  const hour = t('h', w.toUpperCase(), w);
  const part = esPart(H);
  if (m5 === 0) return { tokens: [pre, hour, t('post', ['EN', 'PUNTO'], 'en punto')], part };
  const [g, mw] = ES_M[m5 > 30 ? 60 - m5 : m5]!;
  return { tokens: [pre, hour, t('conn', m5 > 30 ? 'MENOS' : 'Y', m5 > 30 ? 'menos' : 'y'), t('m', g, mw)], part };
}

// ── German ─────────────────────────────────────────────────────────────────
const DE_H = ['zwölf', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf'];

function deHour(H: number, uhr = false): Token {
  const w = DE_H[((H % 12) + 12) % 12]!;
  // "ein Uhr", but "fünf nach eins".
  const word = uhr && w === 'eins' ? 'ein' : w;
  return t('h', word.toUpperCase(), word);
}

function dePart(H: number): string {
  const n = ((H % 24) + 24) % 24;
  return n >= 5 && n < 10 ? 'morgens' : n >= 10 && n < 12 ? 'vormittags' : n >= 12 && n < 14 ? 'mittags' : n >= 14 && n < 18 ? 'nachmittags' : n >= 18 && n < 22 ? 'abends' : 'nachts';
}

function german(h: number, m5: number, dialect: 'standard' | 'east'): { tokens: Token[]; part?: string } {
  const pre = t('pre', ['ES', 'IST'], 'es ist');
  if (m5 === 0 && (h === 0 || h === 12)) return { tokens: [pre, h === 0 ? t('h', 'MITTERNACHT', 'Mitternacht') : t('h', 'MITTAG', 'Mittag')] };
  const next = deHour(h + 1);
  const m = (g: string | string[], w: string) => t('m', g, w);
  const nach = t('conn', 'NACH', 'nach');
  const vor = t('conn', 'VOR', 'vor');
  const halb = t('half', 'HALB', 'halb');
  let tokens: Token[];
  let H = h;
  if (m5 === 0) tokens = [pre, deHour(h, true), t('post', 'UHR', 'Uhr')];
  else if (m5 === 5) tokens = [pre, m('FÜNF', 'fünf'), nach, deHour(h)];
  else if (m5 === 10) tokens = [pre, m('ZEHN', 'zehn'), nach, deHour(h)];
  else if (m5 === 15) {
    tokens = dialect === 'east' ? [pre, m('VIERTEL', 'viertel'), next] : [pre, m('VIERTEL', 'Viertel'), nach, deHour(h)];
    if (dialect === 'east') H = h + 1;
  } else if (m5 === 20) tokens = [pre, m('ZWANZIG', 'zwanzig'), nach, deHour(h)];
  else {
    H = h + 1;
    if (m5 === 25) tokens = [pre, m('FÜNF', 'fünf'), vor, halb, next];
    else if (m5 === 30) tokens = [pre, halb, next];
    else if (m5 === 35) tokens = [pre, m('FÜNF', 'fünf'), nach, halb, next];
    else if (m5 === 40) tokens = [pre, m('ZWANZIG', 'zwanzig'), vor, next];
    else if (m5 === 45) tokens = dialect === 'east' ? [pre, m(['DREI', 'VIERTEL'], 'dreiviertel'), next] : [pre, m('VIERTEL', 'Viertel'), vor, next];
    else if (m5 === 50) tokens = [pre, m('ZEHN', 'zehn'), vor, next];
    else tokens = [pre, m('FÜNF', 'fünf'), vor, next];
  }
  return { tokens, part: dePart(H) };
}

// ── Chinese ────────────────────────────────────────────────────────────────
const ZH_D = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/** 0-59 in Chinese numerals: 十五, 二十三. */
export function zhNumber(n: number): string {
  if (n < 10) return ZH_D[n]!;
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return `${tens === 1 ? '' : ZH_D[tens]}十${ones ? ZH_D[ones] : ''}`;
}

function zhPart(h: number): string {
  return h < 6 ? '凌晨' : h < 12 ? '上午' : h < 13 ? '中午' : h < 18 ? '下午' : '晚上';
}

const HANT: Record<string, string> = { 点: '點', 两: '兩', 现: '現', 钟: '鐘' };
const toHant = (s: string): string => [...s].map((c) => HANT[c] ?? c).join('');

function chinese(h: number, m5: number, hour12: boolean, hant: boolean): { tokens: Token[]; text: string } {
  const conv = hant ? toHant : (s: string) => s;
  const chars = (k: Kind, s: string) => t(k, [...conv(s)], conv(s));
  const n = hour12 ? h % 12 || 12 : h;
  const hourWord = n === 2 ? '两' : zhNumber(n);
  const tokens: Token[] = [chars('pre', '现在是')];
  if (hour12) tokens.push(chars('part', zhPart(h)));
  tokens.push(chars('h', `${hourWord}点`));
  tokens.push(chars('m', m5 === 0 ? '整' : m5 === 30 ? '半' : `${m5 < 10 ? '零' : ''}${zhNumber(m5)}分`));
  // The sentence without 现在是: 下午三点十五分.
  return { tokens, text: tokens.slice(1).map((x) => x.w).join('') };
}

/** The phrase for `h`:`m` (local, 0-23 and 0-59). */
export function phrase(lang: Lang, h: number, m: number, o: PhraseOptions = {}): Phrase {
  const m5 = m - (m % 5);
  const extra = m % 5;
  if (lang === 'zh-Hans' || lang === 'zh-Hant') {
    const { tokens, text } = chinese(h, m5, o.hour12 ?? false, lang === 'zh-Hant');
    return { tokens, text, extra };
  }
  const r = lang === 'es' ? spanish(h, m5) : lang === 'de' ? german(h, m5, o.dialect ?? 'standard') : english(h, m5);
  const words = r.tokens.map((x) => x.w).join(' ');
  return { tokens: r.tokens, text: words.charAt(0).toUpperCase() + words.slice(1), ...(r.part ? { part: r.part } : {}), extra };
}

// ── Letter grids ───────────────────────────────────────────────────────────
/**
 * A board of letters with the words of every phrase hidden in it, in the
 * order they are read. `starts` says from which cell each kind of word is
 * looked for (cells counted row by row), so a word is always found in its
 * own section. Our own boards: none copies a commercial word clock's.
 */
export interface Grid {
  rows: string[][];
  starts: Partial<Record<Kind, number>>;
}

const grid = (rows: string[], starts: Partial<Record<Kind, number>>): Grid => ({ rows: rows.map((r) => [...r]), starts });

export const GRIDS: Record<Lang, Grid> = {
  en: grid(
    ['ITRISUHALFE', 'QUARTERTENZ', 'TWENTYFIVEX', 'PASTMTONINE', 'ONETWOTHREE', 'FOURFIVESIX', 'SEVENEIGHTK', 'TENELEVENLY', 'TWELVEPNOON', 'MIDNIGHTRQZ', 'UJOCLOCKMBE'],
    { pre: 0, m: 5, conn: 33, h: 40, post: 110 },
  ),
  es: grid(
    ['ESZSONELASRK', 'UNADOSTRESOM', 'CUATROCINCOL', 'SEISIETEOCHO', 'NUEVEPDIEZAT', 'ONCEJDOCEBRU', 'MEDIODÍAPRAT', 'MEDIANOCHEOY', 'MENOSLCUARTO', 'VEINTEMDIEZA', 'VEINTICINCOB', 'MEDIAENPUNTO'],
    { pre: 0, h: 12, conn: 95, m: 101, post: 137 },
  ),
  de: grid(
    ['ESAISTUZEHN', 'FÜNFZWANZIG', 'DREIVIERTEL', 'NACHVORHALB', 'ZWEINSUDREI', 'VIERFÜNFELF', 'SECHSIEBENO', 'ACHTZEHNEUN', 'ZWÖLFMITTAG', 'MITTERNACHT', 'KUHRZEITLOS'],
    { pre: 0, m: 6, conn: 33, half: 40, h: 44, post: 110 },
  ),
  'zh-Hans': grid(['现在是凌晨晚', '上下中午零两', '二十一二三四', '五六七八九点', '零二三四五十', '五分半整刻钟'], { pre: 0, part: 3, h: 10, m: 24 }),
  'zh-Hant': grid(['現在是凌晨晚', '上下中午零兩', '二十一二三四', '五六七八九點', '零二三四五十', '五分半整刻鐘'], { pre: 0, part: 3, h: 10, m: 24 }),
};

/**
 * The cells to light for a phrase (indices row by row), or null if a word
 * isn't on the grid. Each word is looked for after the previous one and
 * not before its section's start, inside one row.
 */
export function lightCells(gr: Grid, tokens: Token[]): number[] | null {
  const cols = gr.rows[0]!.length;
  const flat = gr.rows.flat();
  const out: number[] = [];
  let cursor = 0;
  for (const tok of tokens) {
    for (const word of tok.g) {
      const letters = [...word];
      let at = -1;
      for (let i = Math.max(cursor, gr.starts[tok.k] ?? 0); i + letters.length <= flat.length; i++) {
        if (Math.floor(i / cols) !== Math.floor((i + letters.length - 1) / cols)) continue;
        if (letters.every((ch, j) => flat[i + j] === ch)) {
          at = i;
          break;
        }
      }
      if (at < 0) return null;
      for (let j = 0; j < letters.length; j++) out.push(at + j);
      cursor = at + letters.length;
    }
  }
  return out;
}
