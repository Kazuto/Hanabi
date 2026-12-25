import {
  Colors,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  time,
  TimestampStyles,
} from 'discord.js';
import { ephemeral } from '../../core/command.ts';
import type { Command } from '../../core/command.ts';
import {
  formatDuration,
  parseDuration,
} from '../../composables/useDuration.ts';
import { logToModLog } from '../../composables/useModLog.ts';
import {
  auditReason,
  botCannot,
  checkHierarchy,
  notifyUser,
} from '../../composables/useModeration.ts';

const MAX_TIMEOUT = 28 * 24 * 60 * 60 * 1000;

export default {
  data: new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Temporarily mute a member, or lift their timeout')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addSubcommand((subcommand) =>
      subcommand
        .setName('set')
        .setDescription('Time out a member')
        .addUserOption((option) =>
          option
            .setName('member')
            .setDescription('The member to time out')
            .setRequired(true)
        )
        .addStringOption((option) =>
          option
            .setName('duration')
            .setDescription('How long, e.g. 10m, 1h, 1d (max 28d)')
            .setRequired(true)
        )
        .addStringOption((option) =>
          option
            .setName('reason')
            .setDescription('Why they are being timed out')
            .setMaxLength(400)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('clear')
        .setDescription("Lift a member's timeout early")
        .addUserOption((option) =>
          option
            .setName('member')
            .setDescription('The member to un-mute')
            .setRequired(true)
        )
        .addStringOption((option) =>
          option
            .setName('reason')
            .setDescription('Why the timeout is being lifted')
            .setMaxLength(400)
        )
    ),

  async execute(interaction) {
    const target = interaction.options.getMember('member');
    const reason = interaction.options.getString('reason');

    if (!target) {
      return interaction.reply(ephemeral("That user isn't in this server."));
    }

    const problem = checkHierarchy(interaction.member, target, 'time out');
    if (problem) return interaction.reply(ephemeral(problem));
    if (!target.moderatable) {
      return interaction.reply(ephemeral(botCannot('time out', target)));
    }

    if (interaction.options.getSubcommand() === 'clear') {
      if (!target.isCommunicationDisabled()) {
        return interaction.reply(ephemeral(`${target} isn't timed out.`));
      }

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      await target.timeout(null, auditReason(interaction.member, reason));

      await logToModLog(interaction.guild, {
        title: 'Timeout lifted',
        color: Colors.Green,
        user: target.user,
        moderator: interaction.user,
        reason,
      });

      return interaction.editReply(
        `Lifted the timeout for ${target.user.username}.`
      );
    }

    const duration = parseDuration(
      interaction.options.getString('duration', true)
    );

    if (!duration || duration > MAX_TIMEOUT) {
      return interaction.reply(
        ephemeral(
          'Give me a duration like `10m`, `2h` or `3d`. The maximum is 28 days.'
        )
      );
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    await target.timeout(duration, auditReason(interaction.member, reason));

    const until = time(
      Math.floor((Date.now() + duration) / 1000),
      TimestampStyles.RelativeTime
    );

    const notified = await notifyUser(
      target.user,
      `You were timed out in **${interaction.guild.name}** for ${formatDuration(duration)}.`,
      reason
    );

    await logToModLog(interaction.guild, {
      title: 'Member timed out',
      color: Colors.Yellow,
      user: target.user,
      moderator: interaction.user,
      reason,
      fields: [{ name: 'Ends', value: until, inline: true }],
    });

    return interaction.editReply(
      `Timed out ${target.user.username} for ${formatDuration(duration)} (ends ${until}).${notified ? '' : " I couldn't DM them."}`
    );
  },
} satisfies Command;
