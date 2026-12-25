import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, before, describe, test } from 'node:test';
import {
  createSettingsStore,
  legacySettings,
  resolveTimezone,
} from './useSettings.ts';

describe('settings store', () => {
  let dir: string;
  let file: URL;

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), 'hanabi-'));
    file = pathToFileURL(join(dir, 'settings.json'));
  });

  after(() => rm(dir, { recursive: true, force: true }));

  test('falls back to defaults for servers without settings', async () => {
    const store = createSettingsStore(file);
    await store.load();

    assert.equal(store.has('guild'), false);
    assert.equal(store.channel('guild', 'welcome'), undefined);
    assert.equal(store.name('guild', 'memberCount'), 'Users');
    assert.equal(store.restyle('guild'), false);
  });

  test('keeps each server separate and survives a reload', async () => {
    const store = createSettingsStore(file);
    await store.load();

    await store.setChannel('mine', 'welcome', '1');
    await store.setRole('mine', 'birthday', '2');
    await store.setName('mine', 'memberCount', 'Members:');
    await store.update('mine', { restyle: true, timezone: 'Asia/Tokyo' });
    await store.setChannel('brother', 'welcome', '3');

    const reloaded = createSettingsStore(file);
    await reloaded.load();

    assert.equal(reloaded.channel('mine', 'welcome'), '1');
    assert.equal(reloaded.channel('brother', 'welcome'), '3');
    assert.equal(reloaded.role('mine', 'birthday'), '2');
    assert.equal(reloaded.name('mine', 'memberCount'), 'Members:');
    assert.equal(reloaded.timezone('mine'), 'Asia/Tokyo');
    assert.equal(reloaded.restyle('mine'), true);
    assert.equal(reloaded.restyle('brother'), false);
  });

  test('clears a setting back to its default', async () => {
    const store = createSettingsStore(file);
    await store.load();

    await store.setChannel('mine', 'welcome', undefined);
    await store.setName('mine', 'memberCount', undefined);

    assert.equal(store.channel('mine', 'welcome'), undefined);
    assert.equal(store.name('mine', 'memberCount'), 'Users');
  });
});

describe('settings helpers', () => {
  test('turns the old .env variables into settings', () => {
    assert.deepEqual(
      legacySettings({
        DISCORD_WELCOME_CHANNEL_ID: '1',
        DISCORD_STATS_CHANNEL_ID: '2',
        DISCORD_STATS_CHANNEL_NAME: 'Users:',
        DISCORD_MOD_LOG_CHANNEL_ID: '',
        DISCORD_BIRTHDAY_ROLE_ID: '3',
      }),
      {
        channels: { welcome: '1', memberCount: '2' },
        roles: { birthday: '3' },
        names: { memberCount: 'Users:' },
        restyle: true,
      }
    );
    assert.equal(legacySettings({ DISCORD_TOKEN: 'x' }), undefined);
  });

  test('recognises time zones and fixes their spelling', () => {
    assert.equal(resolveTimezone('Europe/Berlin'), 'Europe/Berlin');
    assert.equal(resolveTimezone('europe/berlin'), 'Europe/Berlin');
    assert.equal(resolveTimezone('Mars/Olympus'), undefined);
  });
});
