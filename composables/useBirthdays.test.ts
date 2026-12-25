import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, before, describe, test } from 'node:test';
import {
  createBirthdayStore,
  daysUntil,
  isBirthdayOn,
  isValidBirthday,
} from './useBirthdays.ts';

describe('birthday dates', () => {
  test('rejects days that a month never has', () => {
    assert.equal(isValidBirthday({ month: 2, day: 29 }), true);
    assert.equal(isValidBirthday({ month: 2, day: 30 }), false);
    assert.equal(isValidBirthday({ month: 4, day: 31 }), false);
    assert.equal(isValidBirthday({ month: 13, day: 1 }), false);
  });

  test('celebrates February 29th on the 28th outside leap years', () => {
    const leapDay = { month: 2, day: 29 };

    assert.equal(
      isBirthdayOn(leapDay, { year: 2027, month: 2, day: 28 }),
      true
    );
    assert.equal(
      isBirthdayOn(leapDay, { year: 2028, month: 2, day: 28 }),
      false
    );
    assert.equal(
      isBirthdayOn(leapDay, { year: 2028, month: 2, day: 29 }),
      true
    );
  });

  test('counts the days until the next birthday', () => {
    const today = { year: 2026, month: 12, day: 25 };

    assert.equal(daysUntil({ month: 12, day: 25 }, today), 0);
    assert.equal(daysUntil({ month: 12, day: 26 }, today), 1);
    assert.equal(daysUntil({ month: 1, day: 1 }, today), 7);
    assert.equal(daysUntil({ month: 12, day: 24 }, today), 364);
  });
});

describe('birthday store', () => {
  let dir: string;
  let file: URL;

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), 'hanabi-'));
    file = pathToFileURL(join(dir, 'birthdays.json'));
  });

  after(() => rm(dir, { recursive: true, force: true }));

  test('lists birthdays soonest first and remembers them', async () => {
    const store = createBirthdayStore(file);
    await store.load();

    await store.set('guild', 'alice', { month: 3, day: 14 });
    await store.set('guild', 'bob', { month: 1, day: 2 });
    await store.set('guild', 'carol', { month: 12, day: 25 });
    await store.markCelebrated('guild', { year: 2026, month: 12, day: 25 });

    const reloaded = createBirthdayStore(file);
    await reloaded.load();

    const today = { year: 2026, month: 12, day: 25 };
    assert.deepEqual(
      reloaded.upcoming('guild', today).map(({ userId }) => userId),
      ['carol', 'bob', 'alice']
    );
    assert.equal(reloaded.celebratedOn('guild'), '2026-12-25');
    assert.equal(await reloaded.remove('guild', 'bob'), true);
    assert.equal(await reloaded.remove('guild', 'bob'), false);
  });
});
