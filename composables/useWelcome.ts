import type { GuildMember } from 'discord.js';
import { settingChannel } from './useSettings.ts';

export const welcome = async (member: GuildMember) => {
  const channel = settingChannel(member.guild, 'welcome');

  if (!channel?.isSendable()) return;

  await channel.send(`Welcome to the server, ${member}!`);
};
