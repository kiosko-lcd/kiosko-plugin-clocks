/**
 * Where the working day stands, for the hourglass: before it, in it (how
 * much sand has fallen), after it, or a day off; and when the next one
 * starts. From the user's working week (`ctx.workday`, Settings): its days,
 * hours, days with other hours and holidays.
 *
 * Times are real instants, so a day that crosses a daylight-saving change
 * lasts what it really lasts, and a shift that ends after midnight (22:00 to
 * 06:00) belongs to the day it started on.
 */
import { scheduleOn, type Workday } from '@kiosko/sdk';

export type Phase = 'before' | 'working' | 'after' | 'off';

export interface DayState {
  phase: Phase;
  /** Share of the day gone, 0 (all sand on top) to 1 (all fallen). 0 before and on days off, 1 after. */
  fraction: number;
  /** Today's start and end, when today is a working day (or the shift running now). */
  start?: number;
  end?: number;
  /** Until the end, while working. */
  leftMs?: number;
  /** When the next working day starts (not today's, if it's already running). */
  next?: number;
  /** Today is a holiday from the list. */
  holiday: boolean;
}

/** The instant of `min` minutes after local midnight of the day `dayAt` falls in. */
export function atMinutes(dayAt: number, min: number): number {
  const d = new Date(dayAt);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(min / 60), min % 60).getTime();
}

/** Noon of the local day `offset` days from the one `at` falls in (a safe hour to ask what day it is). */
function noonOf(at: number, offset: number): number {
  const d = new Date(at);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset, 12).getTime();
}

/** A day's shift as instants, or null on a day off. */
export function shiftOn(w: Workday, dayAt: number): { start: number; end: number } | null {
  const s = scheduleOn(w, dayAt);
  if (!s.working) return null;
  const start = atMinutes(dayAt, s.startMin);
  // An end at or before the start is on the next day.
  const end = s.endMin > s.startMin ? atMinutes(dayAt, s.endMin) : atMinutes(noonOf(dayAt, 1), s.endMin);
  return { start, end };
}

/** The first shift starting after `now`, within the next three weeks. */
export function nextStart(w: Workday, now: number): number | undefined {
  for (let i = 0; i < 21; i++) {
    const sh = shiftOn(w, noonOf(now, i));
    if (sh && sh.start > now) return sh.start;
  }
  return undefined;
}

export function dayState(w: Workday, now: number): DayState {
  const holiday = scheduleOn(w, now).holiday;
  // Yesterday's night shift may still be running.
  for (const off of [-1, 0]) {
    const sh = shiftOn(w, noonOf(now, off));
    if (sh && now >= sh.start && now < sh.end) {
      const fraction = Math.min(1, Math.max(0, (now - sh.start) / (sh.end - sh.start)));
      return { phase: 'working', fraction, start: sh.start, end: sh.end, leftMs: sh.end - now, holiday: false, ...withNext(w, now) };
    }
  }
  const today = shiftOn(w, noonOf(now, 0));
  const next = withNext(w, now);
  if (!today) return { phase: 'off', fraction: 0, holiday, ...next };
  if (now < today.start) return { phase: 'before', fraction: 0, start: today.start, end: today.end, holiday, ...next };
  return { phase: 'after', fraction: 1, start: today.start, end: today.end, holiday, ...next };
}

function withNext(w: Workday, now: number): { next?: number } {
  const n = nextStart(w, now);
  return n === undefined ? {} : { next: n };
}
