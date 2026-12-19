/**
 * The snake interlude: a snake plays by itself over the whole panel. The
 * game goes on from one interlude to the next (in memory, per board size),
 * so through the day it grows; when it crashes, a new one starts, and if it
 * ever fills the board, the panel celebrates. Moving over every cell, it also
 * rests the pixels that tiles keep still.
 */
import { defineInterlude, t, type Graphics, type Theme } from '@kiosko/sdk';
import { mixHex, rgba } from './common.ts';
import { L } from './i18n.ts';
import { advance, newGame, snakeBoard, type Game } from './snake.ts';

export const SNAKE_FPS = 15;
const SPEEDS = { calm: 8, normal: 15, fast: 30 } as const;
const SIZES = { small: 40, normal: 24, big: 14 } as const;
/** Frames the ending shows before a new game. */
const ENDING_FRAMES = SNAKE_FPS * 2;

/** Games kept between interludes, by board. */
const games = new Map<string, Game>();

/** Paints the board: food, then the body from tail to head, fading towards the tail. */
export function paintSnake(g: Graphics, theme: Theme, game: Game, board: ReturnType<typeof snakeBoard>, width: number, height: number, frame: number, ending: number): void {
  const c = theme.colors;
  g.fillStyle = c.bg;
  g.fillRect(0, 0, width, height);
  const { cell, ox, oy, cols } = board;
  const gap = cell >= 8 ? Math.max(1, Math.round(cell / 10)) : 0;
  const at = (i: number) => [ox + (i % cols) * cell, oy + Math.floor(i / cols) * cell] as const;
  if (game.food >= 0) {
    const [x, y] = at(game.food);
    const pulse = 0.75 + 0.25 * Math.sin(frame / 3);
    const r = (cell / 2 - gap) * pulse;
    g.fillStyle = c.accent;
    g.beginPath();
    g.arc(x + cell / 2, y + cell / 2, Math.max(1, r), 0, Math.PI * 2);
    g.fill();
  }
  // Lost: it blinks, then fades. Won: the whole board glows.
  const blink = game.state === 'lost' && ending < ENDING_FRAMES / 2 ? (Math.floor(ending / 3) % 2 ? 0.25 : 1) : 1;
  const fade = game.state === 'lost' && ending >= ENDING_FRAMES / 2 ? 1 - (ending - ENDING_FRAMES / 2) / (ENDING_FRAMES / 2) : 1;
  const n = game.body.length;
  for (let k = n - 1; k >= 0; k--) {
    const [x, y] = at(game.body[k]!);
    const a = (k === 0 ? 1 : 0.35 + 0.65 * (1 - k / n)) * blink * fade;
    // Solid colours (mixed with the background): bands that overlap at the joints leave no seams.
    g.fillStyle = mixHex(c.bg, k === 0 ? c.ink : c.accent, a);
    if (k > 0) {
      // Joined to the segment ahead: one band over both cells, so it reads as a body, not beads.
      const [px, py] = at(game.body[k - 1]!);
      g.fillRect(Math.min(x, px) + gap, Math.min(y, py) + gap, Math.abs(x - px) + cell - gap * 2, Math.abs(y - py) + cell - gap * 2);
    } else g.fillRect(x + gap, y + gap, cell - gap * 2, cell - gap * 2);
  }
  if (game.state === 'won') {
    g.fillStyle = rgba(c.accent, 0.25 + 0.25 * Math.sin(ending / 2));
    g.fillRect(0, 0, width, height);
  }
  // Its length and the best on this board, small in a corner.
  const size = Math.max(10, Math.round(Math.min(width, height) / 22));
  g.font = `${size}px ${theme.fonts.monoBold}`;
  g.textAlign = 'right';
  g.textBaseline = 'top';
  g.fillStyle = rgba(c.inkDim, 0.8);
  g.fillText(`${n} · ${game.best}`, width - size * 0.6, size * 0.4);
}

export const snakeInterlude = defineInterlude({
  id: 'snake',
  name: L('Snake on its own', 'Serpiente por su cuenta', 'Schlange von allein', '自己玩的贪吃蛇', '自己玩的貪食蛇'),
  description: L(
    'A snake plays by itself over the whole panel, turning by a heuristic that keeps it alive and goes for the food. The game goes on from one interlude to the next, so it grows through the day; filling the whole panel is possible, if unlikely. It also rests the pixels your tiles keep still.',
    'Una serpiente juega sola por todo el panel, girando según una heurística que la mantiene viva y va a por la comida. La partida sigue de un interludio al siguiente, así que crece a lo largo del día; llenar todo el panel es posible, aunque improbable. De paso, descansa los píxeles que tus teselas dejan quietos.',
    'Eine Schlange spielt von allein über das ganze Panel und biegt nach einer Heuristik ab, die sie am Leben hält und zum Futter führt. Das Spiel geht von einem Zwischenspiel zum nächsten weiter, sie wächst also über den Tag; das ganze Panel zu füllen ist möglich, aber unwahrscheinlich. Nebenbei schont sie die Pixel, die deine Kacheln stillhalten.',
    '一条蛇在整块面板上自己玩，按照一种既能保命又会去找食物的规则转弯。每次过场动画都会接着上一局继续，所以它会在一天里越长越长；占满整个面板有可能，但不太会发生。顺便也让被图块固定住的像素歇一歇。',
    '一條蛇在整塊面板上自己玩，依照一種既能保命又會去找食物的規則轉彎。每次過場動畫都會接著上一局繼續，所以牠會在一天裡越長越長；占滿整個面板有可能，但不太會發生。順便也讓被圖塊固定住的像素休息一下。',
  ),
  icon: 'worm',
  fps: SNAKE_FPS,
  options: t.object({
    seconds: t.integer({ default: 20, min: 6, max: 120, label: L('Length (s)', 'Duración (s)', 'Dauer (s)', '时长（秒）', '時長（秒）') }),
    speed: t.enum(['normal', 'calm', 'fast'] as const, {
      label: L('Pace', 'Ritmo', 'Tempo', '速度', '速度'),
      labels: {
        calm: L('Calm: 8 cells a second', 'Tranquilo: 8 casillas por segundo', 'Ruhig: 8 Felder pro Sekunde', '缓慢：每秒 8 格', '緩慢：每秒 8 格'),
        normal: L('Normal: 15 a second', 'Normal: 15 por segundo', 'Normal: 15 pro Sekunde', '正常：每秒 15 格', '正常：每秒 15 格'),
        fast: L('Fast: 30 a second', 'Rápido: 30 por segundo', 'Schnell: 30 pro Sekunde', '快速：每秒 30 格', '快速：每秒 30 格'),
      },
    }),
    size: t.enum(['normal', 'small', 'big'] as const, {
      label: L('Cells', 'Casillas', 'Felder', '格子', '格子'),
      labels: {
        small: L('Small: a long game', 'Pequeñas: una partida larga', 'Klein: ein langes Spiel', '小：一局很长', '小：一局很長'),
        normal: L('Normal', 'Normales', 'Normal', '正常', '正常'),
        big: L('Big: seen from afar', 'Grandes: se ven de lejos', 'Groß: von Weitem zu sehen', '大：远处也看得清', '大：遠處也看得清'),
      },
    }),
    keep: t.boolean({
      default: true,
      label: L('Carry on next time', 'Seguir la próxima vez', 'Beim nächsten Mal weiterspielen', '下次接着玩', '下次接著玩'),
      help: L('Off: a new game every interlude.', 'Desactivado: una partida nueva en cada interludio.', 'Aus: bei jedem Zwischenspiel ein neues Spiel.', '关闭：每次过场动画都重新开始。', '關閉：每次過場動畫都重新開始。'),
    }),
  }),
  async prepare(ctx) {
    const { width, height, theme } = ctx;
    const o = ctx.options;
    const board = snakeBoard(width, height, SIZES[o.size]);
    const key = `${board.cols}x${board.rows}`;
    let game = (o.keep && games.get(key)) || newGame(board.cols, board.rows, ctx.seed >>> 0);
    if (game.state !== 'playing') game = newGame(board.cols, board.rows, (ctx.seed ^ 0x9e3779b9) >>> 0, game.best);
    if (o.keep) games.set(key, game);
    const perFrame = SPEEDS[o.speed] / SNAKE_FPS;
    const frames = Math.max(6, o.seconds) * SNAKE_FPS;
    let steps = 0;
    let ending = 0;
    let done = 0;
    return {
      frames,
      draw(g, i) {
        // Frames come in order; the game moves on for the frames up to this one.
        while (done < i) {
          done++;
          if (game.state === 'playing') {
            steps += perFrame;
            while (steps >= 1 && game.state === 'playing') {
              steps--;
              advance(game);
            }
          } else if (++ending >= ENDING_FRAMES) {
            game = newGame(board.cols, board.rows, (ctx.seed + done) >>> 0, game.best);
            if (o.keep) games.set(key, game);
            ending = 0;
          }
        }
        paintSnake(g, theme, game, board, width, height, i, ending);
      },
    };
  },
});
