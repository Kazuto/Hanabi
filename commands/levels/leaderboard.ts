import { EmbedBuilder, SlashCommandBuilder, userMention } from 'discord.js';
import { ephemeral } from '../../core/command.ts';
import type { Command } from '../../core/command.ts';
import { levelFromXp, levels } from '../../composables/useLevels.ts';

const PAGE_SIZE = 10;
const MEDALS = ['🥇', '🥈', '🥉'];

export default {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('Show the members with the most XP')
    .addIntegerOption((option) =>
      option.setName('page').setDescription('Which page to show').setMinValue(1)
    ),

  async execute(interaction) {
    const ranking = levels.ranking(interaction.guild.id);

    if (ranking.length === 0) {
      return interaction.reply(ephemeral('Nobody has earned any XP yet.'));
    }

    const pages = Math.ceil(ranking.length / PAGE_SIZE);
    const page = Math.min(interaction.options.getInteger('page') ?? 1, pages);
    const start = (page - 1) * PAGE_SIZE;

    const lines = ranking
      .slice(start, start + PAGE_SIZE)
      .map(({ userId, xp }, index) => {
        const position = start + index;
        const prefix = MEDALS[position] ?? `**${position + 1}.**`;

        return `${prefix} ${userMention(userId)} · Level ${levelFromXp(xp).level} · ${xp.toLocaleString()} XP`;
      });

    const embed = new EmbedBuilder()
      .setColor(0xffb347)
      .setTitle(`🏆 ${interaction.guild.name} leaderboard`)
      .setDescription(lines.join('\n'))
      .setFooter({ text: `Page ${page} of ${pages}` });

    return interaction.reply({ embeds: [embed] });
  },
} satisfies Command;
