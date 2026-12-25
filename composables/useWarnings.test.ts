import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, before, describe, test } from 'node:test';
import { createWarningStore } from './useWarnings.ts';

describe('warning store', () => {
  let dir: string;
  let file: URL;

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), 'hanabi-'));
    file = pathToFileURL(join(dir, 'warnings.json'));
  });

  after(() => rm(dir, { recursive: true, force: true }));

  test('keeps warnings per member and server across reloads', async () => {
    const store = createWarningStore(file);
    await store.load();

    const first = await store.add('guild', {
      userId: 'alice',
      moderatorId: 'mod',
      reason: 'spam',
    });
    await store.add('guild', {
      userId: 'bob',
      moderatorId: 'mod',
      reason: 'rude',
    });
    await store.add('other', {
      userId: 'alice',
      moderatorId: 'mod',
      reason: 'x',
    });

    const reloaded = createWarningStore(file);
    await reloaded.load();

    assert.deepEqual(
      reloaded.forUser('guild', 'alice').map(({ id }) => id),
      [first.id]
    );
    assert.equal(reloaded.all('guild').length, 2);
  });

  test('removes a warning by ID', async () => {
    const store = createWarningStore(file);
    await store.load();

    const [warning] = store.forUser('guild', 'alice');

    assert.equal((await store.remove('guild', warning!.id))?.reason, 'spam');
    assert.equal(await store.remove('guild', warning!.id), undefined);
    assert.deepEqual(store.forUser('guild', 'alice'), []);
  });
});
