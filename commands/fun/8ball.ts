import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { Command } from '../../core/command.ts';
import { pick } from '../../composables/useRandom.ts';

const answers = [
  // Yes
  'Absolutely! ✨',
  'The fireworks spell out a big, bright **yes**.',
  "Yes, and I'd bet my last sparkler on it.",
  'Everything I can see says yes.',
  'Definitely. Go for it!',
  "Mhm! That's looking good.",
  'Without a doubt.',
  // Maybe
  "Hmm… I'm not sure yet. Ask me later?",
  "The smoke hasn't cleared. Try again in a bit.",
  "I'd rather keep that one a secret~",
  "Even I can't see that far ahead.",
  'Close your eyes, take a breath, and ask me again.',
  // No
  'Nope. Not happening.',
  "I really wouldn't get your hopes up.",
  'That firework is a dud. No.',
  'My gut says no.',
  "Hmm, that's a no from me.",
] as const;

export default {
  data: new SlashCommandBuilder()
    .setName('8ball')
    .setDescription('Ask me a yes-or-no question')
    .addStringOption((option) =>
      option
        .setName('question')
        .setDescription('What do you want to know?')
        .setMaxLength(250)
        .setRequired(true)
    ),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setColor(0xff7eb6)
      .setAuthor({
        name: interaction.member.displayName,
        iconURL: interaction.member.displayAvatarURL(),
      })
      .setTitle(`🎱 ${interaction.options.getString('question', true)}`)
      .setDescription(pick(answers));

    return interaction.reply({ embeds: [embed] });
  },
} satisfies Command;
