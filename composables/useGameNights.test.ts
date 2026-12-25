import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseDay, parseTime } from './useGameNights.ts';

// Friday, December 25th 2026.
const today = { year: 2026, month: 12, day: 25, weekday: 5 };

describe('game night dates', () => {
  test('understands times', () => {
    assert.deepEqual(parseTime('20:00'), { hour: 20, minute: 0 });
    assert.deepEqual(parseTime('8.30'), { hour: 8, minute: 30 });
    assert.deepEqual(parseTime('21'), { hour: 21, minute: 0 });
    assert.equal(parseTime('24:00'), null);
    assert.equal(parseTime('8pm'), null);
  });

  test('understands relative days and weekdays', () => {
    assert.deepEqual(parseDay('today', today), {
      year: 2026,
      month: 12,
      day: 25,
    });
    assert.deepEqual(parseDay('Tomorrow', today), {
      year: 2026,
      month: 12,
      day: 26,
    });
    assert.deepEqual(parseDay('friday', today), {
      year: 2026,
      month: 12,
      day: 25,
    });
    assert.deepEqual(parseDay('mon', today), {
      year: 2026,
      month: 12,
      day: 28,
    });
    assert.deepEqual(parseDay('thursday', today), {
      year: 2026,
      month: 12,
      day: 31,
    });
    assert.equal(parseDay('fr', today), null);
  });

  test('understands dates and rolls past ones into next year', () => {
    assert.deepEqual(parseDay('27.12.', today), {
      year: 2026,
      month: 12,
      day: 27,
    });
    assert.deepEqual(parseDay('3.1', today), { year: 2027, month: 1, day: 3 });
    assert.deepEqual(parseDay('1.3.2027', today), {
      year: 2027,
      month: 3,
      day: 1,
    });
    assert.deepEqual(parseDay('2027-01-03', today), {
      year: 2027,
      month: 1,
      day: 3,
    });
    assert.equal(parseDay('30.2.', today), null);
  });
});
