import {
  GuildScheduledEventStatus,
  time,
  TimestampStyles,
  userMention,
} from 'discord.js';
import type { Client, GuildScheduledEvent } from 'discord.js';
import { createJsonFile } from './useJsonFile.ts';
import { addDays } from './useTime.ts';
import type { LocalDate, LocalDateTime } from './useTime.ts';

export interface GameNight {
  eventId: string;
  guildId: string;
  /** Where it was planned, and where the reminder goes. */
  channelId: string;
  name: string;
  startsAt: number;
  createdBy: string;
  reminded: boolean;
}

const REMINDER_LEAD = 15 * 60 * 1000;
// Give people time to show up before ending an empty game night.
const END_WHEN_EMPTY_AFTER = 30 * 60 * 1000;
const MAX_LENGTH = 12 * 60 * 60 * 1000;

const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

/** Parses `20:00`, `20.00` or `20`. */
export const parseTime = (input: string) => {
  const match = /^(\d{1,2})(?:[:.](\d{2}))?$/.exec(input.trim());

  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);

  return hour < 24 && minute < 60 ? { hour, minute } : null;
};

/**
 * Parses `today`, `tomorrow`, a weekday (`friday`, `fri`), a date
 * (`27.12.`, `27.12.2026`) or an ISO date (`2026-12-27`, from autocomplete).
 */
export const parseDay = (
  input: string,
  today: LocalDate & Pick<LocalDateTime, 'weekday'>
): LocalDate | null => {
  const text = input.trim().toLowerCase();

  if (text === 'today') return addDays(today, 0);
  if (text === 'tomorrow') return addDays(today, 1);

  const weekday =
    text.length >= 3 ? WEEKDAYS.findIndex((day) => day.startsWith(text)) : -1;

  if (weekday !== -1) return addDays(today, (weekday - today.weekday + 7) % 7);

  let year: number, month: number, day: number;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const dotted = /^(\d{1,2})\.(\d{1,2})\.?(\d{4})?$/.exec(text);

  if (iso) {
    [year, month, day] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  } else if (dotted) {
    [day, month] = [Number(dotted[1]), Number(dotted[2])];
    year = dotted[3] ? Number(dotted[3]) : today.year;

    // Without a year, a date that already passed means next year.
    const passed =
      month < today.month || (month === today.month && day < today.day);
    if (!dotted[3] && passed) year++;
  } else {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  const exists = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;

  return exists ? { year, month, day } : null;
};

export const createGameNightStore = (file: URL) => {
  const json = createJsonFile(file);
  let nights: GameNight[] = [];

  const persist = () => json.write(nights);

  return {
    async load() {
      const parsed = await json.read();
      nights = Array.isArray(parsed) ? (parsed as GameNight[]) : [];
    },

    all() {
      return [...nights];
    },

    upcoming(guildId: string) {
      return nights
        .filter((night) => night.guildId === guildId)
        .sort((a, b) => a.startsAt - b.startsAt);
    },

    async add(night: Omit<GameNight, 'reminded'>) {
      nights.push({ ...night, reminded: false });
      await persist();
    },

    async markReminded(eventId: string) {
      const night = nights.find((night) => night.eventId === eventId);

      if (!night) return;

      night.reminded = true;
      await persist();
    },

    async remove(eventId: string) {
      nights = nights.filter((night) => night.eventId !== eventId);
      await persist();
    },
  };
};

export const gameNights = createGameNightStore(
  new URL('../storage/game-nights.json', import.meta.url)
);

const remind = async (
  client: Client,
  night: GameNight,
  event: GuildScheduledEvent
) => {
  const channel = await client.channels
    .fetch(night.channelId)
    .catch(() => null);

  if (!channel?.isSendable()) return;

  const ids = [...(await event.fetchSubscribers()).keys()];
  const where = event.channel ? ` in ${event.channel}` : '';

  await channel.send({
    content: `⏰ **${night.name}** starts ${time(Math.floor(night.startsAt / 1000), TimestampStyles.RelativeTime)}${where}! ${ids.map(userMention).join(' ')}`,
    allowedMentions: { users: ids },
  });
};

const check = async (client: Client, night: GameNight) => {
  const now = Date.now();

  if (now < night.startsAt - REMINDER_LEAD) return;

  const event = await client.guilds.cache
    .get(night.guildId)
    ?.scheduledEvents.fetch(night.eventId)
    .catch(() => null);

  if (!event || event.isCanceled() || event.isCompleted()) {
    await gameNights.remove(night.eventId);
    return;
  }

  if (!night.reminded) {
    await gameNights.markReminded(night.eventId);
    await remind(client, night, event);
  }

  // Discord doesn't start events by itself. Starting it notifies everyone
  // who clicked "Interested".
  if (event.isScheduled() && now >= night.startsAt) {
    await event.setStatus(GuildScheduledEventStatus.Active);
    return;
  }

  const players = event.channel?.members.filter((member) => !member.user.bot);
  const empty = !players || players.size === 0;

  if (
    event.isActive() &&
    ((empty && now >= night.startsAt + END_WHEN_EMPTY_AFTER) ||
      now >= night.startsAt + MAX_LENGTH)
  ) {
    await event.setStatus(GuildScheduledEventStatus.Completed);
    await gameNights.remove(night.eventId);
  }
};

export const startGameNights = (client: Client) => {
  const tick = async () => {
    for (const night of gameNights.all()) {
      await check(client, night).catch((error) =>
        console.error(`Game night ${night.eventId} failed:`, error)
      );
    }
  };

  void tick();
  return setInterval(() => void tick(), 60_000);
};
