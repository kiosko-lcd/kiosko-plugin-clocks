/** The time as bits: BCD (a column of four bits per decimal digit) or plain binary (a row per unit). */

/** `n` as `bits` bits, most significant first: bitsOf(5, 4) → [0, 1, 0, 1]. */
export function bitsOf(n: number, bits: number): number[] {
  const out: number[] = [];
  for (let i = bits - 1; i >= 0; i--) out.push((n >> i) & 1);
  return out;
}

export interface Column {
  /** The decimal digit. */
  digit: number;
  /** Bits it can have: a ten of hours never needs more than 2 (0-2), a ten of minutes 3 (0-5). */
  bits: number;
  /** Its bits, most significant first, `bits` long. */
  value: number[];
}

/** Hours, minutes (and seconds) as BCD columns: 15:42 → 1, 5, 4, 2. */
export function bcd(h: number, m: number, s: number | null, hour12: boolean): Column[] {
  const hh = hour12 ? h % 12 || 12 : h;
  const col = (digit: number, bits: number): Column => ({ digit, bits, value: bitsOf(digit, bits) });
  const out = [col(Math.floor(hh / 10), hour12 ? 1 : 2), col(hh % 10, 4), col(Math.floor(m / 10), 3), col(m % 10, 4)];
  if (s !== null) out.push(col(Math.floor(s / 10), 3), col(s % 10, 4));
  return out;
}

export interface Row {
  value: number;
  bits: number[];
}

/** Hours, minutes (and seconds) as plain binary rows: 15 → 01111 (5 bits for 0-23, 4 for 1-12), 42 → 101010. */
export function binaryRows(h: number, m: number, s: number | null, hour12: boolean): Row[] {
  const hh = hour12 ? h % 12 || 12 : h;
  const out = [
    { value: hh, bits: bitsOf(hh, hour12 ? 4 : 5) },
    { value: m, bits: bitsOf(m, 6) },
  ];
  if (s !== null) out.push({ value: s, bits: bitsOf(s, 6) });
  return out;
}
