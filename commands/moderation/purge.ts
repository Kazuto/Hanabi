import {
  Colors,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { ephemeral } from '../../core/command.ts';
import type { Command } from '../../core/command.ts';
import { logToModLog } from '../../composables/useModLog.ts';

export default {
  data: new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Bulk-delete recent messages in this channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((option) =>
      option
        .setName('amount')
        .setDescription('How many messages to delete')
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true)
    )
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('Only delete messages from this user')
    ),

  async execute(interaction) {
    const { channel } = interaction;
    const amount = interaction.options.getInteger('amount', true);
    const user = interaction.options.getUser('user');

    if (!channel) {
      return interaction.reply(ephemeral("I can't purge this channel."));
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    console.info(
      `[START] ${interaction.member.displayName} requested to purge ${amount} messages in #${channel.name}`
    );

    // When filtering by user, look further back so we can still find `amount` of theirs.
    const fetched = await channel.messages.fetch({
      limit: user ? 100 : amount,
    });
    const messages = user
      ? fetched.filter((message) => message.author.id === user.id).first(amount)
      : [...fetched.values()];

    // Messages older than 14 days can't be bulk-deleted and are skipped.
    const deleted = await channel.bulkDelete(messages, true);
    const skipped = messages.length - deleted.size;

    console.info(`[END] ${deleted.size} messages were purged`);

    await logToModLog(interaction.guild, {
      title: 'Messages purged',
      color: Colors.Blurple,
      moderator: interaction.user,
      fields: [
        { name: 'Channel', value: `${channel}`, inline: true },
        { name: 'Deleted', value: `${deleted.size}`, inline: true },
        ...(user ? [{ name: 'From', value: `${user}`, inline: true }] : []),
      ],
    });

    return interaction.editReply(
      `Deleted ${deleted.size} message${deleted.size === 1 ? '' : 's'}.` +
        (skipped > 0
          ? ` ${skipped} ${skipped === 1 ? 'was' : 'were'} older than 14 days and couldn't be bulk-deleted.`
          : '')
    );
  },
} satisfies Command;
