import type { Message } from 'discord.js';
import { awardMessageXp } from '../composables/useLevelUps.ts';

export default async (message: Message) => {
  if (!message.inGuild() || message.system) return;
  if (message.author.bot || message.webhookId) return;
  if (!message.member) return;

  await awardMessageXp(message.member);
};
