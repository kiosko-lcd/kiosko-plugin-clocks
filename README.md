# kiosko-plugin-clocks

Clocks for small or square panels and for the moments with nothing else to look at: the time in words in every language («Son las tres y cuarto», 三點十五分), a binary clock, warm Nixie tubes, an hourglass that empties with your working day and the Game of Life drawing the time; between pages, a snake that plays by itself. Nothing external: only drawing.

A plugin for [Kiosko](https://github.com/kiosko-lcd/kiosko), the widget mosaic for small USB LCD panels.

![Word clock](docs/words.png)

## Install

In Kiosko, **Plugins → Install from npm** → `kiosko-plugin-clocks`, then restart Kiosko. Or from a terminal:

```sh
npm install --prefix ~/.config/kiosko/plugins kiosko-plugin-clocks
```

(macOS: `~/Library/Application Support/Kiosko/plugins`, Windows: `%APPDATA%\Kiosko\plugins`.)

## What it does on your machine

- Nothing outside Kiosko: no network, no programs, no files of yours.

## Widgets

### Word clock — `clocks/words`

The time in words, the way it is said: "It's quarter past three", «Son las tres y cuarto», „Es ist Viertel nach drei“, 三点十五分. On a squarish tile, a board of letters where the words light up among the dim ones; on a strip, the sentence itself. Rounded to five minutes, with dots for the minutes in between.

![Word clock](docs/words.png)

| Option | Type | Default | |
|---|---|---|---|
| `mode` | `auto` \| `grid` \| `sentence` | `"auto"` | Look. The board needs a squarish tile with room for its letters; elsewhere the sentence is used. |
| `language` | `auto` \| `en` \| `es` \| `de` \| `zh-Hans` \| `zh-Hant` | `"auto"` | Language |
| `showDots` | boolean | `true` | Dots for the minutes in between |
| `showDayPart` | boolean | `true` | Say the part of the day. "in the afternoon" under the sentence, when there is room. |
| `dialect` | `standard` \| `east` | `"standard"` | German quarters |
| `timeFormat` | `inherit` \| `24h` \| `12h` | `"inherit"` | Time format. Only changes Chinese (下午三点 or 十五点): English, Spanish and German say the hour on 12 hours, with the part of the day. |
| `color` | `accent` \| `ink` | `"accent"` | Lit words |
| `timeZone` | string | `""` | Time zone. Empty: this computer's. A zone name (Europe/London, Asia/Tokyo) makes it the clock of another office; give the widget a title. |

### Binary clock — `clocks/binary`

The time as lights: BCD, a column of bits for each digit like the classic binary clock, or true binary, a row each for the hours, the minutes and the seconds. With the digits beside them while you learn to read it.

![Binary clock](docs/binary.png)

| Option | Type | Default | |
|---|---|---|---|
| `style` | `bcd` \| `binary` | `"bcd"` | Encoding |
| `showSeconds` | boolean | `false` | Seconds. Repaints every second. |
| `showDigits` | boolean | `true` | Show the digits too. For when the bits are still new to you. |
| `shape` | `round` \| `square` | `"round"` | Lights |
| `timeFormat` | `inherit` \| `24h` \| `12h` | `"inherit"` | Time format |
| `timeZone` | string | `""` | Time zone. Empty: this computer's. A zone name (Europe/London, Asia/Tokyo) makes it the clock of another office; give the widget a title. |

### Nixie tubes — `clocks/nixie`

The time on Nixie tubes: warm orange digits behind glass, with the unlit cathodes showing faintly and neon bulbs for the colons. Now and then a tube flickers, and on the hour every tube runs through its digits, as real Nixie clocks do. Drawn, not photographed.

![Nixie tubes](docs/nixie.png)

| Option | Type | Default | |
|---|---|---|---|
| `showSeconds` | boolean | `false` | Seconds. Two more tubes; repaints every second. |
| `flicker` | boolean | `true` | Flicker now and then. A tube flickers for a moment every minute or so, like an old one. |
| `cycle` | boolean | `true` | Run the digits on the hour. As real Nixie clocks do, to keep every cathode alive. |
| `glow` | `neon` \| `theme` | `"neon"` | Glow |
| `timeFormat` | `inherit` \| `24h` \| `12h` | `"inherit"` | Time format |
| `timeZone` | string | `""` | Time zone. Empty: this computer's. A zone name (Europe/London, Asia/Tokyo) makes it the clock of another office; give the widget a title. |

### Workday hourglass — `clocks/hourglass`

Your working day as an hourglass: the sand falls from when the day starts to when it ends, with the time left beside it. Before work it waits full, after work the sand is all down, and on a day off it lies on its side with when the next day starts. From your working week in Settings (days, hours and holidays).

![Workday hourglass](docs/hourglass.png)

| Option | Type | Default | |
|---|---|---|---|
| `falling` | boolean | `true` | Falling grains. The stream of sand moves while the day runs (a repaint a second); off, it repaints once a minute. |
| `showText` | boolean | `true` | Time left in words |

### Game of Life clock — `clocks/life`

Conway's Game of Life drawing the time: at the start of each minute the digits form out of the living cells, hold while the colony goes on around them, and burst into new life before the next minute. Deterministic and light: one small step per frame.

![Game of Life clock](docs/life.png)

| Option | Type | Default | |
|---|---|---|---|
| `speed` | `normal` \| `calm` \| `lively` | `"normal"` | Pace. Each generation is a frame sent to the panel. |
| `animate` | boolean | `true` | Animate. Off: a still picture of the time among the cells, repainted once a minute. |
| `timeFormat` | `inherit` \| `24h` \| `12h` | `"inherit"` | Time format |
| `timeZone` | string | `""` | Time zone. Empty: this computer's. A zone name (Europe/London, Asia/Tokyo) makes it the clock of another office; give the widget a title. |

## Interludes

### Life draws the time — `clocks/life`

A soup of Game of Life cells across the whole panel that settles into the time, holds it, and lets it go in a burst of new life. Add it in Kiosko → Screens → Interludes.

| Option | Type | Default | |
|---|---|---|---|
| `seconds` | number | `15` | Length (s) |
| `timeFormat` | `inherit` \| `24h` \| `12h` | `"inherit"` | Time format |

### Snake on its own — `clocks/snake`

A snake plays by itself over the whole panel. It turns by a heuristic: of the moves that don't crash, those after which it can still reach its own tail (so it never boxes itself in); of those, the one nearest to the food, with a little chance thrown in. After a whole board's worth of steps without eating, it stops playing safe and goes for the food, and may lose. The game carries on from one interlude to the next (in memory, per board size), so on a screen with an interlude every few minutes it grows through the day; on a full panel it usually fills half to three quarters of it before it crashes, and filling it all, which is winning, is possible but rare. Its length and the best on that board show small in a corner.

It also rests a panel's pixels: for a while every one of them shows something different from the tiles that stay still the rest of the time.

| Option | Type | Default | |
|---|---|---|---|
| `seconds` | number | `20` | Length (s) |
| `speed` | `normal` \| `calm` \| `fast` | `"normal"` | Pace: 15, 8 or 30 cells a second |
| `size` | `normal` \| `small` \| `big` | `"normal"` | Cells: about 24, 40 or 14 on the short side |
| `keep` | boolean | `true` | Carry on next time; off, a new game every interlude |

## How each clock reads the time

- **Word clock.** Rounded down to five minutes, as every word clock is; the
  four dots (at the corners of the board, or under the sentence) are the
  minutes past it. English, Spanish and German say the hour the way it is
  spoken, on twelve hours ("quarter past three", «las tres y cuarto»,
  „Viertel nach drei“), with the part of the day under the sentence ("in the
  afternoon", «de la tarde», „nachmittags“); noon and midnight have their
  own words. Chinese follows the time format: 下午三点十五分 on 12 hours,
  十五点十五分 on 24. German can say the quarters the regional way
  („viertel vier“, „dreiviertel vier“). The letter boards are this plugin's
  own (English and German 11 × 11, Spanish 12 × 12, Chinese 6 × 6), not a
  copy of any commercial word clock's; the language can differ from the
  panel's, to learn one.
- **Binary clock.** BCD: a column per digit, 8 4 2 1 from the top. Binary: a
  row each for the hours, minutes and seconds, 32 16 8 4 2 1 from the left.
  The digits beside them can be turned off once you read the bits.
- **Nixie tubes.** Every digit is a drawn wire (lines and arcs in the style of
  the IN-14 tube), with the other nine cathodes faintly behind it: no font and
  no photograph. On a 12-hour clock the first tube stays dark before 10.
- **Workday hourglass.** From your working week in Kiosko's Settings: the
  days, start and end, days with other hours and holidays. The sand falls in
  real time, so a day across a daylight-saving change lasts what it really
  lasts, and a night shift (22:00 to 06:00) belongs to the day it started.
- **Game of Life clock.** Each minute's colony starts when the previous
  digits are let go (at second 52), from those digits and a sprinkle of cells
  seeded by the minute; the new digits form in the first three seconds of the
  minute and hold until second 52. The board at any instant depends only on
  the time and the tile's size.

## What it costs

Nothing leaves the machine and nothing is read from it: no network, no files,
no programs. Measured on a desktop CPU (`npm test` checks the bounds):

| Clock | Repaints | One paint |
|---|---|---|
| Word clock | once a minute | about 1-2 ms |
| Binary clock | once a minute, or a second with seconds | under 1 ms |
| Nixie tubes | once a minute, or a second with seconds; 8-26 frames at 12 fps for a flicker or the hourly run | 0.2 ms (the tubes are painted once per size and kept) |
| Workday hourglass | once a second while the sand falls (once a minute with *Falling grains* off, or outside work hours) | under 1 ms |
| Game of Life clock | 1, 2 (default) or 4 times a second; once a minute when not animated | 2-7 ms (one generation and the cells) |

## Fonts and licences

The clocks draw with Kiosko's own fonts (DejaVu, free licence) or with no font
at all: the Nixie digits, the Life clock's 3 × 5 digits, the lights and the
hourglass are paths drawn by the plugin. Chinese text uses the system's CJK
font, as everywhere in Kiosko.

## Development

```sh
npm install
npm test          # node:test
npm run check     # TypeScript
npm run build     # dist/index.js, what Kiosko loads
```

To try it in a running Kiosko without publishing: `kiosko plugins link .` and restart Kiosko.

Working on Kiosko and its plugins together: clone them side by side
(`kiosko/` and `kiosko-plugins/kiosko-plugin-clocks/`) and run `npm install` in
`kiosko/`; its workspaces link every plugin found in `../kiosko-plugins`.

## License

MIT
