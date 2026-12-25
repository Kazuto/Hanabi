import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  EmbedBuilder,
  MessageFlags,
  SlashCommandBuilder,
} from 'discord.js';
import type { ButtonInteraction } from 'discord.js';
import type { Command } from '../../core/command.ts';
import safely from '../../core/safely.ts';
import { pick, shuffle } from '../../composables/useRandom.ts';
import questions from './triviaQuestions.ts';

const TIME_LIMIT = 30_000;

export default {
  data: new SlashCommandBuilder()
    .setName('trivia')
    .setDescription('Answer a random trivia question'),

  async execute(interaction) {
    const { question, answer, wrong } = pick(questions);
    const options = shuffle([answer, ...wrong]);

    const buttons = (chosen?: number) =>
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        options.map((option, index) => {
          const button = new ButtonBuilder()
            .setCustomId(`trivia:${index}`)
            .setLabel(option)
            .setStyle(ButtonStyle.Secondary);

          // Once answered (or timed out), reveal the result and lock the buttons.
          if (chosen === undefined) return button;

          if (option === answer) button.setStyle(ButtonStyle.Success);
          else if (index === chosen) button.setStyle(ButtonStyle.Danger);

          return button.setDisabled(true);
        })
      );

    const embed = new EmbedBuilder()
      .setColor(0xffb347)
      .setAuthor({
        name: `Trivia for ${interaction.member.displayName}`,
        iconURL: interaction.member.displayAvatarURL(),
      })
      .setTitle(question)
      .setFooter({ text: `You have ${TIME_LIMIT / 1000} seconds!` });

    const response = await interaction.reply({
      embeds: [embed],
      components: [buttons()],
      withResponse: true,
    });

    const message = response.resource?.message;
    if (!message) return;

    const collector = message.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: TIME_LIMIT,
    });

    const onCollect = async (click: ButtonInteraction) => {
      if (click.user.id !== interaction.user.id) {
        await click.reply({
          content:
            'This question is for someone else. Start your own with `/trivia`!',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      collector.stop('answered');

      const chosen = Number(click.customId.split(':')[1]);
      const correct = options[chosen] === answer;

      embed
        .setColor(correct ? 0x57f287 : 0xed4245)
        .setDescription(
          correct ? 'Correct! 🎆' : `Not quite! The answer was **${answer}**.`
        )
        .setFooter(null);

      await click.update({ embeds: [embed], components: [buttons(chosen)] });
    };

    const onEnd = async (_collected: unknown, reason: string) => {
      if (reason === 'answered') return;

      embed
        .setColor(0x99aab5)
        .setDescription(`Time's up! The answer was **${answer}**.`)
        .setFooter(null);

      await interaction.editReply({
        embeds: [embed],
        components: [buttons(-1)],
      });
    };

    collector.on('collect', safely('Trivia answer', onCollect));
    collector.on('end', safely('Trivia timeout', onEnd));
  },
} satisfies Command;
