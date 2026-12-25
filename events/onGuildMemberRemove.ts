import { Colors, time, TimestampStyles } from 'discord.js';
import type { GuildMember, PartialGuildMember } from 'discord.js';
import { logToModLog } from '../composables/useModLog.ts';
import { updateMemberCount } from '../composables/useUpdateStats.ts';

export default async (member: GuildMember | PartialGuildMember) => {
  console.info(`${member.user.tag} left the server.`);

  updateMemberCount(member.client);

  await logToModLog(member.guild, {
    title: 'Member left',
    color: Colors.DarkGrey,
    user: member.user,
    fields: member.joinedAt
      ? [
          {
            name: 'Joined',
            value: time(member.joinedAt, TimestampStyles.RelativeTime),
          },
        ]
      : [],
  });
};
