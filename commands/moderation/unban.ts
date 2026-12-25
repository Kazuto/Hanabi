import {
  Colors,
  DiscordAPIError,
  MessageFlags,
  PermissionFlagsBits,
  RESTJSONErrorCodes,
  SlashCommandBuilder,
} from 'discord.js';
import type { Command } from '../../core/command.ts';
import { logToModLog } from '../../composables/useModLog.ts';
import { auditReason } from '../../composables/useModeration.ts';

export default {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Lift a ban')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('The banned user (paste their ID)')
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('reason')
        .setDescription('Why the ban is being lifted')
        .setMaxLength(400)
    ),

  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason');

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    try {
      await interaction.guild.bans.remove(
        user,
        auditReason(interaction.member, reason)
      );
    } catch (error) {
      if (
        error instanceof DiscordAPIError &&
        error.code === RESTJSONErrorCodes.UnknownBan
      ) {
        return interaction.editReply(`${user.username} isn't banned.`);
      }

      throw error;
    }

    await logToModLog(interaction.guild, {
      title: 'User unbanned',
      color: Colors.Green,
      user,
      moderator: interaction.user,
      reason,
    });

    return interaction.editReply(`Unbanned ${user.username}.`);
  },
} satisfies Command;
