// A zone with daylight saving, whatever the machine's: the DST cases below are real changes in Madrid.
process.env.TZ = 'Europe/Madrid';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_WORKDAY, type Workday } from '@kiosko/sdk';
import { dayState, nextStart } from './hourglass.ts';

const at = (s: string) => new Date(s).getTime();
const W: Workday = { ...DEFAULT_WORKDAY, holidays: ['2026-12-08'], byDay: { '5': { end: '15:00', hours: 6 } } };

test('during the day: the share gone and the time left', () => {
  const s = dayState(W, at('2026-11-26T13:00:00'));
  assert.equal(s.phase, 'working');
  assert.equal(s.fraction, 0.5);
  assert.equal(s.leftMs, 4 * 3_600_000);
  assert.equal(dayState(W, at('2026-11-26T09:00:00')).fraction, 0);
  assert.ok(Math.abs(dayState(W, at('2026-11-26T16:59:00')).fraction - 479 / 480) < 1e-9);
});

test('a short Friday ends at its own hour', () => {
  const s = dayState(W, at('2026-11-27T12:00:00'));
  assert.equal(s.phase, 'working');
  assert.equal(s.fraction, 0.5);
  assert.equal(dayState(W, at('2026-11-27T15:30:00')).phase, 'after');
});

test('before and after: full and empty, with when the next day starts', () => {
  const b = dayState(W, at('2026-11-26T07:30:00'));
  assert.equal(b.phase, 'before');
  assert.equal(b.fraction, 0);
  assert.equal(b.next, at('2026-11-26T09:00:00'));
  const a = dayState(W, at('2026-11-26T18:00:00'));
  assert.equal(a.phase, 'after');
  assert.equal(a.fraction, 1);
  assert.equal(a.next, at('2026-11-27T09:00:00'));
});

test('weekends and holidays are days off, the next start skips them', () => {
  const sat = dayState(W, at('2026-11-28T11:00:00'));
  assert.equal(sat.phase, 'off');
  assert.equal(sat.holiday, false);
  assert.equal(sat.next, at('2026-11-30T09:00:00'));
  const hol = dayState(W, at('2026-12-08T11:00:00'));
  assert.equal(hol.phase, 'off');
  assert.equal(hol.holiday, true);
  assert.equal(hol.next, at('2026-12-09T09:00:00'));
  // Friday evening: Monday, past a Monday holiday.
  assert.equal(nextStart({ ...W, holidays: ['2026-11-30'] }, at('2026-11-27T20:00:00')), at('2026-12-01T09:00:00'));
  assert.equal(nextStart({ ...W, days: [] }, at('2026-11-27T20:00:00')), undefined);
});

test('a day across a daylight-saving change lasts what it really lasts', () => {
  // 29 March 2026: clocks go from 02:00 to 03:00 in Madrid. A 00:00-08:00 shift is 7 real hours.
  const night: Workday = { ...DEFAULT_WORKDAY, days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '08:00' };
  const s = dayState(night, at('2026-03-29T04:30:00+02:00'));
  assert.equal(s.phase, 'working');
  assert.equal(s.end! - s.start!, 7 * 3_600_000);
  assert.equal(s.fraction, 3.5 / 7);
  // 25 October 2026: 03:00 back to 02:00, the same shift is 9 hours.
  const o = dayState(night, at('2026-10-25T04:00:00+01:00'));
  assert.equal(o.end! - o.start!, 9 * 3_600_000);
});

test('a night shift past midnight belongs to the day it started', () => {
  const night: Workday = { ...DEFAULT_WORKDAY, days: [1, 2, 3, 4, 5], start: '22:00', end: '06:00' };
  // Friday 22:00 to Saturday 06:00: Saturday 02:00 is in it.
  const s = dayState(night, at('2026-11-28T02:00:00'));
  assert.equal(s.phase, 'working');
  assert.equal(s.fraction, 0.5);
  assert.equal(dayState(night, at('2026-11-28T07:00:00')).phase, 'off');
});
