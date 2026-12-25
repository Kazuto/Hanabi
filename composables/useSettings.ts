import { ChannelType, PermissionFlagsBits } from 'discord.js';
import type { Client, Guild, GuildBasedChannel } from 'discord.js';
import config from '../core/config.ts';
import { createJsonFile } from './useJsonFile.ts';

const TEXT = [ChannelType.GuildText, ChannelType.GuildAnnouncement] as const;
const POSTING = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.EmbedLinks,
];
const RENAMING = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.ManageChannels,
  PermissionFlagsBits.Connect,
];

/**
 * Every per-server channel setting. Adding an entry here adds it to
 * /settings; read it with `settingChannel(guild, key)`.
 */
export const CHANNEL_SETTINGS = {
  welcome: { label: 'Welcome messages', types: TEXT, needs: POSTING },
  modLog: { label: 'Mod log', types: TEXT, needs: POSTING },
  levelUp: { label: 'Level-up announcements', types: TEXT, needs: POSTING },
  birthday: { label: 'Birthday wishes', types: TEXT, needs: POSTING },
  suggestions: {
    label: 'Suggestions forum (votes)',
    types: [ChannelType.GuildForum],
    needs: [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.ReadMessageHistory,
      PermissionFlagsBits.AddReactions,
    ],
  },
  gameNight: {
    label: 'Default game night channel',
    types: [ChannelType.GuildVoice],
    needs: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect],
  },
  tempVoice: {
    label: '"Join to create" voice channel',
    types: [ChannelType.GuildVoice],
    needs: [...RENAMING, PermissionFlagsBits.MoveMembers],
  },
  memberCount: {
    label: 'Member count (renamed)',
    types: [ChannelType.GuildVoice, ...TEXT],
    needs: RENAMING,
  },
  serverLevel: {
    label: 'Server level (renamed)',
    types: [ChannelType.GuildVoice, ...TEXT],
    needs: RENAMING,
  },
} as const;

export const ROLE_SETTINGS = {
  birthday: { label: 'Birthday role' },
} as const;

/** Prefixes for the renamed stats channels. */
export const NAME_SETTINGS = {
  memberCount: { label: 'Member count prefix', fallback: 'Users' },
  serverLevel: { label: 'Server level prefix', fallback: 'Server Level' },
} as const;

export type ChannelSetting = keyof typeof CHANNEL_SETTINGS;
export type RoleSetting = keyof typeof ROLE_SETTINGS;
export type NameSetting = keyof typeof NAME_SETTINGS;

export interface GuildSettings {
  channels?: Partial<Record<ChannelSetting, string>>;
  roles?: Partial<Record<RoleSetting, string>>;
  names?: Partial<Record<NameSetting, string>>;
  timezone?: string;
  /** Restyle new channels to small caps. Off unless a server opts in. */
  restyle?: boolean;
}

export const createSettingsStore = (file: URL) => {
  const json = createJsonFile(file);
  let data: Record<string, GuildSettings> = {};

  const guild = (guildId: string) => (data[guildId] ??= {});
  const persist = () => json.write(data);

  return {
    async load() {
      const parsed = await json.read();
      data =
        parsed && typeof parsed === 'object'
          ? (parsed as Record<string, GuildSettings>)
          : {};
    },

    has(guildId: string) {
      return guildId in data;
    },

    channel(guildId: string, key: ChannelSetting) {
      return data[guildId]?.channels?.[key];
    },

    role(guildId: string, key: RoleSetting) {
      return data[guildId]?.roles?.[key];
    },

    name(guildId: string, key: NameSetting) {
      return data[guildId]?.names?.[key] ?? NAME_SETTINGS[key].fallback;
    },

    timezone(guildId: string) {
      return data[guildId]?.timezone ?? config.timezone;
    },

    restyle(guildId: string) {
      return data[guildId]?.restyle ?? false;
    },

    /** Pass `undefined` to go back to the default. */
    async setChannel(guildId: string, key: ChannelSetting, id?: string) {
      const settings = guild(guildId);
      settings.channels = { ...settings.channels, [key]: id };
      await persist();
    },

    async setRole(guildId: string, key: RoleSetting, id?: string) {
      const settings = guild(guildId);
      settings.roles = { ...settings.roles, [key]: id };
      await persist();
    },

    async setName(guildId: string, key: NameSetting, name?: string) {
      const settings = guild(guildId);
      settings.names = { ...settings.names, [key]: name };
      await persist();
    },

    async update(
      guildId: string,
      changes: Pick<GuildSettings, 'timezone' | 'restyle'>
    ) {
      Object.assign(guild(guildId), changes);
      await persist();
    },

    async replace(guildId: string, settings: GuildSettings) {
      data[guildId] = settings;
      await persist();
    },
  };
};

export const settings = createSettingsStore(
  new URL('../storage/settings.json', import.meta.url)
);

export const settingChannel = (
  guild: Guild,
  key: ChannelSetting
): GuildBasedChannel | undefined => {
  const id = settings.channel(guild.id, key);
  return id ? guild.channels.cache.get(id) : undefined;
};

/** The time zone's proper name (`europe/berlin` → `Europe/Berlin`), if it exists. */
export const resolveTimezone = (timeZone: string) => {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone }).resolvedOptions()
      .timeZone;
  } catch {
    return undefined;
  }
};

// Before /settings existed, one server was configured in .env.
const LEGACY_CHANNELS: Partial<Record<ChannelSetting, string>> = {
  welcome: 'DISCORD_WELCOME_CHANNEL_ID',
  modLog: 'DISCORD_MOD_LOG_CHANNEL_ID',
  levelUp: 'DISCORD_LEVEL_UP_CHANNEL_ID',
  birthday: 'DISCORD_BIRTHDAY_CHANNEL_ID',
  suggestions: 'DISCORD_SUGGESTIONS_CHANNEL_ID',
  gameNight: 'DISCORD_GAME_NIGHT_CHANNEL_ID',
  tempVoice: 'DISCORD_TEMP_VOICE_CHANNEL_ID',
  memberCount: 'DISCORD_STATS_CHANNEL_ID',
  serverLevel: 'DISCORD_SERVER_LEVEL_CHANNEL_ID',
};

const LEGACY_ROLES: Record<RoleSetting, string> = {
  birthday: 'DISCORD_BIRTHDAY_ROLE_ID',
};

const LEGACY_NAMES: Record<NameSetting, string> = {
  memberCount: 'DISCORD_STATS_CHANNEL_NAME',
  serverLevel: 'DISCORD_SERVER_LEVEL_NAME',
};

const pick = <Key extends string>(
  env: NodeJS.ProcessEnv,
  names: Partial<Record<Key, string>>
) =>
  Object.fromEntries(
    Object.entries(names)
      .map(([key, name]) => [key, env[name as string] || undefined])
      .filter(([, value]) => value)
  ) as Partial<Record<Key, string>>;

/** The settings the old .env variables describe, if any are set. */
export const legacySettings = (
  env: NodeJS.ProcessEnv
): GuildSettings | undefined => {
  const channels = pick(env, LEGACY_CHANNELS);
  const roles = pick(env, LEGACY_ROLES);

  if (Object.keys(channels).length + Object.keys(roles).length === 0) {
    return undefined;
  }

  return { channels, roles, names: pick(env, LEGACY_NAMES), restyle: true };
};

/**
 * Moves the old .env configuration into the settings of the server those
 * channels belong to, once.
 */
export const importLegacySettings = async (client: Client<true>) => {
  const legacy = legacySettings(process.env);

  if (!legacy) return;

  const ids = [
    ...Object.values(legacy.channels ?? {}),
    ...Object.values(legacy.roles ?? {}),
  ];
  const guild = client.guilds.cache.find(({ channels, roles }) =>
    ids.some((id) => channels.cache.has(id) || roles.cache.has(id))
  );

  if (!guild || settings.has(guild.id)) return;

  await settings.replace(guild.id, legacy);
  console.info(
    `Imported the settings for ${guild.name} from .env. They're managed with /settings now.`
  );
};
