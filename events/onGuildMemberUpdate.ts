import type { GuildMember, PartialGuildMember } from 'discord.js';
import { welcome } from '../composables/useWelcome.ts';

// With rules screening, members join as "pending" and only become full
// members once they accept the rules.
export default async (
  oldMember: GuildMember | PartialGuildMember,
  newMember: GuildMember
) => {
  if (oldMember.pending && !newMember.pending) await welcome(newMember);
};
