import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bcd, binaryRows, bitsOf } from './binary.ts';

test('bits, most significant first', () => {
  assert.deepEqual(bitsOf(5, 4), [0, 1, 0, 1]);
  assert.deepEqual(bitsOf(0, 3), [0, 0, 0]);
  assert.deepEqual(bitsOf(42, 6), [1, 0, 1, 0, 1, 0]);
});

test('BCD: a column per digit, with only the bits each digit can need', () => {
  const cols = bcd(15, 42, 7, false);
  assert.deepEqual(cols.map((c) => c.digit), [1, 5, 4, 2, 0, 7]);
  assert.deepEqual(cols.map((c) => c.bits), [2, 4, 3, 4, 3, 4]);
  assert.deepEqual(cols[1]!.value, [0, 1, 0, 1]);
  assert.deepEqual(cols[2]!.value, [1, 0, 0]);
  assert.equal(bcd(23, 59, null, false).length, 4);
  // Every time round-trips.
  for (let h = 0; h < 24; h++)
    for (let m = 0; m < 60; m++) {
      const c = bcd(h, m, null, false);
      const val = (i: number) => c[i]!.value.reduce((a, b) => a * 2 + b, 0);
      assert.equal(val(0) * 10 + val(1), h);
      assert.equal(val(2) * 10 + val(3), m);
    }
});

test('12 hours: 1 to 12, the ten of hours a single bit', () => {
  assert.deepEqual(bcd(0, 5, null, true).map((c) => c.digit), [1, 2, 0, 5]);
  assert.deepEqual(bcd(15, 5, null, true).map((c) => c.digit), [0, 3, 0, 5]);
  assert.equal(bcd(15, 5, null, true)[0]!.bits, 1);
});

test('true binary: a row each, 5 bits for 0-23 hours, 6 for minutes and seconds', () => {
  const r = binaryRows(15, 42, 59, false);
  assert.deepEqual(r[0], { value: 15, bits: [0, 1, 1, 1, 1] });
  assert.deepEqual(r[1], { value: 42, bits: [1, 0, 1, 0, 1, 0] });
  assert.deepEqual(r[2]!.bits, [1, 1, 1, 0, 1, 1]);
  assert.deepEqual(binaryRows(13, 0, null, true)[0], { value: 1, bits: [0, 0, 0, 1] });
  assert.equal(binaryRows(13, 0, null, true).length, 2);
});
