import { EmbedBuilder } from 'discord.js';
import type { APIEmbedField, ColorResolvable, Guild, User } from 'discord.js';
import { settingChannel } from './useSettings.ts';

interface ModLogEntry {
  title: string;
  color: ColorResolvable;
  user?: User;
  moderator?: User;
  reason?: string | null;
  fields?: APIEmbedField[];
}

export const logToModLog = async (
  guild: Guild,
  { title, color, user, moderator, reason, fields = [] }: ModLogEntry
) => {
  const channel = settingChannel(guild, 'modLog');

  if (!channel?.isSendable()) return;

  const embed = new EmbedBuilder()
    .setTitle(title)
    .setColor(color)
    .setTimestamp();

  if (user) {
    embed.setThumbnail(user.displayAvatarURL()).addFields({
      name: 'User',
      value: `${user} (${user.username}, \`${user.id}\`)`,
    });
  }

  if (moderator) {
    embed.addFields({ name: 'Moderator', value: `${moderator}`, inline: true });
  }

  if (reason !== undefined) {
    embed.addFields({
      name: 'Reason',
      value: reason ?? 'No reason given',
      inline: true,
    });
  }

  embed.addFields(fields);

  await channel
    .send({ embeds: [embed] })
    .catch((error) => console.error('Failed to write to mod log:', error));
};
