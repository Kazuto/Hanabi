import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { toCategoryName, toSmallCaps } from './useChannelNames.ts';

describe('toSmallCaps', () => {
  test('matches the existing channel names', () => {
    assert.equal(toSmallCaps('off-topic'), 'ᴏғғ-ᴛᴏᴘɪᴄ');
    assert.equal(toSmallCaps('bot-commands'), 'ʙᴏᴛ-ᴄᴏᴍᴍᴀɴᴅs');
    assert.equal(toSmallCaps('Just Chatting'), 'ᴊᴜsᴛ ᴄʜᴀᴛᴛɪɴɢ');
  });

  test('leaves digits, emoji and styled names alone', () => {
    assert.equal(toSmallCaps('🎮-room-2'), '🎮-ʀᴏᴏᴍ-2');
    assert.equal(toSmallCaps('ʀᴜʟᴇs'), 'ʀᴜʟᴇs');
  });
});

describe('toCategoryName', () => {
  test('uppercases and wraps the name, keeping a leading emoji', () => {
    assert.equal(toCategoryName('💬 chat'), '💬「CHAT」');
    assert.equal(toCategoryName("🍜Kazuto's Dojo"), "🍜「KAZUTO'S DOJO」");
    assert.equal(toCategoryName('music'), '「MUSIC」');
    assert.equal(toCategoryName('👩‍💻 dev'), '👩‍💻「DEV」');
  });

  test('leaves already formatted or emoji-only names alone', () => {
    assert.equal(toCategoryName('⚡「STATISTICS」'), '⚡「STATISTICS」');
    assert.equal(toCategoryName('🎤'), '🎤');
  });
});
