import { randomInt } from 'node:crypto';
import type {
  Client,
  Guild,
  GuildMember,
  MessageCreateOptions,
  Role,
} from 'discord.js';
import config from '../core/config.ts';
import { levelFromXp, levels, serverLevelFromXp } from './useLevels.ts';
import { updateServerLevel } from './useUpdateStats.ts';

const MESSAGE_XP = { min: 15, max: 25 };
const MESSAGE_COOLDOWN = 60_000;
const VOICE_XP_PER_MINUTE = 10;

const lastMessageXp = new Map<string, number>();

/**
 * Gives or takes reward roles so the member has exactly the rewards
 * for their level and below.
 */
export const syncRewardRoles = async (member: GuildMember, level: number) => {
  const added: Role[] = [];
  const removed: Role[] = [];

  for (const reward of levels.rewards(member.guild.id)) {
    const role = member.guild.roles.cache.get(reward.roleId);

    if (!role) continue;

    if (!role.editable) {
      console.warn(
        `Can't manage level reward role ${role.name}. Hanabi needs Manage Roles and a higher role.`
      );
      continue;
    }

    const earned = reward.level <= level;
    const has = member.roles.cache.has(role.id);

    if (earned && !has) added.push(role);
    if (!earned && has) removed.push(role);
  }

  if (added.length) await member.roles.add(added, `Reached level ${level}`);
  if (removed.length)
    await member.roles.remove(removed, `Dropped to level ${level}`);

  return { added, removed };
};

const announce = async (guild: Guild, options: MessageCreateOptions) => {
  if (!config.levelUpChannelId) return;

  const channel = guild.channels.cache.get(config.levelUpChannelId);

  if (!channel?.isSendable()) return;

  await channel.send(options);
};

/**
 * Gives XP and handles what follows: the member's level-up (reward roles
 * and announcement) and the server's level-up (stats channel and announcement).
 */
export const awardXp = async (member: GuildMember, amount: number) => {
  const { guild } = member;
  const serverBefore = levels.total(guild.id);
  const { before, after } = levels.add(guild.id, member.id, amount);

  const level = levelFromXp(after).level;

  if (level > levelFromXp(before).level) {
    const { added } = await syncRewardRoles(member, level);
    const reward = added.length
      ? ` You earned ${added.map(String).join(', ')}!`
      : '';

    await announce(guild, {
      content: `🎆 ${member} reached **level ${level}**!${reward}`,
      allowedMentions: { users: [member.id] },
    });
  }

  const serverLevel = serverLevelFromXp(serverBefore + after - before).level;

  if (serverLevel > serverLevelFromXp(serverBefore).level) {
    updateServerLevel(member.client);

    await announce(guild, {
      content: `🎇 **${guild.name}** reached **server level ${serverLevel}**! ${member} pushed it over the edge. Thanks for hanging out, everyone!`,
      allowedMentions: { parse: [] },
    });
  }
};

export const awardMessageXp = async (member: GuildMember) => {
  const key = `${member.guild.id}:${member.id}`;
  const now = Date.now();

  if (now - (lastMessageXp.get(key) ?? 0) < MESSAGE_COOLDOWN) return;

  lastMessageXp.set(key, now);
  await awardXp(member, randomInt(MESSAGE_XP.min, MESSAGE_XP.max + 1));
};

/**
 * Every minute, gives XP to everyone in a voice channel with at least one
 * other listener. Deafened members, bots and the AFK channel don't count.
 */
export const startVoiceXp = (client: Client) => {
  const tick = async () => {
    for (const guild of client.guilds.cache.values()) {
      for (const channel of guild.channels.cache.values()) {
        if (!channel.isVoiceBased() || channel.id === guild.afkChannelId) {
          continue;
        }

        const listeners = channel.members.filter(
          (member) => !member.user.bot && !member.voice.deaf
        );

        if (listeners.size < 2) continue;

        for (const member of listeners.values()) {
          await awardXp(member, VOICE_XP_PER_MINUTE);
        }
      }
    }
  };

  return setInterval(() => {
    tick().catch((error) => console.error('Voice XP failed:', error));
  }, 60_000);
};
