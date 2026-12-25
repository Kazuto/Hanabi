import type { Guild } from 'discord.js';
import { toSmallCaps } from './useChannelNames.ts';
import { levels, serverLevelFromXp } from './useLevels.ts';
import { settingChannel, settings } from './useSettings.ts';

// Discord only allows renaming a channel twice every 10 minutes, so a burst
// of changes would otherwise pile up rate-limited requests.
const MIN_INTERVAL = 5 * 60 * 1000;

/**
 * Creates an updater that renames a server's stats channel to its prefix
 * and `value(guild)`, at most once per interval.
 */
const createStatsChannel = (
  key: 'memberCount' | 'serverLevel',
  value: (guild: Guild) => number
) => {
  const lastRename = new Map<string, number>();
  const pending = new Set<string>();

  const update = async (guild: Guild) => {
    const channel = settingChannel(guild, key);

    if (!channel) return;

    const label = `${settings.name(guild.id, key)} ${value(guild)}`;
    const name = settings.restyle(guild.id) ? toSmallCaps(label) : label;

    if (channel.name === name) return;

    lastRename.set(guild.id, Date.now());
    await channel.setName(name);
  };

  return (guild: Guild) => {
    if (pending.has(guild.id) || !settings.channel(guild.id, key)) return;

    const delay = Math.max(
      0,
      (lastRename.get(guild.id) ?? 0) + MIN_INTERVAL - Date.now()
    );

    pending.add(guild.id);
    setTimeout(() => {
      pending.delete(guild.id);
      update(guild).catch((error) =>
        console.error(
          `Failed to update the stats channel in ${guild.name}:`,
          error
        )
      );
    }, delay);
  };
};

export const updateMemberCount = createStatsChannel(
  'memberCount',
  (guild) => guild.memberCount
);

export const updateServerLevel = createStatsChannel(
  'serverLevel',
  (guild) => serverLevelFromXp(levels.total(guild.id)).level
);
