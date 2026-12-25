import { randomUUID } from 'node:crypto';
import { time, TimestampStyles, userMention } from 'discord.js';
import type { Client } from 'discord.js';
import { createJsonFile } from './useJsonFile.ts';

export interface Reminder {
  id: string;
  userId: string;
  channelId: string;
  message: string;
  dueAt: number;
  createdAt: number;
}

export const MAX_REMINDERS_PER_USER = 25;

export const createReminderStore = (file: URL) => {
  const json = createJsonFile(file);
  let reminders: Reminder[] = [];

  const persist = () => json.write(reminders);

  return {
    async load() {
      const parsed = await json.read();
      reminders = Array.isArray(parsed) ? (parsed as Reminder[]) : [];
    },

    async add(reminder: Omit<Reminder, 'id' | 'createdAt'>) {
      const created = {
        ...reminder,
        id: randomUUID().slice(0, 8),
        createdAt: Date.now(),
      };

      reminders.push(created);
      await persist();

      return created;
    },

    async remove(id: string) {
      const before = reminders.length;
      reminders = reminders.filter((reminder) => reminder.id !== id);

      if (reminders.length === before) return false;

      await persist();
      return true;
    },

    forUser(userId: string) {
      return reminders
        .filter((reminder) => reminder.userId === userId)
        .sort((a, b) => a.dueAt - b.dueAt);
    },

    due(now = Date.now()) {
      return reminders.filter((reminder) => reminder.dueAt <= now);
    },
  };
};

export const reminders = createReminderStore(
  new URL('../storage/reminders.json', import.meta.url)
);

const deliver = async (client: Client, reminder: Reminder) => {
  const content = `⏰ ${userMention(reminder.userId)}, you asked me to remind you: ${reminder.message}\n-# Set ${time(Math.floor(reminder.createdAt / 1000), TimestampStyles.RelativeTime)}`;
  const allowedMentions = { users: [reminder.userId] };

  const channel = await client.channels
    .fetch(reminder.channelId)
    .catch(() => null);

  if (channel?.isSendable()) {
    const sent = await channel.send({ content, allowedMentions }).then(
      () => true,
      () => false
    );

    if (sent) return;
  }

  // Channel is gone or I lost access to it, so fall back to a DM.
  const delivered = await client.users
    .send(reminder.userId, { content, allowedMentions })
    .then(
      () => true,
      () => false
    );

  if (!delivered) {
    console.warn(`Could not deliver reminder ${reminder.id}, dropping it.`);
  }
};

export const startReminderScheduler = (client: Client, interval = 10_000) => {
  let running = false;

  const tick = async () => {
    if (running) return;
    running = true;

    try {
      for (const reminder of reminders.due()) {
        await deliver(client, reminder);
        await reminders.remove(reminder.id);
      }
    } catch (error) {
      console.error('Reminder scheduler failed:', error);
    } finally {
      running = false;
    }
  };

  void tick();
  return setInterval(() => void tick(), interval);
};
