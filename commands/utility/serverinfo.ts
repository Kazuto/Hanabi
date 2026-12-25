import {
  EmbedBuilder,
  SlashCommandBuilder,
  time,
  TimestampStyles,
  userMention,
} from 'discord.js';
import type { Command } from '../../core/command.ts';
import { levels, serverLevelFromXp } from '../../composables/useLevels.ts';

export default {
  data: new SlashCommandBuilder()
    .setName('serverinfo')
    .setDescription('Show information about this server'),

  async execute(interaction) {
    const { guild } = interaction;
    const server = serverLevelFromXp(levels.total(guild.id));

    const embed = new EmbedBuilder()
      .setTitle(guild.name)
      .setThumbnail(guild.iconURL({ size: 256 }))
      .setDescription(guild.description)
      .addFields(
        { name: 'Owner', value: userMention(guild.ownerId), inline: true },
        { name: 'Members', value: `${guild.memberCount}`, inline: true },
        {
          name: 'Created',
          value: time(guild.createdAt, TimestampStyles.RelativeTime),
          inline: true,
        },
        {
          name: 'Channels',
          value: `${guild.channels.cache.size}`,
          inline: true,
        },
        {
          // Excludes @everyone.
          name: 'Roles',
          value: `${guild.roles.cache.size - 1}`,
          inline: true,
        },
        {
          name: 'Boosts',
          value: `${guild.premiumSubscriptionCount ?? 0} (tier ${guild.premiumTier})`,
          inline: true,
        },
        {
          name: 'Server level',
          value: `Level ${server.level} · ${server.xp.toLocaleString()} / ${server.needed.toLocaleString()} XP to the next`,
        }
      )
      .setFooter({ text: `ID: ${guild.id}` });

    return interaction.reply({ embeds: [embed] });
  },
} satisfies Command;
