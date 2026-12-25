import type { DMChannel, NonThreadGuildBasedChannel } from 'discord.js';
import { restyleChannel } from '../composables/useRestyle.ts';

type Channel = DMChannel | NonThreadGuildBasedChannel;

// Permission and topic changes are updates too, so only react to new names.
export default async (oldChannel: Channel, newChannel: Channel) => {
  if (oldChannel.isDMBased() || newChannel.isDMBased()) return;
  if (oldChannel.name === newChannel.name) return;

  await restyleChannel(newChannel);
};
