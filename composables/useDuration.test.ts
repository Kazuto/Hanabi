import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { formatDuration, parseDuration } from './useDuration.ts';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('parseDuration', () => {
  test('parses single units', () => {
    assert.equal(parseDuration('30s'), 30 * 1000);
    assert.equal(parseDuration('10m'), 10 * MINUTE);
    assert.equal(parseDuration('2h'), 2 * HOUR);
    assert.equal(parseDuration('3d'), 3 * DAY);
    assert.equal(parseDuration('1w'), 7 * DAY);
  });

  test('parses combined and spelled-out units', () => {
    assert.equal(parseDuration('1h30m'), HOUR + 30 * MINUTE);
    assert.equal(parseDuration('1 hour 30 minutes'), HOUR + 30 * MINUTE);
    assert.equal(parseDuration('2 days, 4 hrs'), 2 * DAY + 4 * HOUR);
    assert.equal(parseDuration('1 week and 2 days'), 9 * DAY);
    assert.equal(parseDuration('5 MIN'), 5 * MINUTE);
  });

  test('rejects nonsense', () => {
    assert.equal(parseDuration(''), null);
    assert.equal(parseDuration('soon'), null);
    assert.equal(parseDuration('10'), null);
    assert.equal(parseDuration('m10'), null);
    assert.equal(parseDuration('10 parsecs'), null);
    assert.equal(parseDuration('0m'), null);
    assert.equal(parseDuration('-5m'), null);
  });
});

describe('formatDuration', () => {
  test('formats with the largest units first', () => {
    assert.equal(formatDuration(90 * MINUTE), '1h 30m');
    assert.equal(formatDuration(28 * DAY), '28d');
    assert.equal(formatDuration(DAY + 5 * 1000), '1d 5s');
  });

  test('rounds to seconds and clamps negatives', () => {
    assert.equal(formatDuration(1499), '1s');
    assert.equal(formatDuration(-5000), '0s');
  });
});
