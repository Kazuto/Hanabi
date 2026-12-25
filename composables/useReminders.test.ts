import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, before, describe, test } from 'node:test';
import { createReminderStore } from './useReminders.ts';

describe('reminder store', () => {
  let dir: string;
  let file: URL;

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), 'hanabi-'));
    file = pathToFileURL(join(dir, 'nested', 'reminders.json'));
  });

  after(() => rm(dir, { recursive: true, force: true }));

  test('starts empty when there is no file yet', async () => {
    const store = createReminderStore(file);
    await store.load();

    assert.deepEqual(store.forUser('alice'), []);
  });

  test('persists reminders across reloads', async () => {
    const store = createReminderStore(file);
    await store.load();

    const later = await store.add({
      userId: 'alice',
      channelId: 'general',
      message: 'later',
      dueAt: Date.now() + 60_000,
    });
    const sooner = await store.add({
      userId: 'alice',
      channelId: 'general',
      message: 'sooner',
      dueAt: Date.now() + 1_000,
    });
    await store.add({
      userId: 'bob',
      channelId: 'general',
      message: 'not alice',
      dueAt: Date.now(),
    });

    const reloaded = createReminderStore(file);
    await reloaded.load();

    assert.deepEqual(
      reloaded.forUser('alice').map((reminder) => reminder.id),
      [sooner.id, later.id]
    );
  });

  test('returns only due reminders and removes them', async () => {
    const store = createReminderStore(file);
    await store.load();

    const due = store.due();
    assert.deepEqual(
      due.map((reminder) => reminder.message),
      ['not alice']
    );

    assert.equal(await store.remove(due[0]!.id), true);
    assert.equal(await store.remove('missing'), false);

    const saved = JSON.parse(await readFile(file, 'utf8')) as unknown[];
    assert.equal(saved.length, 2);
  });
});
