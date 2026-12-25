import { Colors, time, TimestampStyles } from 'discord.js';
import type { GuildMember } from 'discord.js';
import { logToModLog } from '../composables/useModLog.ts';
import { updateMemberCount } from '../composables/useUpdateStats.ts';
import { welcome } from '../composables/useWelcome.ts';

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

  // Members who still have to accept the rules are welcomed once they do.
  if (!member.pending) await welcome(member);
};
