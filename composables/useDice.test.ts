import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseDice, rollDice } from './useDice.ts';

describe('parseDice', () => {
  test('parses standard notation', () => {
    assert.deepEqual(parseDice('d20'), { count: 1, sides: 20, modifier: 0 });
    assert.deepEqual(parseDice('2d6'), { count: 2, sides: 6, modifier: 0 });
    assert.deepEqual(parseDice('3D8+2'), { count: 3, sides: 8, modifier: 2 });
    assert.deepEqual(parseDice('1d4 - 1'), {
      count: 1,
      sides: 4,
      modifier: -1,
    });
  });

  test('rejects invalid or excessive dice', () => {
    assert.equal(parseDice('banana'), null);
    assert.equal(parseDice('2d'), null);
    assert.equal(parseDice('0d6'), null);
    assert.equal(parseDice('1d1'), null);
    assert.equal(parseDice('101d6'), null);
    assert.equal(parseDice('1d1001'), null);
    assert.equal(parseDice('1d6+1001'), null);
  });
});

describe('rollDice', () => {
  test('rolls within range and applies the modifier', () => {
    const lowest = rollDice({ count: 3, sides: 6, modifier: 2 }, () => 0);
    assert.deepEqual(lowest, { rolls: [1, 1, 1], total: 5 });

    const highest = rollDice(
      { count: 2, sides: 20, modifier: -3 },
      () => 0.9999
    );
    assert.deepEqual(highest, { rolls: [20, 20], total: 37 });
  });
});
