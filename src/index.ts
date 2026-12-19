/**
 * Clocks with grace, for small or square panels and for the moments with
 * nothing else to look at: the time in words, in bits, on Nixie tubes, as
 * an hourglass of the working day and drawn by the Game of Life. Nothing
 * external: only drawing, so they work in any country.
 */
import { definePlugin } from '@kiosko/sdk';
import { L, LANGUAGES } from './i18n.ts';
import { binary } from './widget-binary.ts';
import { hourglass } from './widget-hourglass.ts';
import { life, lifeInterlude } from './widget-life.ts';
import { nixie } from './widget-nixie.ts';
import { snakeInterlude } from './interlude-snake.ts';
import { words } from './widget-words.ts';

export { binary } from './widget-binary.ts';
export { hourglass } from './widget-hourglass.ts';
export { life, lifeInterlude } from './widget-life.ts';
export { nixie } from './widget-nixie.ts';
export { snakeInterlude } from './interlude-snake.ts';
export { words } from './widget-words.ts';

export const VERSION = '0.2.0';

export default definePlugin({
  id: 'clocks',
  name: L('Clocks with grace', 'Relojes con gracia', 'Uhren mit Charme', '优雅时钟', '優雅時鐘'),
  version: VERSION,
  description: L(
    'Clocks for small or square panels and for the moments with nothing else to look at: the time in words in every language («Son las tres y cuarto», 三點十五分), a binary clock, warm Nixie tubes, an hourglass that empties with your working day and the Game of Life drawing the time; between pages, a snake that plays by itself. Nothing external: only drawing.',
    'Relojes para paneles pequeños o cuadrados y para los ratos sin nada que mirar: la hora en palabras en cada idioma («Son las tres y cuarto», 三點十五分), un reloj binario, tubos Nixie cálidos, un reloj de arena que se vacía con tu jornada y el Juego de la Vida dibujando la hora; entre páginas, una serpiente que juega sola. Nada externo: solo dibujo.',
    'Uhren für kleine oder quadratische Panels und für die Momente, in denen es sonst nichts zu sehen gibt: die Uhrzeit in Worten in jeder Sprache („Es ist Viertel nach drei“, 三點十五分), eine Binäruhr, warme Nixie-Röhren, eine Sanduhr, die sich mit deinem Arbeitstag leert, und das Spiel des Lebens, das die Uhrzeit zeichnet; zwischen den Seiten eine Schlange, die von allein spielt. Nichts von außen: nur Zeichnen.',
    '为小屏或方屏、也为无事可看的时刻准备的时钟：各种语言的文字时钟（三点十五分、«Son las tres y cuarto»）、二进制时钟、温暖的辉光管、随工作日流逝的沙漏，以及用生命游戏画出的时间；页面之间，还有一条自己玩的贪吃蛇。不依赖任何外部服务：只有绘图。',
    '為小螢幕或方形螢幕、也為無事可看的時刻準備的時鐘：各種語言的文字時鐘（三點十五分、«Son las tres y cuarto»）、二進位時鐘、溫暖的輝光管、隨工作日流逝的沙漏，以及用生命遊戲畫出的時間；頁面之間，還有一條自己玩的貪食蛇。不依賴任何外部服務：只有繪圖。',
  ),
  author: 'Loksly',
  license: 'MIT',
  homepage: 'https://github.com/kiosko-lcd/kiosko-plugin-clocks#readme',
  repository: 'https://github.com/kiosko-lcd/kiosko-plugin-clocks',
  icon: 'clock',
  sdk: '^0.2.0',
  platforms: ['linux', 'darwin', 'win32'],
  languages: LANGUAGES,
  permissions: {},
  resources: { memoryMb: 55, cpu: 'low' },
  widgets: [words, binary, nixie, hourglass, life],
  interludes: [lifeInterlude, snakeInterlude],
  templates: [
    {
      id: 'clocks',
      name: L('Clocks', 'Relojes', 'Uhren', '时钟', '時鐘'),
      icon: 'clock',
      wide: [
        { x: 0, y: 0, w: 0.25, h: 1, widgets: ['words'] },
        { x: 0.25, y: 0, w: 0.45, h: 1, widgets: ['nixie'] },
        { x: 0.7, y: 0, w: 0.3, h: 1, widgets: ['hourglass'] },
      ],
      square: [
        { x: 0, y: 0, w: 0.6, h: 0.6, widgets: ['words'] },
        { x: 0.6, y: 0, w: 0.4, h: 0.6, widgets: ['binary'] },
        { x: 0, y: 0.6, w: 0.6, h: 0.4, widgets: ['nixie'] },
        { x: 0.6, y: 0.6, w: 0.4, h: 0.4, widgets: ['hourglass'] },
      ],
      tall: [
        { x: 0, y: 0, w: 1, h: 0.45, widgets: ['words'] },
        { x: 0, y: 0.45, w: 1, h: 0.25, widgets: ['nixie'] },
        { x: 0, y: 0.7, w: 1, h: 0.3, widgets: ['hourglass'] },
      ],
    },
  ],
});
