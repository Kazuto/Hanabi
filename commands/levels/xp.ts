import {
  MessageFlags,
  PermissionFlagsBits,
  roleMention,
  SlashCommandBuilder,
} from 'discord.js';
import type { ChatInputCommandInteraction } from 'discord.js';
import { ephemeral } from '../../core/command.ts';
import type { Command } from '../../core/command.ts';
import { syncRewardRoles } from '../../composables/useLevelUps.ts';
import { levelFromXp, levels } from '../../composables/useLevels.ts';
import { updateServerLevel } from '../../composables/useUpdateStats.ts';

const MAX_AMOUNT = 1_000_000;

const describeChange = async (
  interaction: ChatInputCommandInteraction<'cached'>,
  change: { before: number; after: number }
) => {
  const user = interaction.options.getUser('user', true);
  const member = interaction.options.getMember('user');
  const level = levelFromXp(change.after).level;

  // Admin changes can move people down too, so re-check every reward.
  if (member) await syncRewardRoles(member, level);
  await levels.flush();
  updateServerLevel(interaction.client);

  return interaction.editReply(
    `${user.username} now has ${change.after.toLocaleString()} XP (level ${level}).`
  );
};

const grantToQualifiedMembers = async (
  interaction: ChatInputCommandInteraction<'cached'>,
  level: number
) => {
  let granted = 0;

  for (const { userId, xp } of levels.ranking(interaction.guild.id)) {
    if (levelFromXp(xp).level < level) continue;

    const member = await interaction.guild.members
      .fetch(userId)
      .catch(() => null);

    if (!member) continue;

    const { added } = await syncRewardRoles(member, levelFromXp(xp).level);
    granted += added.length ? 1 : 0;
  }

  return granted;
};

export default {
  data: new SlashCommandBuilder()
    .setName('xp')
    .setDescription('Manage XP and level rewards')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((subcommand) =>
      subcommand
        .setName('give')
        .setDescription('Give XP to a member')
        .addUserOption((option) =>
          option
            .setName('user')
            .setDescription('Who gets the XP')
            .setRequired(true)
        )
        .addIntegerOption((option) =>
          option
            .setName('amount')
            .setDescription('How much XP')
            .setMinValue(1)
            .setMaxValue(MAX_AMOUNT)
            .setRequired(true)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('remove')
        .setDescription('Take XP away from a member')
        .addUserOption((option) =>
          option
            .setName('user')
            .setDescription('Who loses the XP')
            .setRequired(true)
        )
        .addIntegerOption((option) =>
          option
            .setName('amount')
            .setDescription('How much XP')
            .setMinValue(1)
            .setMaxValue(MAX_AMOUNT)
            .setRequired(true)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('reset')
        .setDescription("Reset a member's XP to zero")
        .addUserOption((option) =>
          option
            .setName('user')
            .setDescription('Whose XP to reset')
            .setRequired(true)
        )
    )
    .addSubcommandGroup((group) =>
      group
        .setName('rewards')
        .setDescription('Roles members earn at certain levels')
        .addSubcommand((subcommand) =>
          subcommand
            .setName('add')
            .setDescription('Give a role when members reach a level')
            .addIntegerOption((option) =>
              option
                .setName('level')
                .setDescription('The level that earns the role')
                .setMinValue(1)
                .setMaxValue(500)
                .setRequired(true)
            )
            .addRoleOption((option) =>
              option
                .setName('role')
                .setDescription('The role to give')
                .setRequired(true)
            )
        )
        .addSubcommand((subcommand) =>
          subcommand
            .setName('remove')
            .setDescription('Stop giving a role at a level')
            .addIntegerOption((option) =>
              option
                .setName('level')
                .setDescription('The level to remove the reward from')
                .setMinValue(1)
                .setMaxValue(500)
                .setRequired(true)
            )
        )
        .addSubcommand((subcommand) =>
          subcommand.setName('list').setDescription('Show all level rewards')
        )
    ),

  async execute(interaction) {
    const guildId = interaction.guild.id;
    const group = interaction.options.getSubcommandGroup();
    const subcommand = interaction.options.getSubcommand();

    if (group === 'rewards') {
      if (subcommand === 'list') {
        const rewards = levels.rewards(guildId);

        return interaction.reply(
          ephemeral(
            rewards.length
              ? rewards
                  .map(
                    ({ level, roleId }) =>
                      `Level ${level}: ${roleMention(roleId)}`
                  )
                  .join('\n')
              : 'There are no level rewards yet. Add one with `/xp rewards add`.'
          )
        );
      }

      const level = interaction.options.getInteger('level', true);

      if (subcommand === 'remove') {
        const removed = await levels.removeReward(guildId, level);

        return interaction.reply(
          ephemeral(
            removed
              ? `Removed the level ${level} reward. Members who already have the role keep it.`
              : `There's no reward at level ${level}.`
          )
        );
      }

      const role = interaction.options.getRole('role', true);

      if (role.id === guildId || role.managed) {
        return interaction.reply(
          ephemeral(`${role} can't be given out as a reward.`)
        );
      }

      if (!role.editable) {
        return interaction.reply(
          ephemeral(
            `I can't give out ${role}. I need the Manage Roles permission, and my role has to be above it.`
          )
        );
      }

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      await levels.setReward(guildId, level, role.id);

      const granted = await grantToQualifiedMembers(interaction, level);

      return interaction.editReply(
        `Members now get ${role} at level ${level}.` +
          (granted
            ? ` Gave it to ${granted} member(s) who already qualify.`
            : '')
      );
    }

    const userId = interaction.options.getUser('user', true).id;

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    switch (subcommand) {
      case 'give':
        return describeChange(
          interaction,
          levels.add(
            guildId,
            userId,
            interaction.options.getInteger('amount', true)
          )
        );

      case 'remove':
        return describeChange(
          interaction,
          levels.add(
            guildId,
            userId,
            -interaction.options.getInteger('amount', true)
          )
        );

      case 'reset':
        return describeChange(interaction, levels.reset(guildId, userId));
    }
  },
} satisfies Command;
