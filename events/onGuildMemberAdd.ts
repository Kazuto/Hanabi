import { Colors, time, TimestampStyles } from 'discord.js';
import type { GuildMember } from 'discord.js';
import { logToModLog } from '../composables/useModLog.ts';
import { updateMemberCount } from '../composables/useUpdateStats.ts';
import config from '../core/config.ts';

export default async (member: GuildMember) => {
  updateMemberCount(member.client);

  await logToModLog(member.guild, {
    title: 'Member joined',
    color: Colors.Green,
    user: member.user,
    fields: [
      {
        name: 'Account created',
        value: time(member.user.createdAt, TimestampStyles.RelativeTime),
      },
    ],
  });

  if (!config.welcomeChannelId) return;

  const channel = member.guild.channels.cache.get(config.welcomeChannelId);

  if (!channel?.isSendable()) return;

  await channel.send(`Welcome to the server, ${member}!`);
};
