import {
  Colors,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { ephemeral } from '../../core/command.ts';
import type { Command } from '../../core/command.ts';
import { logToModLog } from '../../composables/useModLog.ts';
import {
  auditReason,
  botCannot,
  checkHierarchy,
  notifyUser,
} from '../../composables/useModeration.ts';

const HOUR = 60 * 60;

export default {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban a user from the server')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription(
          'The user to ban (works for people not in the server too)'
        )
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('reason')
        .setDescription('Why they are being banned')
        .setMaxLength(400)
    )
    .addIntegerOption((option) =>
      option
        .setName('delete_messages')
        .setDescription('Delete their recent messages')
        .addChoices(
          { name: "Don't delete any", value: 0 },
          { name: 'Previous hour', value: HOUR },
          { name: 'Previous 24 hours', value: 24 * HOUR },
          { name: 'Previous 3 days', value: 3 * 24 * HOUR },
          { name: 'Previous 7 days', value: 7 * 24 * HOUR }
        )
    ),

  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const target = interaction.options.getMember('user');
    const reason = interaction.options.getString('reason');
    const deleteMessageSeconds =
      interaction.options.getInteger('delete_messages') ?? 0;

    if (target) {
      const problem = checkHierarchy(interaction.member, target, 'ban');
      if (problem) return interaction.reply(ephemeral(problem));
      if (!target.bannable) {
        return interaction.reply(ephemeral(botCannot('ban', target)));
      }
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const notified =
      target !== null &&
      (await notifyUser(
        user,
        `You were banned from **${interaction.guild.name}**.`,
        reason
      ));

    await interaction.guild.bans.create(user, {
      reason: auditReason(interaction.member, reason),
      deleteMessageSeconds,
    });

    await logToModLog(interaction.guild, {
      title: 'User banned',
      color: Colors.Red,
      user,
      moderator: interaction.user,
      reason,
    });

    return interaction.editReply(
      `Banned ${user.username}.${target && !notified ? " I couldn't DM them." : ''}`
    );
  },
} satisfies Command;
