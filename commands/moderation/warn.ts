import {
  Colors,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  time,
  TimestampStyles,
  userMention,
} from 'discord.js';
import { ephemeral } from '../../core/command.ts';
import type { Command } from '../../core/command.ts';
import { logToModLog } from '../../composables/useModLog.ts';
import { checkHierarchy, notifyUser } from '../../composables/useModeration.ts';
import { warnings } from '../../composables/useWarnings.ts';

// From this many warnings on, I suggest a timeout.
const TIMEOUT_HINT_AT = 3;

export default {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Warn members and keep track of their warnings')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addSubcommand((subcommand) =>
      subcommand
        .setName('add')
        .setDescription('Warn a member')
        .addUserOption((option) =>
          option
            .setName('member')
            .setDescription('The member to warn')
            .setRequired(true)
        )
        .addStringOption((option) =>
          option
            .setName('reason')
            .setDescription('What they did')
            .setMaxLength(400)
            .setRequired(true)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('list')
        .setDescription("Show someone's warnings")
        .addUserOption((option) =>
          option
            .setName('user')
            .setDescription('Whose warnings to show')
            .setRequired(true)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('remove')
        .setDescription('Remove a warning')
        .addStringOption((option) =>
          option
            .setName('warning')
            .setDescription('The warning to remove')
            .setAutocomplete(true)
            .setRequired(true)
        )
    ),

  async execute(interaction) {
    const { guild } = interaction;

    switch (interaction.options.getSubcommand()) {
      case 'add': {
        const target = interaction.options.getMember('member');
        const reason = interaction.options.getString('reason', true);

        if (!target) {
          return interaction.reply(
            ephemeral("That user isn't in this server.")
          );
        }

        const problem = checkHierarchy(interaction.member, target, 'warn');
        if (problem) return interaction.reply(ephemeral(problem));

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        await warnings.add(guild.id, {
          userId: target.id,
          moderatorId: interaction.user.id,
          reason,
        });

        const count = warnings.forUser(guild.id, target.id).length;

        const notified = await notifyUser(
          target.user,
          `You were warned in **${guild.name}**. This is warning #${count}.`,
          reason
        );

        await logToModLog(guild, {
          title: 'Member warned',
          color: Colors.Orange,
          user: target.user,
          moderator: interaction.user,
          reason,
          fields: [{ name: 'Warnings', value: `${count}`, inline: true }],
        });

        const hint =
          count >= TIMEOUT_HINT_AT
            ? `\nThat's ${count} warnings now. Maybe it's time for \`/timeout set\`.`
            : '';

        return interaction.editReply(
          `Warned ${target.user.username} (warning #${count}).${notified ? '' : " I couldn't DM them."}${hint}`
        );
      }

      case 'list': {
        const user = interaction.options.getUser('user', true);
        const list = warnings.forUser(guild.id, user.id);

        if (list.length === 0) {
          return interaction.reply(
            ephemeral(`${user.username} has no warnings.`)
          );
        }

        const lines = list.map(
          (warning) =>
            `\`${warning.id}\` ${time(Math.floor(warning.createdAt / 1000), TimestampStyles.RelativeTime)} by ${userMention(warning.moderatorId)}: ${warning.reason}`
        );

        return interaction.reply(
          ephemeral(
            `**${user.username}** has ${list.length} warning${list.length === 1 ? '' : 's'}:\n${lines.join('\n')}`.slice(
              0,
              2000
            )
          )
        );
      }

      case 'remove': {
        const removed = await warnings.remove(
          guild.id,
          interaction.options.getString('warning', true)
        );

        if (!removed) {
          return interaction.reply(ephemeral("I couldn't find that warning."));
        }

        const user = await interaction.client.users
          .fetch(removed.userId)
          .catch(() => undefined);

        await logToModLog(guild, {
          title: 'Warning removed',
          color: Colors.Green,
          user,
          moderator: interaction.user,
          fields: [{ name: 'Warning was', value: removed.reason }],
        });

        return interaction.reply(
          ephemeral(`Removed warning \`${removed.id}\`.`)
        );
      }
    }
  },

  async autocomplete(interaction) {
    const { guild } = interaction;
    const query = interaction.options.getFocused().toLowerCase();

    const choices = warnings
      .all(guild.id)
      .map((warning) => {
        const name =
          guild.members.cache.get(warning.userId)?.user.username ??
          warning.userId;

        return {
          name: `${name}: ${warning.reason}`.slice(0, 100),
          value: warning.id,
        };
      })
      .filter(({ name, value }) =>
        `${name} ${value}`.toLowerCase().includes(query)
      )
      .slice(0, 25);

    await interaction.respond(choices);
  },
} satisfies Command;
