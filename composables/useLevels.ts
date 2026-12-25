import { createJsonFile } from './useJsonFile.ts';

/** XP needed to go from `level` to `level + 1`. */
export const xpToNextLevel = (level: number) =>
  100 * (level + 1) + 10 * level ** 2;

/** `scale` stretches every level, e.g. 10 makes each one take 10× the XP. */
export const levelFromXp = (totalXp: number, scale = 1) => {
  let level = 0;
  let xp = totalXp;

  while (xp >= xpToNextLevel(level) * scale) {
    xp -= xpToNextLevel(level) * scale;
    level++;
  }

  return { level, xp, needed: xpToNextLevel(level) * scale };
};

// The whole server levels up together, on a curve 10× as long as a member's.
const SERVER_LEVEL_SCALE = 10;

export const serverLevelFromXp = (totalXp: number) =>
  levelFromXp(totalXp, SERVER_LEVEL_SCALE);

export interface Reward {
  level: number;
  roleId: string;
}

interface GuildLevels {
  members: Record<string, number>;
  rewards: Record<string, string>;
}

// Batches the many small XP changes from chat and voice into one write.
const SAVE_DELAY = 10_000;

export const createLevelStore = (file: URL) => {
  const json = createJsonFile(file);
  let data: Record<string, GuildLevels> = {};
  let pending: NodeJS.Timeout | undefined;

  const guild = (guildId: string) =>
    (data[guildId] ??= { members: {}, rewards: {} });

  const flush = async () => {
    clearTimeout(pending);
    pending = undefined;
    await json.write(data);
  };

  const scheduleSave = () => {
    if (pending) return;

    pending = setTimeout(() => {
      flush().catch((error) => console.error('Failed to save levels:', error));
    }, SAVE_DELAY);

    // Don't keep the process alive just to save; shutdown flushes anyway.
    pending.unref();
  };

  return {
    flush,

    async load() {
      const parsed = await json.read();
      data =
        parsed && typeof parsed === 'object'
          ? (parsed as Record<string, GuildLevels>)
          : {};
    },

    xp(guildId: string, userId: string) {
      return guild(guildId).members[userId] ?? 0;
    },

    /** All XP earned in the server, including by members who left. */
    total(guildId: string) {
      return Object.values(guild(guildId).members).reduce(
        (sum, xp) => sum + xp,
        0
      );
    },

    /** Adds (or with a negative amount, removes) XP. Never goes below 0. */
    add(guildId: string, userId: string, amount: number) {
      const { members } = guild(guildId);
      const before = members[userId] ?? 0;
      const after = Math.max(0, before + amount);

      members[userId] = after;
      scheduleSave();

      return { before, after };
    },

    reset(guildId: string, userId: string) {
      const { members } = guild(guildId);
      const before = members[userId] ?? 0;

      delete members[userId];
      scheduleSave();

      return { before, after: 0 };
    },

    ranking(guildId: string) {
      return Object.entries(guild(guildId).members)
        .filter(([, xp]) => xp > 0)
        .map(([userId, xp]) => ({ userId, xp }))
        .sort((a, b) => b.xp - a.xp);
    },

    rewards(guildId: string): Reward[] {
      return Object.entries(guild(guildId).rewards)
        .map(([level, roleId]) => ({ level: Number(level), roleId }))
        .sort((a, b) => a.level - b.level);
    },

    async setReward(guildId: string, level: number, roleId: string) {
      guild(guildId).rewards[level] = roleId;
      await flush();
    },

    async removeReward(guildId: string, level: number) {
      const { rewards } = guild(guildId);

      if (!(level in rewards)) return false;

      delete rewards[level];
      await flush();

      return true;
    },
  };
};

export const levels = createLevelStore(
  new URL('../storage/levels.json', import.meta.url)
);
