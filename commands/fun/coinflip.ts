import { SlashCommandBuilder } from 'discord.js';
import type { Command } from '../../core/command.ts';
import { pick } from '../../composables/useRandom.ts';

export default {
  data: new SlashCommandBuilder()
    .setName('coinflip')
    .setDescription('Flip a coin'),

  async execute(interaction) {
    return interaction.reply(`🪙 **${pick(['Heads', 'Tails'])}**!`);
  },
} satisfies Command;
