import type { GuildMember, PartialGuildMember } from 'discord.js';
import { updateMemberCount } from '../composables/useUpdateStats.ts';

export default (member: GuildMember | PartialGuildMember) => {
  console.info(`${member.user.tag} left the server.`);

  updateMemberCount(member.client);
};
