import { SlashCommandBuilder } from 'discord.js';
import { ephemeral } from '../../core/command.ts';
import type { Command } from '../../core/command.ts';

const MAX_ANSWERS = 10;
const MAX_ANSWER_LENGTH = 55;

export default {
  data: new SlashCommandBuilder()
    .setName('poll')
    .setDescription('Start a poll')
    .addStringOption((option) =>
      option
        .setName('question')
        .setDescription('What do you want to ask?')
        .setMaxLength(300)
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('answers')
        .setDescription('Answers separated by ; e.g. Pizza; Sushi; Ramen')
        .setRequired(true)
    )
    .addIntegerOption((option) =>
      option
        .setName('hours')
        .setDescription('How long the poll runs (default 24)')
        .setMinValue(1)
        .setMaxValue(768)
    )
    .addBooleanOption((option) =>
      option
        .setName('multiple')
        .setDescription('Allow picking more than one answer')
    ),

  async execute(interaction) {
    const question = interaction.options.getString('question', true);
    const answers = interaction.options
      .getString('answers', true)
      .split(';')
      .map((answer) => answer.trim())
      .filter(Boolean);

    if (answers.length < 2 || answers.length > MAX_ANSWERS) {
      return interaction.reply(
        ephemeral(
          `A poll needs between 2 and ${MAX_ANSWERS} answers, separated by \`;\`.`
        )
      );
    }

    const tooLong = answers.find((answer) => answer.length > MAX_ANSWER_LENGTH);

    if (tooLong) {
      return interaction.reply(
        ephemeral(
          `Answers can be at most ${MAX_ANSWER_LENGTH} characters: "${tooLong}"`
        )
      );
    }

    return interaction.reply({
      poll: {
        question: { text: question },
        answers: answers.map((text) => ({ text })),
        duration: interaction.options.getInteger('hours') ?? 24,
        allowMultiselect: interaction.options.getBoolean('multiple') ?? false,
      },
    });
  },
} satisfies Command;
