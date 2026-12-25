import { Events, RESTEvents } from 'discord.js';
import client from './core/client.ts';
import config from './core/config.ts';
import safely from './core/safely.ts';
import { reminders } from './composables/useReminders.ts';

import {
  onReady,
  onChannelCreate,
  onGuildMemberAdd,
  onGuildMemberRemove,
  onInteractionCreate,
} from './events/index.ts';

if (!config.token) {
  console.error(
    'DISCORD_TOKEN is missing. Copy .env.example to .env and fill it in.'
  );
  process.exit(1);
}

// Keep a single failed API call from taking the whole bot down.
process.on('unhandledRejection', (error) => {
  console.error('Unhandled rejection:', error);
});

client.on(Events.Error, (error) => console.error('Client error:', error));

// discord.js waits out rate limits silently, which otherwise looks like a hang.
client.rest.on(RESTEvents.RateLimited, ({ method, route, retryAfter }) => {
  console.warn(
    `Rate limited on ${method.toUpperCase()} ${route}, retrying in ${Math.ceil(retryAfter / 1000)}s`
  );
});

client.once(Events.ClientReady, safely('Startup', onReady));
client.on(Events.GuildMemberAdd, safely('Member join', onGuildMemberAdd));
client.on(
  Events.GuildMemberRemove,
  safely('Member leave', onGuildMemberRemove)
);
client.on(Events.InteractionCreate, safely('Interaction', onInteractionCreate));
client.on(Events.ChannelCreate, safely('Channel rename', onChannelCreate));

const shutdown = async () => {
  console.info('Shutting down…');
  await client.destroy();
  process.exit(0);
};

process.once('SIGINT', () => void shutdown());
process.once('SIGTERM', () => void shutdown());

// Load before logging in so nothing can write over saved data.
await reminders.load();
await client.login(config.token);
