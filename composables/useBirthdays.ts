import { userMention } from 'discord.js';
import type { Client, Guild } from 'discord.js';
import { createJsonFile } from './useJsonFile.ts';
import { settingChannel, settings } from './useSettings.ts';
import { addDays, dateKey, localTime } from './useTime.ts';
import type { LocalDate } from './useTime.ts';

export interface Birthday {
  month: number;
  day: number;
}

interface GuildBirthdays {
  members: Record<string, Birthday>;
  /** The last day birthdays were celebrated, so a restart doesn't repeat it. */
  celebrated?: string;
}

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// Birthdays are celebrated at 9:00 in the server's time zone.
const CELEBRATION_HOUR = 9;

export const isValidBirthday = ({ month, day }: Birthday) =>
  day >= 1 && day <= (DAYS_IN_MONTH[month - 1] ?? 0);

export const formatBirthday = ({ month, day }: Birthday) =>
  `${MONTHS[month - 1]} ${day}`;

const isLeapYear = (year: number) =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/** February 29th birthdays are celebrated on the 28th in other years. */
export const isBirthdayOn = (birthday: Birthday, date: LocalDate) =>
  (birthday.month === date.month && birthday.day === date.day) ||
  (birthday.month === 2 &&
    birthday.day === 29 &&
    date.month === 2 &&
    date.day === 28 &&
    !isLeapYear(date.year));

/** Days until the next celebration, 0 if it's today. */
export const daysUntil = (birthday: Birthday, today: LocalDate) => {
  for (let days = 0; days <= 366; days++) {
    if (isBirthdayOn(birthday, addDays(today, days))) return days;
  }

  return Infinity;
};

export const createBirthdayStore = (file: URL) => {
  const json = createJsonFile(file);
  let data: Record<string, GuildBirthdays> = {};

  const guild = (guildId: string) => (data[guildId] ??= { members: {} });
  const persist = () => json.write(data);

  return {
    async load() {
      const parsed = await json.read();
      data =
        parsed && typeof parsed === 'object'
          ? (parsed as Record<string, GuildBirthdays>)
          : {};
    },

    get(guildId: string, userId: string): Birthday | undefined {
      return guild(guildId).members[userId];
    },

    async set(guildId: string, userId: string, birthday: Birthday) {
      guild(guildId).members[userId] = birthday;
      await persist();
    },

    async remove(guildId: string, userId: string) {
      const { members } = guild(guildId);

      if (!(userId in members)) return false;

      delete members[userId];
      await persist();

      return true;
    },

    /** Everyone's birthday, soonest first. */
    upcoming(guildId: string, today: LocalDate) {
      return Object.entries(guild(guildId).members)
        .map(([userId, birthday]) => ({
          userId,
          birthday,
          days: daysUntil(birthday, today),
        }))
        .sort((a, b) => a.days - b.days);
    },

    celebratedOn(guildId: string) {
      return guild(guildId).celebrated;
    },

    async markCelebrated(guildId: string, date: LocalDate) {
      guild(guildId).celebrated = dateKey(date);
      await persist();
    },
  };
};

export const birthdays = createBirthdayStore(
  new URL('../storage/birthdays.json', import.meta.url)
);

const listNames = (names: string[]) =>
  names.length > 1
    ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
    : (names[0] ?? '');

const warnedAboutRole = new Set<string>();

const celebrate = async (guild: Guild, now: number) => {
  const roleId = settings.role(guild.id, 'birthday');
  const role = roleId ? guild.roles.cache.get(roleId) : undefined;
  const channel = settingChannel(guild, 'birthday');

  if (!role && !channel) return;

  const today = localTime(now, settings.timezone(guild.id));

  if (role && !role.editable && !warnedAboutRole.has(guild.id)) {
    warnedAboutRole.add(guild.id);
    console.warn(
      `Can't manage the birthday role ${role.name} in ${guild.name}. Hanabi needs Manage Roles and a higher role.`
    );
  }

  const canManageRole = role?.editable ? role : undefined;

  // The role only lasts for the day.
  for (const member of canManageRole?.members.values() ?? []) {
    const birthday = birthdays.get(guild.id, member.id);

    if (!birthday || !isBirthdayOn(birthday, today)) {
      await member.roles.remove(canManageRole!, 'Birthday is over');
    }
  }

  if (today.hour < CELEBRATION_HOUR) return;
  if (birthdays.celebratedOn(guild.id) === dateKey(today)) return;

  await birthdays.markCelebrated(guild.id, today);

  const ids = birthdays
    .upcoming(guild.id, today)
    .filter(({ days }) => days === 0)
    .map(({ userId }) => userId);

  if (ids.length === 0) return;

  const members = await guild.members.fetch({ user: ids });

  if (members.size === 0) return;

  if (canManageRole) {
    for (const member of members.values()) {
      await member.roles.add(canManageRole, 'Happy birthday!');
    }
  }

  if (!channel?.isSendable()) return;

  await channel.send({
    content: `🎂 Happy birthday, ${listNames(members.map((member) => userMention(member.id)))}! 🎆 I hope your day is full of sparkles.`,
    allowedMentions: { users: [...members.keys()] },
  });
};

export const startBirthdays = (client: Client) => {
  const tick = async () => {
    for (const guild of client.guilds.cache.values()) {
      await celebrate(guild, Date.now());
    }
  };

  const run = () =>
    void tick().catch((error) => console.error('Birthdays failed:', error));

  run();
  return setInterval(run, 60_000);
};
