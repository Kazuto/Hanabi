import type { GuildMember } from 'discord.js';
import config from '../core/config.ts';

export const welcome = async (member: GuildMember) => {
  if (!config.welcomeChannelId) return;

  const channel = member.guild.channels.cache.get(config.welcomeChannelId);

  if (!channel?.isSendable()) return;

  await channel.send(`Welcome to the server, ${member}!`);
};
