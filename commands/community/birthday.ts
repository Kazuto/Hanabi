import { EmbedBuilder, SlashCommandBuilder, userMention } from 'discord.js';
import { ephemeral } from '../../core/command.ts';
import type { Command } from '../../core/command.ts';
import {
  birthdays,
  formatBirthday,
  isValidBirthday,
  MONTHS,
} from '../../composables/useBirthdays.ts';
import { settings } from '../../composables/useSettings.ts';
import { localTime } from '../../composables/useTime.ts';

const MAX_LISTED = 20;

const when = (days: number) =>
  days === 0 ? 'today 🎂' : days === 1 ? 'tomorrow' : `in ${days} days`;

export default {
  data: new SlashCommandBuilder()
    .setName('birthday')
    .setDescription('Tell me your birthday so I can celebrate it')
    .addSubcommand((subcommand) =>
      subcommand
        .setName('set')
        .setDescription('Save your birthday (only day and month)')
        .addIntegerOption((option) =>
          option
            .setName('day')
            .setDescription('Day of the month')
            .setMinValue(1)
            .setMaxValue(31)
            .setRequired(true)
        )
        .addIntegerOption((option) =>
          option
            .setName('month')
            .setDescription('Month')
            .addChoices(
              MONTHS.map((name, index) => ({ name, value: index + 1 }))
            )
            .setRequired(true)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('remove')
        .setDescription('Make me forget your birthday')
    )
    .addSubcommand((subcommand) =>
      subcommand.setName('list').setDescription('Show upcoming birthdays')
    ),

  async execute(interaction) {
    const { guild, user } = interaction;

    switch (interaction.options.getSubcommand()) {
      case 'set': {
        const birthday = {
          day: interaction.options.getInteger('day', true),
          month: interaction.options.getInteger('month', true),
        };

        if (!isValidBirthday(birthday)) {
          return interaction.reply(
            ephemeral(
              `${MONTHS[birthday.month - 1]} doesn't have that many days.`
            )
          );
        }

        await birthdays.set(guild.id, user.id, birthday);

        return interaction.reply(
          ephemeral(
            `Got it! I'll celebrate you on ${formatBirthday(birthday)}. 🎂`
          )
        );
      }

      case 'remove': {
        const removed = await birthdays.remove(guild.id, user.id);

        return interaction.reply(
          ephemeral(
            removed
              ? "Done, I've forgotten your birthday."
              : "I didn't know your birthday anyway."
          )
        );
      }

      case 'list': {
        const upcoming = birthdays
          .upcoming(
            guild.id,
            localTime(Date.now(), settings.timezone(guild.id))
          )
          .filter(({ userId }) => guild.members.cache.has(userId));

        if (upcoming.length === 0) {
          return interaction.reply(
            ephemeral(
              'Nobody has told me their birthday yet. Use `/birthday set`!'
            )
          );
        }

        const embed = new EmbedBuilder()
          .setTitle('🎂 Upcoming birthdays')
          .setDescription(
            upcoming
              .slice(0, MAX_LISTED)
              .map(
                ({ userId, birthday, days }) =>
                  `**${formatBirthday(birthday)}** · ${userMention(userId)} · ${when(days)}`
              )
              .join('\n')
          );

        return interaction.reply({ embeds: [embed] });
      }
    }
  },
} satisfies Command;
