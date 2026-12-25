import type { GuildMember, User } from 'discord.js';

/**
 * Checks whether `moderator` is allowed to act on `target` based on
 * Discord's role hierarchy. Returns an error message, or `null` if allowed.
 */
export const checkHierarchy = (
  moderator: GuildMember,
  target: GuildMember,
  action: string
): string | null => {
  const { guild } = moderator;

  if (target.id === moderator.id) return `You can't ${action} yourself.`;
  if (target.id === target.client.user.id) return `I can't ${action} myself.`;
  if (target.id === guild.ownerId) {
    return `You can't ${action} the server owner.`;
  }

  if (
    moderator.id !== guild.ownerId &&
    moderator.roles.highest.comparePositionTo(target.roles.highest) <= 0
  ) {
    return `You can't ${action} ${target} because their highest role is equal to or above yours.`;
  }

  return null;
};

export const botCannot = (action: string, target: GuildMember) =>
  `I can't ${action} ${target}. Their highest role is above mine, or I'm missing the permission.`;

/** Formats the reason shown in the server's audit log. */
export const auditReason = (moderator: GuildMember, reason: string | null) =>
  `${reason ?? 'No reason given'} (by ${moderator.user.username})`.slice(
    0,
    512
  );

/** Best-effort DM to the affected user. Resolves to whether it was delivered. */
export const notifyUser = (
  user: User,
  message: string,
  reason: string | null
) =>
  user.send(reason ? `${message}\n**Reason:** ${reason}` : message).then(
    () => true,
    () => false
  );
