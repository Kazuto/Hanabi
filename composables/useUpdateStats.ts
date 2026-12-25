import type { Client, Guild } from 'discord.js';
import config from '../core/config.ts';
import { toSmallCaps } from './useChannelNames.ts';
import { levels, serverLevelFromXp } from './useLevels.ts';

// Discord only allows renaming a channel twice every 10 minutes, so a burst
// of changes would otherwise pile up rate-limited requests.
const MIN_INTERVAL = 5 * 60 * 1000;

/**
 * Creates an updater that renames a stats channel to `render(guild)`,
 * at most once per interval.
 */
const createStatsChannel = (
  channelId: string | undefined,
  render: (guild: Guild) => string
) => {
  let lastRename = 0;
  let pending: NodeJS.Timeout | undefined;

  const update = async (client: Client) => {
    if (!channelId) return;

    const channel = client.channels.cache.get(channelId);

    if (!channel || channel.isDMBased()) return;

    const name = toSmallCaps(render(channel.guild));

    if (channel.name === name) return;

    lastRename = Date.now();
    await channel.setName(name);
  };

  return (client: Client) => {
    if (pending || !channelId) return;

    const delay = Math.max(0, lastRename + MIN_INTERVAL - Date.now());

    pending = setTimeout(() => {
      pending = undefined;
      update(client).catch((error) =>
        console.error(`Failed to update stats channel ${channelId}:`, error)
      );
    }, delay);
  };
};

export const updateMemberCount = createStatsChannel(
  config.statsChannelId,
  (guild) => `${config.statsChannelName} ${guild.memberCount}`
);

export const updateServerLevel = createStatsChannel(
  config.levelStatsChannelId,
  (guild) =>
    `${config.levelStatsChannelName} ${serverLevelFromXp(levels.total(guild.id)).level}`
);
