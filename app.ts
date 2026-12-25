import { Events, RESTEvents } from 'discord.js';
import client from './core/client.ts';
import config from './core/config.ts';
import safely from './core/safely.ts';
import { birthdays } from './composables/useBirthdays.ts';
import { gameNights } from './composables/useGameNights.ts';
import { levels } from './composables/useLevels.ts';
import { reminders } from './composables/useReminders.ts';
import { settings } from './composables/useSettings.ts';
import { tempVoice } from './composables/useTempVoice.ts';
import { warnings } from './composables/useWarnings.ts';

import {
  onReady,
  onChannelCreate,
  onChannelUpdate,
  onGuildMemberAdd,
  onGuildMemberRemove,
  onGuildMemberUpdate,
  onInteractionCreate,
  onMessageCreate,
  onThreadCreate,
  onVoiceStateUpdate,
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
client.on(
  Events.GuildMemberUpdate,
  safely('Member update', onGuildMemberUpdate)
);
client.on(Events.InteractionCreate, safely('Interaction', onInteractionCreate));
client.on(Events.MessageCreate, safely('Message XP', onMessageCreate));
client.on(Events.ChannelCreate, safely('Channel rename', onChannelCreate));
client.on(Events.ChannelUpdate, safely('Channel rename', onChannelUpdate));
client.on(Events.ThreadCreate, safely('Suggestion votes', onThreadCreate));
client.on(
  Events.VoiceStateUpdate,
  safely('Temporary voice', onVoiceStateUpdate)
);

const shutdown = async () => {
  console.info('Shutting down…');
  await levels.flush().catch((error) => {
    console.error('Failed to save levels:', error);
  });
  await client.destroy();
  process.exit(0);
};

process.once('SIGINT', () => void shutdown());
process.once('SIGTERM', () => void shutdown());

// Load before logging in so nothing can write over saved data.
await Promise.all([
  settings.load(),
  reminders.load(),
  levels.load(),
  birthdays.load(),
  gameNights.load(),
  tempVoice.load(),
  warnings.load(),
]);
await client.login(config.token);
