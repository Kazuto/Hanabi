import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, before, describe, test } from 'node:test';
import {
  createLevelStore,
  levelFromXp,
  serverLevelFromXp,
  xpToNextLevel,
} from './useLevels.ts';

describe('levelFromXp', () => {
  test('starts at level 0', () => {
    assert.deepEqual(levelFromXp(0), { level: 0, xp: 0, needed: 100 });
    assert.deepEqual(levelFromXp(99), { level: 0, xp: 99, needed: 100 });
  });

  test('levels up exactly at the threshold', () => {
    assert.equal(levelFromXp(100).level, 1);
    assert.equal(levelFromXp(100 + xpToNextLevel(1)).level, 2);
    assert.equal(levelFromXp(100 + xpToNextLevel(1) - 1).level, 1);
  });

  test('server levels take 10× the XP', () => {
    assert.equal(serverLevelFromXp(999).level, 0);
    assert.equal(serverLevelFromXp(1000).level, 1);
    assert.equal(
      serverLevelFromXp(10 * (100 + xpToNextLevel(1))).level,
      levelFromXp(100 + xpToNextLevel(1)).level
    );
  });

  test('gets steeper with each level', () => {
    for (let level = 0; level < 50; level++) {
      assert.ok(xpToNextLevel(level + 1) > xpToNextLevel(level));
    }
  });
});

describe('level store', () => {
  let dir: string;
  let file: URL;

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), 'hanabi-'));
    file = pathToFileURL(join(dir, 'levels.json'));
  });

  after(() => rm(dir, { recursive: true, force: true }));

  test('adds XP, never below zero, and ranks by XP', () => {
    const store = createLevelStore(file);

    assert.deepEqual(store.add('g', 'alice', 50), { before: 0, after: 50 });
    assert.deepEqual(store.add('g', 'alice', -80), { before: 50, after: 0 });

    store.add('g', 'alice', 300);
    store.add('g', 'bob', 500);
    store.add('other-guild', 'carol', 9000);

    assert.deepEqual(
      store.ranking('g').map((entry) => entry.userId),
      ['bob', 'alice']
    );
    assert.equal(store.total('g'), 800);
    assert.equal(store.total('other-guild'), 9000);
  });

  test('persists XP and rewards across reloads', async () => {
    const store = createLevelStore(file);

    store.add('g', 'alice', 120);
    await store.setReward('g', 10, 'role-10');
    await store.setReward('g', 5, 'role-5');
    await store.flush();

    const reloaded = createLevelStore(file);
    await reloaded.load();

    assert.equal(reloaded.xp('g', 'alice'), 120);
    assert.deepEqual(reloaded.rewards('g'), [
      { level: 5, roleId: 'role-5' },
      { level: 10, roleId: 'role-10' },
    ]);

    assert.equal(await reloaded.removeReward('g', 5), true);
    assert.equal(await reloaded.removeReward('g', 5), false);
  });

  test('reset removes the member from the ranking', () => {
    const store = createLevelStore(file);

    store.add('g', 'alice', 120);
    store.reset('g', 'alice');

    assert.equal(store.xp('g', 'alice'), 0);
    assert.deepEqual(store.ranking('g'), []);
  });
});
