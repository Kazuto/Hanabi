import {
  channelMention,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import type {
  ChatInputCommandInteraction,
  Guild,
  GuildBasedChannel,
} from 'discord.js';
import { ephemeral } from '../../core/command.ts';
import type { Command } from '../../core/command.ts';
import {
  CHANNEL_SETTINGS,
  NAME_SETTINGS,
  resolveTimezone,
  ROLE_SETTINGS,
  settings,
} from '../../composables/useSettings.ts';
import type {
  ChannelSetting,
  NameSetting,
  RoleSetting,
} from '../../composables/useSettings.ts';
import { localTime } from '../../composables/useTime.ts';
import {
  updateMemberCount,
  updateServerLevel,
} from '../../composables/useUpdateStats.ts';

const TIMEZONES = Intl.supportedValuesOf('timeZone');

const CHANNEL_TYPES = [
  ...new Set(Object.values(CHANNEL_SETTINGS).flatMap(({ types }) => types)),
];

const TYPE_NAMES: Partial<Record<ChannelType, string>> = {
  [ChannelType.GuildText]: 'text',
  [ChannelType.GuildAnnouncement]: 'announcement',
  [ChannelType.GuildForum]: 'forum',
  [ChannelType.GuildVoice]: 'voice',
};

// Only mean something in voice channels.
const VOICE_PERMISSIONS = [
  PermissionFlagsBits.Connect,
  PermissionFlagsBits.MoveMembers,
];

const choices = (definitions: Record<string, { label: string }>) =>
  Object.entries(definitions).map(([value, { label }]) => ({
    name: label,
    value,
  }));

const keys = <Key extends string>(definitions: Record<Key, unknown>) =>
  Object.keys(definitions) as Key[];

const missingPermissions = (
  channel: GuildBasedChannel,
  key: ChannelSetting
) => {
  const me = channel.guild.members.me;
  const needs = CHANNEL_SETTINGS[key].needs.filter(
    (permission) =>
      channel.isVoiceBased() || !VOICE_PERMISSIONS.includes(permission)
  );

  return me ? channel.permissionsFor(me).missing(needs) : [];
};

// `SendMessages` → `Send Messages`
const listPermissions = (permissions: string[]) =>
  permissions
    .map((permission) => permission.replace(/(?<=[a-z])(?=[A-Z])/g, ' '))
    .join(', ');

const refreshStats = (guild: Guild) => {
  updateMemberCount(guild);
  updateServerLevel(guild);
};

const describeChannel = (guild: Guild, key: ChannelSetting) => {
  const id = settings.channel(guild.id, key);

  if (!id) return 'off';

  const channel = guild.channels.cache.get(id);

  if (!channel) return '⚠️ deleted channel';

  const missing = missingPermissions(channel, key);

  return missing.length
    ? `${channelMention(id)} ⚠️ I'm missing ${listPermissions(missing)}`
    : channelMention(id);
};

const describeRole = (guild: Guild, key: RoleSetting) => {
  const id = settings.role(guild.id, key);

  if (!id) return 'off';

  const role = guild.roles.cache.get(id);

  if (!role) return '⚠️ deleted role';

  return role.editable ? `${role}` : `${role} ⚠️ my role has to be above it`;
};

const overview = (guild: Guild) =>
  new EmbedBuilder()
    .setTitle(`⚙️ Settings for ${guild.name}`)
    .setColor(0xff7eb6)
    .addFields(
      {
        name: 'Channels',
        value: keys(CHANNEL_SETTINGS)
          .map(
            (key) =>
              `**${CHANNEL_SETTINGS[key].label}:** ${describeChannel(guild, key)}`
          )
          .join('\n'),
      },
      {
        name: 'Roles',
        value: keys(ROLE_SETTINGS)
          .map(
            (key) =>
              `**${ROLE_SETTINGS[key].label}:** ${describeRole(guild, key)}`
          )
          .join('\n'),
      },
      {
        name: 'Other',
        value: [
          ...keys(NAME_SETTINGS).map(
            (key) =>
              `**${NAME_SETTINGS[key].label}:** \`${settings.name(guild.id, key)}\``
          ),
          `**Time zone:** ${settings.timezone(guild.id)}`,
          `**Small-caps channel names:** ${settings.restyle(guild.id) ? 'on' : 'off'}`,
        ].join('\n'),
      }
    )
    .setFooter({
      text: 'Change these with /settings channel, role, name, timezone and restyle.',
    });

const setChannel = async (
  interaction: ChatInputCommandInteraction<'cached'>
) => {
  const { guild } = interaction;
  const key = interaction.options.getString('setting', true) as ChannelSetting;
  const { label, types } = CHANNEL_SETTINGS[key];
  const channel = interaction.options.getChannel('channel');

  if (!channel) {
    await settings.setChannel(guild.id, key, undefined);
    return interaction.reply(ephemeral(`**${label}** is off now.`));
  }

  if (!(types as readonly ChannelType[]).includes(channel.type)) {
    const names = types.map((type) => TYPE_NAMES[type]).join(' or ');
    return interaction.reply(
      ephemeral(`**${label}** needs a ${names} channel.`)
    );
  }

  await settings.setChannel(guild.id, key, channel.id);

  if (key === 'memberCount' || key === 'serverLevel') refreshStats(guild);

  const missing = missingPermissions(channel, key);

  return interaction.reply(
    ephemeral(
      `**${label}:** ${channelMention(channel.id)}` +
        (missing.length
          ? `\n⚠️ I'm missing ${listPermissions(missing)} there, so this won't work until that's fixed.`
          : '')
    )
  );
};

const setRole = async (interaction: ChatInputCommandInteraction<'cached'>) => {
  const { guild } = interaction;
  const key = interaction.options.getString('setting', true) as RoleSetting;
  const { label } = ROLE_SETTINGS[key];
  const role = interaction.options.getRole('role');

  if (!role) {
    await settings.setRole(guild.id, key, undefined);
    return interaction.reply(ephemeral(`**${label}** is off now.`));
  }

  if (role.id === guild.id || role.managed) {
    return interaction.reply(ephemeral(`${role} can't be given out.`));
  }

  if (!role.editable) {
    return interaction.reply(
      ephemeral(
        `I can't give out ${role}. I need the Manage Roles permission, and my role has to be above it.`
      )
    );
  }

  await settings.setRole(guild.id, key, role.id);
  return interaction.reply(ephemeral(`**${label}:** ${role}`));
};

const setName = async (interaction: ChatInputCommandInteraction<'cached'>) => {
  const { guild } = interaction;
  const key = interaction.options.getString('setting', true) as NameSetting;

  await settings.setName(
    guild.id,
    key,
    interaction.options.getString('prefix') ?? undefined
  );
  refreshStats(guild);

  return interaction.reply(
    ephemeral(
      `**${NAME_SETTINGS[key].label}:** \`${settings.name(guild.id, key)}\``
    )
  );
};

const setTimezone = async (
  interaction: ChatInputCommandInteraction<'cached'>
) => {
  const { guild } = interaction;
  const input = interaction.options.getString('zone');
  const timezone = input ? resolveTimezone(input) : undefined;

  if (input && !timezone) {
    return interaction.reply(
      ephemeral(
        "I don't know that time zone. Pick one from the list, e.g. `Europe/Berlin`."
      )
    );
  }

  await settings.update(guild.id, { timezone });

  const zone = settings.timezone(guild.id);
  const { hour, minute } = localTime(Date.now(), zone);
  const clock = `${hour}:${String(minute).padStart(2, '0')}`;

  return interaction.reply(
    ephemeral(
      `**Time zone:** ${zone} (it's ${clock} there). Birthdays and game nights use it.`
    )
  );
};

const setRestyle = async (
  interaction: ChatInputCommandInteraction<'cached'>
) => {
  const { guild } = interaction;
  const restyle = interaction.options.getBoolean('enabled', true);

  await settings.update(guild.id, { restyle });
  refreshStats(guild);

  return interaction.reply(
    ephemeral(
      restyle
        ? 'New and renamed channels get small-caps names now, e.g. `ᴏғғ-ᴛᴏᴘɪᴄ` and `💬「CHAT」`. Other channels keep their names until they are renamed.'
        : 'Channels keep the names they are given.'
    )
  );
};

export default {
  data: new SlashCommandBuilder()
    .setName('settings')
    .setDescription('Set me up for this server')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((subcommand) =>
      subcommand.setName('show').setDescription('Show all settings')
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('channel')
        .setDescription('Pick the channel for a feature')
        .addStringOption((option) =>
          option
            .setName('setting')
            .setDescription('Which feature')
            .addChoices(choices(CHANNEL_SETTINGS))
            .setRequired(true)
        )
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('Leave empty to turn the feature off')
            .addChannelTypes(...CHANNEL_TYPES)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('role')
        .setDescription('Pick the role for a feature')
        .addStringOption((option) =>
          option
            .setName('setting')
            .setDescription('Which feature')
            .addChoices(choices(ROLE_SETTINGS))
            .setRequired(true)
        )
        .addRoleOption((option) =>
          option
            .setName('role')
            .setDescription('Leave empty to turn the feature off')
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('name')
        .setDescription('Change the prefix of a stats channel')
        .addStringOption((option) =>
          option
            .setName('setting')
            .setDescription('Which stats channel')
            .addChoices(choices(NAME_SETTINGS))
            .setRequired(true)
        )
        .addStringOption((option) =>
          option
            .setName('prefix')
            .setDescription('E.g. "Members:". Leave empty for the default')
            .setMaxLength(80)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('timezone')
        .setDescription('Time zone for birthdays and game nights')
        .addStringOption((option) =>
          option
            .setName('zone')
            .setDescription('E.g. Europe/Berlin. Leave empty for the default')
            .setAutocomplete(true)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('restyle')
        .setDescription(
          'Give new and renamed channels small-caps names, like ᴏғғ-ᴛᴏᴘɪᴄ'
        )
        .addBooleanOption((option) =>
          option
            .setName('enabled')
            .setDescription('On or off')
            .setRequired(true)
        )
    ),

  async execute(interaction) {
    switch (interaction.options.getSubcommand()) {
      case 'channel':
        return setChannel(interaction);
      case 'role':
        return setRole(interaction);
      case 'name':
        return setName(interaction);
      case 'timezone':
        return setTimezone(interaction);
      case 'restyle':
        return setRestyle(interaction);
      default:
        return interaction.reply({
          embeds: [overview(interaction.guild)],
          flags: MessageFlags.Ephemeral,
        });
    }
  },

  async autocomplete(interaction) {
    const query = interaction.options
      .getFocused()
      .toLowerCase()
      .replace(/\s+/g, '_');

    return interaction.respond(
      TIMEZONES.filter((zone) => zone.toLowerCase().includes(query))
        .slice(0, 25)
        .map((zone) => ({ name: zone, value: zone }))
    );
  },
} satisfies Command;
