import { ChannelType } from 'discord.js';
import type { GuildChannel } from 'discord.js';
import { toCategoryName, toSmallCaps } from '../composables/useChannelNames.ts';
import { settings } from '../composables/useSettings.ts';

// Discord also reports a channel as "created" when I'm given access to an
// existing one. Only restyle channels that are actually new.
const MAX_AGE = 60_000;

export default async (channel: GuildChannel) => {
  if (!settings.restyle(channel.guild.id)) return;
  if (Date.now() - channel.createdTimestamp > MAX_AGE) return;

  // E.g. a private channel I wasn't added to.
  if (!channel.manageable) return;

  const name =
    channel.type === ChannelType.GuildCategory
      ? toCategoryName(channel.name)
      : toSmallCaps(channel.name);

  const original = channel.name;

  if (name === original) return;

  await channel.setName(name, "Match the server's naming style");
  console.info(`Renamed new channel "${original}" to "${name}"`);
};
