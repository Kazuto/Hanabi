import {
  EmbedBuilder,
  SlashCommandBuilder,
  time,
  TimestampStyles,
} from 'discord.js';
import type { Command } from '../../core/command.ts';

const MAX_ROLES = 15;

export default {
  data: new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('Show information about a user')
    .addUserOption((option) =>
      option.setName('user').setDescription('Who to look up (defaults to you)')
    ),

  async execute(interaction) {
    const user = interaction.options.getUser('user') ?? interaction.user;
    const member = interaction.options.getUser('user')
      ? interaction.options.getMember('user')
      : interaction.member;

    const embed = new EmbedBuilder()
      .setTitle(member?.displayName ?? user.displayName)
      .setThumbnail((member ?? user).displayAvatarURL({ size: 256 }))
      .setColor(member?.displayColor || null)
      .addFields(
        { name: 'Username', value: user.username, inline: true },
        {
          name: 'Account created',
          value: time(user.createdAt, TimestampStyles.RelativeTime),
          inline: true,
        }
      )
      .setFooter({ text: `ID: ${user.id}${user.bot ? ' · Bot' : ''}` });

    if (member) {
      const roles = member.roles.cache
        .filter((role) => role.id !== interaction.guild.id)
        .sort((a, b) => b.position - a.position)
        .map((role) => `${role}`);

      const shown = roles.slice(0, MAX_ROLES).join(' ');
      const more =
        roles.length > MAX_ROLES ? ` +${roles.length - MAX_ROLES} more` : '';

      embed.addFields(
        {
          name: 'Joined server',
          value: member.joinedAt
            ? time(member.joinedAt, TimestampStyles.RelativeTime)
            : 'Unknown',
          inline: true,
        },
        { name: `Roles (${roles.length})`, value: shown + more || 'None' }
      );
    }

    return interaction.reply({ embeds: [embed] });
  },
} satisfies Command;
