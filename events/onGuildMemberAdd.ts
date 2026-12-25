import type { GuildMember } from 'discord.js';
import { updateMemberCount } from '../composables/useUpdateStats.ts';
import config from '../core/config.ts';

export default async (member: GuildMember) => {
  updateMemberCount(member.client);

  if (!config.welcomeChannelId) return;

  const channel = member.guild.channels.cache.get(config.welcomeChannelId);

  if (!channel?.isSendable()) return;

  await channel.send(`Welcome to the server, ${member}!`);
};
