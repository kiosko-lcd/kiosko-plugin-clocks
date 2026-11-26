/**
 * `clocks/life`: Conway's Game of Life drawing the time. The digits form out
 * of the colony at the start of each minute, hold while life goes on around
 * them, and burst into new life before the next minute. Also an interlude:
 * a soup of cells that settles into the time and lets it go.
 */
import { defineInterlude, defineWidget, t, type Graphics, type Theme } from '@kiosko/sdk';
import { clipped, hour12Of, rgba, timeFormatOption, timeZoneOption, wallClock, type Ctx } from './common.ts';
import { L } from './i18n.ts';
import { boardFor, cellAt, frameAt, maskFor, seedBoard, step, type Board, type Frame } from './life.ts';

const SPEEDS = { calm: 1, normal: 2, lively: 4 } as const;

const options = t.object({
  speed: t.enum(['normal', 'calm', 'lively'] as const, {
    label: L('Pace', 'Ritmo', 'Tempo', '速度', '速度'),
    labels: {
      calm: L('Calm: a generation a second', 'Tranquilo: una generación por segundo', 'Ruhig: eine Generation pro Sekunde', '缓慢：每秒一代', '緩慢：每秒一代'),
      normal: L('Normal: two a second', 'Normal: dos por segundo', 'Normal: zwei pro Sekunde', '正常：每秒两代', '正常：每秒兩代'),
      lively: L('Lively: four a second', 'Animado: cuatro por segundo', 'Lebhaft: vier pro Sekunde', '活跃：每秒四代', '活躍：每秒四代'),
    },
    help: L('Each generation is a frame sent to the panel.', 'Cada generación es un fotograma enviado al panel.', 'Jede Generation ist ein Bild, das ans Panel geht.', '每一代都是发送到面板的一帧。', '每一代都是傳送到面板的一幀。'),
  }),
  animate: t.boolean({
    default: true,
    label: L('Animate', 'Animar', 'Animieren', '动画', '動畫'),
    help: L('Off: a still picture of the time among the cells, repainted once a minute.', 'Desactivado: una imagen quieta de la hora entre las células, repintada una vez por minuto.', 'Aus: ein stilles Bild der Uhrzeit zwischen den Zellen, einmal pro Minute neu gezeichnet.', '关闭：显示静止的时间画面，每分钟重绘一次。', '關閉：顯示靜止的時間畫面，每分鐘重繪一次。'),
  }),
  timeFormat: timeFormatOption,
  timeZone: timeZoneOption,
});

type Opts = { speed: keyof typeof SPEEDS; animate: boolean; timeFormat: string; timeZone: string };

/** "15:42", or "3:42" on a 12-hour clock. */
export function timeText(at: number, hour12: boolean): string {
  const d = new Date(at);
  const h = hour12 ? d.getHours() % 12 || 12 : d.getHours();
  return `${hour12 ? h : String(h).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Paints a frame of the board in `box`. */
export function paintBoard(g: Graphics, theme: Theme, box: { x: number; y: number; w: number; h: number }, b: Board, f: Frame, cellAtFn = cellAt): void {
  const c = theme.colors;
  const inset = b.cell >= 4 ? 1 : 0;
  const size = b.cell - inset;
  const layers: [number, string][] = [
    [0.25, rgba(c.accent, 0.08)],
    [0.5, rgba(c.accent, 0.16)],
    [1, rgba(c.accent, 0.6)],
    [2, c.ink],
  ];
  const x0 = box.x + b.ox;
  const y0 = box.y + b.oy;
  // One colour at a time: fewer state changes than painting cell by cell.
  const kinds = new Float32Array(b.cols * b.rows);
  for (let y = 0; y < b.rows; y++) for (let x = 0; x < b.cols; x++) kinds[y * b.cols + x] = cellAtFn(f, b, x, y);
  for (const [kind, color] of layers) {
    g.fillStyle = color;
    for (let y = 0; y < b.rows; y++)
      for (let x = 0; x < b.cols; x++) if (kinds[y * b.cols + x] === kind) g.fillRect(x0 + x * b.cell, y0 + y * b.cell, size, size);
  }
}

function render(g: Graphics, ctx: Ctx): void {
  const o = ctx.options as Opts;
  const { box } = ctx;
  const b = boardFor(box.w, box.h);
  const hour12 = hour12Of(ctx, o.timeFormat);
  let at = wallClock(ctx.now, o.timeZone ?? '');
  // Still: the middle of the minute, the digits whole among the cells.
  if (!o.animate) at = Math.floor(at / 60_000) * 60_000 + 30_000;
  const f = frameAt(b, at, SPEEDS[o.speed] ?? 2, (m) => timeText(m, hour12));
  paintBoard(g, ctx.theme, box, b, f);
}

export const life = defineWidget({
  id: 'life',
  name: L('Game of Life clock', 'Reloj del Juego de la Vida', 'Uhr im Spiel des Lebens', '生命游戏时钟', '生命遊戲時鐘'),
  description: L(
    "Conway's Game of Life drawing the time: at the start of each minute the digits form out of the living cells, hold while the colony goes on around them, and burst into new life before the next minute. Deterministic and light: one small step per frame.",
    'El Juego de la Vida de Conway dibujando la hora: al empezar cada minuto las cifras se forman con las células vivas, se quedan mientras la colonia sigue a su alrededor y estallan en vida nueva antes del minuto siguiente. Determinista y ligero: un paso pequeño por fotograma.',
    'Conways Spiel des Lebens zeichnet die Uhrzeit: Zu Beginn jeder Minute bilden sich die Ziffern aus den lebenden Zellen, bleiben stehen, während die Kolonie um sie herum weiterlebt, und zerfallen vor der nächsten Minute in neues Leben. Deterministisch und leicht: ein kleiner Schritt pro Bild.',
    '康威生命游戏画出时间：每分钟开始时，数字从活细胞中浮现，在周围细胞继续演化时保持不动，下一分钟前又迸发成新的生命。确定性且轻量：每帧只走一小步。',
    '康威生命遊戲畫出時間：每分鐘開始時，數字從活細胞中浮現，在周圍細胞繼續演化時保持不動，下一分鐘前又迸發成新的生命。確定性且輕量：每幀只走一小步。',
  ),
  icon: 'grid-3x3',
  category: 'time',
  tags: ['clock', 'time', 'game of life', 'conway', 'generative'],
  chrome: 'bare',
  size: { min: { w: 100, h: 30 }, preferred: { w: 480, h: 240 } },
  options,
  // Nothing to fetch: it paints the time.
  demo: () => ({}),
  redraw: ({ options: o }) => (o.animate ? { everyMs: Math.round(1000 / (SPEEDS[o.speed as keyof typeof SPEEDS] ?? 2)) } : 'minute'),
  render(g, ctx) {
    clipped(g, ctx.box, () => render(g, ctx));
  },
});

/** Frames per second of the interlude: a generation each. */
export const LIFE_FPS = 8;

export const lifeInterlude = defineInterlude({
  id: 'life',
  name: L('Life draws the time', 'La Vida dibuja la hora', 'Das Leben zeichnet die Uhrzeit', '生命画出时间', '生命畫出時間'),
  description: L(
    "A soup of Game of Life cells across the whole panel that settles into the time, holds it, and lets it go in a burst of new life.",
    'Una sopa de células del Juego de la Vida en todo el panel que se ordena en la hora, la sostiene y la suelta en un estallido de vida nueva.',
    'Eine Ursuppe aus Zellen des Spiels des Lebens über das ganze Panel, die sich zur Uhrzeit ordnet, sie hält und in einem Ausbruch neuen Lebens loslässt.',
    '整块面板上的一锅生命游戏细胞汤，逐渐排列成当前时间，停留片刻，再在新生命的迸发中散开。',
    '整塊面板上的一鍋生命遊戲細胞湯，逐漸排列成目前時間，停留片刻，再在新生命的迸發中散開。',
  ),
  icon: 'grid-3x3',
  fps: LIFE_FPS,
  options: t.object({
    seconds: t.integer({ default: 15, min: 6, max: 60, label: L('Length (s)', 'Duración (s)', 'Dauer (s)', '时长（秒）', '時長（秒）') }),
    timeFormat: timeFormatOption,
  }),
  async prepare(ctx) {
    const { width, height, theme } = ctx;
    const box = { x: 0, y: 0, w: width, h: height };
    const b = boardFor(width, height);
    const frames = Math.max(6, ctx.options.seconds) * LIFE_FPS;
    const hour12 = ctx.options.timeFormat === '12h' ? true : ctx.options.timeFormat === '24h' ? false : ctx.fmt.hour12;
    const mask = maskFor(b, timeText(ctx.now, hour12));
    let cur: Uint8Array = seedBoard(b, null, ctx.seed >>> 0, 0.3);
    let prev: Uint8Array = cur.slice();
    let gen = 0;
    const formAt = Math.round(frames * 0.3);
    const formLen = LIFE_FPS * 2;
    const releaseAt = Math.round(frames * 0.82);
    return {
      frames,
      draw(g, i) {
        // The board runs one generation per frame; drawn frames are never skipped back.
        while (gen < i) {
          if (gen === releaseAt) for (let k = 0; k < cur.length; k++) cur[k] = cur[k]! | mask.cells[k]!;
          const tmp = prev;
          step(cur, tmp, b.cols, b.rows);
          prev = cur;
          cur = tmp;
          gen++;
        }
        g.fillStyle = theme.colors.bg;
        g.fillRect(0, 0, width, height);
        const formed = i < formAt || i >= releaseAt ? 0 : Math.min(1, (i - formAt) / formLen);
        const f: Frame = { cur, prev, mask, formed: formed * formed * (3 - 2 * formed) };
        paintBoard(g, theme, box, b, f, (fr, bb, x, y) => (i >= formAt && i < releaseAt ? cellAt(fr, bb, x, y) : fr.cur[y * bb.cols + x] ? 1 : fr.prev[y * bb.cols + x] ? 0.5 : 0));
      },
    };
  },
});

