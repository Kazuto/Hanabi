import { setTimeout as sleep } from 'node:timers/promises';
import type { AnyThreadChannel } from 'discord.js';
import { settings } from '../composables/useSettings.ts';

const VOTES = ['👍', '👎'];

export default async (thread: AnyThreadChannel, newlyCreated: boolean) => {
  if (
    !newlyCreated ||
    thread.parentId !== settings.channel(thread.guild.id, 'suggestions')
  ) {
    return;
  }

  // The post's first message can arrive a moment after the post itself.
  const message = await thread.fetchStarterMessage().catch(async () => {
    await sleep(2000);
    return thread.fetchStarterMessage();
  });

  if (!message) return;

  for (const emoji of VOTES) await message.react(emoji);
};
