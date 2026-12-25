import { ChannelType } from 'discord.js';
import type { GuildChannel } from 'discord.js';
import { toCategoryName, toSmallCaps } from './useChannelNames.ts';
import { settings } from './useSettings.ts';

/** Renames a channel to the server's naming style, if it uses one. */
export const restyleChannel = async (channel: GuildChannel) => {
  if (!settings.restyle(channel.guild.id)) return;

  // E.g. a private channel I wasn't added to.
  if (!channel.manageable) return;

  const name =
    channel.type === ChannelType.GuildCategory
      ? toCategoryName(channel.name)
      : toSmallCaps(channel.name);

  const original = channel.name;

  // Also keeps my own rename from setting off another one.
  if (name === original) return;

  await channel.setName(name, "Match the server's naming style");
  console.info(
    `Renamed channel "${original}" to "${name}" in ${channel.guild.name}`
  );
};
