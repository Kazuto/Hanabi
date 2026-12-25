import type { GuildChannel } from 'discord.js';
import { restyleChannel } from '../composables/useRestyle.ts';

// Discord also reports a channel as "created" when I'm given access to an
// existing one. Only restyle channels that are actually new.
const MAX_AGE = 60_000;

export default async (channel: GuildChannel) => {
  if (Date.now() - channel.createdTimestamp > MAX_AGE) return;

  await restyleChannel(channel);
};
