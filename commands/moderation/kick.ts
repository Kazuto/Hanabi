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

export default {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kick a member from the server')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption((option) =>
      option
        .setName('member')
        .setDescription('The member to kick')
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('reason')
        .setDescription('Why they are being kicked')
        .setMaxLength(400)
    ),

  async execute(interaction) {
    const target = interaction.options.getMember('member');
    const reason = interaction.options.getString('reason');

    if (!target) {
      return interaction.reply(ephemeral("That user isn't in this server."));
    }

    const problem = checkHierarchy(interaction.member, target, 'kick');
    if (problem) return interaction.reply(ephemeral(problem));
    if (!target.kickable) {
      return interaction.reply(ephemeral(botCannot('kick', target)));
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    // DM first, since I can't reach them anymore once they're gone.
    const notified = await notifyUser(
      target.user,
      `You were kicked from **${interaction.guild.name}**.`,
      reason
    );

    await target.kick(auditReason(interaction.member, reason));

    await logToModLog(interaction.guild, {
      title: 'Member kicked',
      color: Colors.Orange,
      user: target.user,
      moderator: interaction.user,
      reason,
    });

    return interaction.editReply(
      `Kicked ${target.user.username}.${notified ? '' : " I couldn't DM them."}`
    );
  },
} satisfies Command;
