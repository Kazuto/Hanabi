import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { addDays, dateKey, fromLocalTime, localTime } from './useTime.ts';

const BERLIN = 'Europe/Berlin';

describe('local time', () => {
  test('reads the clock in a time zone', () => {
    // 2026-07-01 18:30 UTC is 20:30 in Berlin (summer time), a Wednesday.
    assert.deepEqual(localTime(Date.UTC(2026, 6, 1, 18, 30), BERLIN), {
      year: 2026,
      month: 7,
      day: 1,
      hour: 20,
      minute: 30,
      weekday: 3,
    });
  });

  test('converts a wall-clock time to a timestamp, in summer and winter', () => {
    const summer = { year: 2026, month: 7, day: 1, hour: 20, minute: 0 };
    const winter = { year: 2026, month: 1, day: 15, hour: 20, minute: 0 };

    assert.equal(fromLocalTime(summer, BERLIN), Date.UTC(2026, 6, 1, 18, 0));
    assert.equal(fromLocalTime(winter, BERLIN), Date.UTC(2026, 0, 15, 19, 0));
  });

  test('handles the night the clocks change', () => {
    // Clocks go from 3:00 back to 2:00 on 2026-10-25; 12:00 is after that.
    const after = { year: 2026, month: 10, day: 25, hour: 12, minute: 0 };
    assert.equal(fromLocalTime(after, BERLIN), Date.UTC(2026, 9, 25, 11, 0));
  });

  test('adds days across months and years', () => {
    const newYearsEve = { year: 2026, month: 12, day: 31 };

    assert.deepEqual(addDays(newYearsEve, 1), { year: 2027, month: 1, day: 1 });
    assert.equal(dateKey(addDays(newYearsEve, -30)), '2026-12-01');
  });
});
