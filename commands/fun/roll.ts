import { SlashCommandBuilder } from 'discord.js';
import { ephemeral } from '../../core/command.ts';
import type { Command } from '../../core/command.ts';
import {
  MAX_DICE,
  MAX_SIDES,
  parseDice,
  rollDice,
} from '../../composables/useDice.ts';

// Beyond this, listing every die makes the message more noise than signal.
const MAX_SHOWN = 30;

export default {
  data: new SlashCommandBuilder()
    .setName('roll')
    .setDescription('Roll some dice')
    .addStringOption((option) =>
      option
        .setName('dice')
        .setDescription('Dice notation, e.g. d20, 2d6, 3d8+2 (default 1d6)')
        .setMaxLength(20)
    ),

  async execute(interaction) {
    const notation = interaction.options.getString('dice') ?? '1d6';
    const dice = parseDice(notation);

    if (!dice) {
      return interaction.reply(
        ephemeral(
          `I can't roll \`${notation}\`. Try something like \`d20\`, \`2d6\` or \`3d8+2\` (up to ${MAX_DICE} dice with ${MAX_SIDES} sides).`
        )
      );
    }

    const { rolls, total } = rollDice(dice);
    const modifier =
      dice.modifier === 0
        ? ''
        : ` ${dice.modifier > 0 ? '+' : '-'} ${Math.abs(dice.modifier)}`;

    const breakdown =
      rolls.length === 1 && !modifier
        ? ''
        : rolls.length <= MAX_SHOWN
          ? `[${rolls.join(', ')}]${modifier} = `
          : '';

    return interaction.reply(
      `🎲 \`${notation.replace(/\s+/g, '')}\`: ${breakdown}**${total}**`
    );
  },
} satisfies Command;
