import { SlashCommandBuilder, time, TimestampStyles } from 'discord.js';
import { ephemeral } from '../../core/command.ts';
import type { Command } from '../../core/command.ts';
import {
  formatDuration,
  parseDuration,
} from '../../composables/useDuration.ts';
import {
  MAX_REMINDERS_PER_USER,
  reminders,
} from '../../composables/useReminders.ts';

const MIN_DELAY = 60 * 1000;
const MAX_DELAY = 365 * 24 * 60 * 60 * 1000;

const relative = (ms: number) =>
  time(Math.floor(ms / 1000), TimestampStyles.RelativeTime);

export default {
  data: new SlashCommandBuilder()
    .setName('remind')
    .setDescription('Set and manage reminders')
    .addSubcommand((subcommand) =>
      subcommand
        .setName('set')
        .setDescription('Remind you about something later')
        .addStringOption((option) =>
          option
            .setName('in')
            .setDescription('When, e.g. 10m, 2h30m, 3 days')
            .setRequired(true)
        )
        .addStringOption((option) =>
          option
            .setName('message')
            .setDescription('What to remind you about')
            .setMaxLength(500)
            .setRequired(true)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand.setName('list').setDescription('Show your pending reminders')
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('cancel')
        .setDescription('Cancel one of your reminders')
        .addStringOption((option) =>
          option
            .setName('reminder')
            .setDescription('The reminder to cancel')
            .setAutocomplete(true)
            .setRequired(true)
        )
    ),

  async execute(interaction) {
    const { user } = interaction;
    const pending = reminders.forUser(user.id);

    switch (interaction.options.getSubcommand()) {
      case 'set': {
        const delay = parseDuration(interaction.options.getString('in', true));

        if (!delay || delay < MIN_DELAY || delay > MAX_DELAY) {
          return interaction.reply(
            ephemeral(
              'Give me a time like `10m`, `2h30m` or `3 days`, between 1 minute and 1 year.'
            )
          );
        }

        if (pending.length >= MAX_REMINDERS_PER_USER) {
          return interaction.reply(
            ephemeral(
              `You already have ${MAX_REMINDERS_PER_USER} reminders. Cancel one with \`/remind cancel\` first.`
            )
          );
        }

        const reminder = await reminders.add({
          userId: user.id,
          channelId: interaction.channelId,
          message: interaction.options.getString('message', true),
          dueAt: Date.now() + delay,
        });

        return interaction.reply(
          ephemeral(
            `Got it! I'll remind you ${relative(reminder.dueAt)} in this channel.`
          )
        );
      }

      case 'list': {
        if (pending.length === 0) {
          return interaction.reply(ephemeral("You don't have any reminders."));
        }

        const lines = pending.map(
          (reminder) =>
            `\`${reminder.id}\` ${relative(reminder.dueAt)}: ${reminder.message}`
        );

        return interaction.reply(ephemeral(lines.join('\n').slice(0, 2000)));
      }

      case 'cancel': {
        const id = interaction.options.getString('reminder', true);

        if (!pending.some((reminder) => reminder.id === id)) {
          return interaction.reply(
            ephemeral("I couldn't find that reminder. Check `/remind list`.")
          );
        }

        await reminders.remove(id);
        return interaction.reply(ephemeral('Reminder cancelled.'));
      }
    }
  },

  async autocomplete(interaction) {
    const query = interaction.options.getFocused().toLowerCase();
    const now = Date.now();

    const choices = reminders
      .forUser(interaction.user.id)
      .filter(
        (reminder) =>
          reminder.id.startsWith(query) ||
          reminder.message.toLowerCase().includes(query)
      )
      .slice(0, 25)
      .map((reminder) => ({
        name: `in ${formatDuration(reminder.dueAt - now)}: ${reminder.message}`.slice(
          0,
          100
        ),
        value: reminder.id,
      }));

    await interaction.respond(choices);
  },
} satisfies Command;
