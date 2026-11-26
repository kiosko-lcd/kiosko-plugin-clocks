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
