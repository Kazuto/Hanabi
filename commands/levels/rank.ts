import { EmbedBuilder, roleMention, SlashCommandBuilder } from 'discord.js';
import type { Command } from '../../core/command.ts';
import { levelFromXp, levels } from '../../composables/useLevels.ts';

const BAR_LENGTH = 12;

const progressBar = (xp: number, needed: number) => {
  const filled = Math.floor((xp / needed) * BAR_LENGTH);
  return '▰'.repeat(filled) + '▱'.repeat(BAR_LENGTH - filled);
};

export default {
  data: new SlashCommandBuilder()
    .setName('rank')
    .setDescription("Show your level and XP, or someone else's")
    .addUserOption((option) =>
      option.setName('user').setDescription('Who to look up (defaults to you)')
    ),

  async execute(interaction) {
    const user = interaction.options.getUser('user') ?? interaction.user;
    const member = interaction.options.getUser('user')
      ? interaction.options.getMember('user')
      : interaction.member;

    const guildId = interaction.guild.id;
    const totalXp = levels.xp(guildId, user.id);
    const { level, xp, needed } = levelFromXp(totalXp);

    const ranking = levels.ranking(guildId);
    const position = ranking.findIndex((entry) => entry.userId === user.id);
    const nextReward = levels
      .rewards(guildId)
      .find((reward) => reward.level > level);

    const embed = new EmbedBuilder()
      .setColor(member?.displayColor || 0xff7eb6)
      .setAuthor({
        name: member?.displayName ?? user.displayName,
        iconURL: (member ?? user).displayAvatarURL(),
      })
      .setDescription(
        `${progressBar(xp, needed)}  ${xp.toLocaleString()} / ${needed.toLocaleString()} XP`
      )
      .addFields(
        { name: 'Level', value: `${level}`, inline: true },
        {
          name: 'Rank',
          value:
            position === -1
              ? 'Unranked'
              : `#${position + 1} of ${ranking.length}`,
          inline: true,
        },
        { name: 'Total XP', value: totalXp.toLocaleString(), inline: true }
      );

    if (nextReward) {
      embed.addFields({
        name: 'Next reward',
        value: `${roleMention(nextReward.roleId)} at level ${nextReward.level}`,
      });
    }

    return interaction.reply({ embeds: [embed] });
  },
} satisfies Command;
