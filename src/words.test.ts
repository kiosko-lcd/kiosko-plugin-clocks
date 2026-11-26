import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRIDS, lightCells, phrase, WORD_LANGS, zhNumber, type Lang } from './words.ts';

const STEPS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
const each = (lang: Lang, h: number, o = {}) => STEPS.map((m) => phrase(lang, h, m, o).text);

test('English: every five minutes past three, and noon and midnight', () => {
  assert.deepEqual(each('en', 15), [
    "It's three o'clock", "It's five past three", "It's ten past three", "It's quarter past three", "It's twenty past three", "It's twenty-five past three",
    "It's half past three", "It's twenty-five to four", "It's twenty to four", "It's quarter to four", "It's ten to four", "It's five to four",
  ]);
  assert.equal(phrase('en', 12, 0).text, "It's noon");
  assert.equal(phrase('en', 0, 0).text, "It's midnight");
  assert.equal(phrase('en', 23, 55).text, "It's five to midnight");
  assert.equal(phrase('en', 0, 10).text, "It's ten past midnight");
  assert.equal(phrase('en', 1, 0).text, "It's one o'clock");
  assert.equal(phrase('en', 15, 17).part, 'in the afternoon');
  assert.equal(phrase('en', 8, 40).part, 'in the morning');
  assert.equal(phrase('en', 12, 0).part, undefined);
});

test('Spanish: es la una, son las dos; menos from the half; mediodía and medianoche', () => {
  assert.deepEqual(each('es', 15), [
    'Son las tres en punto', 'Son las tres y cinco', 'Son las tres y diez', 'Son las tres y cuarto', 'Son las tres y veinte', 'Son las tres y veinticinco',
    'Son las tres y media', 'Son las cuatro menos veinticinco', 'Son las cuatro menos veinte', 'Son las cuatro menos cuarto', 'Son las cuatro menos diez', 'Son las cuatro menos cinco',
  ]);
  assert.equal(phrase('es', 1, 0).text, 'Es la una en punto');
  assert.equal(phrase('es', 12, 35).text, 'Es la una menos veinticinco');
  assert.equal(phrase('es', 0, 0).text, 'Es medianoche');
  assert.equal(phrase('es', 12, 0).text, 'Es mediodía');
  assert.equal(phrase('es', 0, 30).text, 'Son las doce y media');
  assert.equal(phrase('es', 15, 15).part, 'de la tarde');
  assert.equal(phrase('es', 3, 15).part, 'de la madrugada');
  assert.equal(phrase('es', 22, 0).part, 'de la noche');
  assert.equal(phrase('es', 9, 0).part, 'de la mañana');
});

test('German: halb vier is half past three, ein Uhr but fünf nach eins, and the regional quarters', () => {
  assert.deepEqual(each('de', 15), [
    'Es ist drei Uhr', 'Es ist fünf nach drei', 'Es ist zehn nach drei', 'Es ist Viertel nach drei', 'Es ist zwanzig nach drei', 'Es ist fünf vor halb vier',
    'Es ist halb vier', 'Es ist fünf nach halb vier', 'Es ist zwanzig vor vier', 'Es ist Viertel vor vier', 'Es ist zehn vor vier', 'Es ist fünf vor vier',
  ]);
  const east = each('de', 15, { dialect: 'east' });
  assert.equal(east[3], 'Es ist viertel vier');
  assert.equal(east[9], 'Es ist dreiviertel vier');
  assert.equal(phrase('de', 1, 0).text, 'Es ist ein Uhr');
  assert.equal(phrase('de', 1, 5).text, 'Es ist fünf nach eins');
  assert.equal(phrase('de', 0, 55).text, 'Es ist fünf vor eins');
  assert.equal(phrase('de', 12, 30).text, 'Es ist halb eins');
  assert.equal(phrase('de', 0, 0).text, 'Es ist Mitternacht');
  assert.equal(phrase('de', 12, 0).text, 'Es ist Mittag');
  assert.equal(phrase('de', 15, 25).part, 'nachmittags');
});

test('Chinese: 12 hours with the part of the day, 24 hours without; 两点; Traditional characters', () => {
  assert.deepEqual(each('zh-Hans', 15, { hour12: true }), [
    '下午三点整', '下午三点零五分', '下午三点十分', '下午三点十五分', '下午三点二十分', '下午三点二十五分',
    '下午三点半', '下午三点三十五分', '下午三点四十分', '下午三点四十五分', '下午三点五十分', '下午三点五十五分',
  ]);
  assert.deepEqual(each('zh-Hans', 15, { hour12: false }).slice(0, 4), ['十五点整', '十五点零五分', '十五点十分', '十五点十五分']);
  assert.equal(phrase('zh-Hant', 15, 15, { hour12: false }).text, '十五點十五分');
  assert.equal(phrase('zh-Hant', 15, 15, { hour12: true }).text, '下午三點十五分');
  assert.equal(phrase('zh-Hans', 0, 0, { hour12: false }).text, '零点整');
  assert.equal(phrase('zh-Hans', 0, 0, { hour12: true }).text, '凌晨十二点整');
  assert.equal(phrase('zh-Hans', 12, 0, { hour12: true }).text, '中午十二点整');
  assert.equal(phrase('zh-Hans', 2, 30, { hour12: true }).text, '凌晨两点半');
  assert.equal(phrase('zh-Hant', 14, 0, { hour12: false }).text, '十四點整');
  assert.equal(phrase('zh-Hans', 22, 50, { hour12: false }).text, '二十二点五十分');
  assert.equal(phrase('zh-Hans', 19, 5, { hour12: true }).text, '晚上七点零五分');
  assert.deepEqual([0, 7, 10, 15, 20, 23, 59].map(zhNumber), ['零', '七', '十', '十五', '二十', '二十三', '五十九']);
});

test('rounded down to five minutes; the rest are the dots', () => {
  for (const lang of WORD_LANGS)
    for (let m = 0; m < 60; m++) {
      const p = phrase(lang, 15, m, { hour12: true });
      assert.equal(p.extra, m % 5);
      assert.equal(p.text, phrase(lang, 15, m - (m % 5), { hour12: true }).text);
    }
});

test('every phrase of every language is on its grid, in reading order, each word in its own section', () => {
  for (const lang of WORD_LANGS) {
    const gr = GRIDS[lang];
    const cols = gr.rows[0]!.length;
    assert.ok(gr.rows.every((r) => r.length === cols), `${lang}: rows of ${cols}`);
    // Square-ish boards, for square panels.
    assert.ok(Math.abs(gr.rows.length - cols) <= 1, `${lang}: ${cols}×${gr.rows.length}`);
    const flat = gr.rows.flat();
    for (let h = 0; h < 24; h++)
      for (const m of STEPS)
        for (const hour12 of [true, false])
          for (const dialect of ['standard', 'east'] as const) {
            const p = phrase(lang, h, m, { hour12, dialect });
            const cells = lightCells(gr, p.tokens);
            const where = `${lang} ${h}:${m} ${p.text}`;
            assert.ok(cells, where);
            // In order, no cell twice, and spelling the words.
            for (let i = 1; i < cells!.length; i++) assert.ok(cells![i]! > cells![i - 1]!, where);
            assert.equal(cells!.map((i) => flat[i]).join(''), p.tokens.flatMap((t) => t.g).join(''), where);
            // Each word whole within one row, and not before its section.
            let k = 0;
            for (const t of p.tokens)
              for (const word of t.g) {
                const len = [...word].length;
                const first: number = cells![k]!;
                const last: number = cells![k + len - 1]!;
                assert.equal(Math.floor(first / cols), Math.floor(last / cols), `${where}: ${word} in one row`);
                assert.equal(last - first, len - 1, `${where}: ${word} contiguous`);
                assert.ok(first >= (gr.starts[t.k] ?? 0), `${where}: ${word} in its section`);
                k += len;
              }
          }
  }
});

test('the minute five never lights the hour five', () => {
  const gr = GRIDS.en;
  const five = lightCells(gr, phrase('en', 5, 5).tokens)!;
  const flat = gr.rows.flat();
  const fives = five.filter((i) => flat[i] === 'F');
  assert.equal(fives.length, 2);
  assert.ok(fives[0]! < gr.starts.conn! && fives[1]! >= gr.starts.h!);
});
