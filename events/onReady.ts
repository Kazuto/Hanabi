import { InteractionContextType } from 'discord.js';
import type { Client } from 'discord.js';
import { commands } from '../commands/index.ts';
import { startBirthdays } from '../composables/useBirthdays.ts';
import { startGameNights } from '../composables/useGameNights.ts';
import { startJellyfinFeed } from '../composables/useJellyfin.ts';
import { startVoiceXp } from '../composables/useLevelUps.ts';
import {
  updateMemberCount,
  updateServerLevel,
} from '../composables/useUpdateStats.ts';
import { startReminderScheduler } from '../composables/useReminders.ts';
import { importLegacySettings } from '../composables/useSettings.ts';
import { cleanUpTempVoice } from '../composables/useTempVoice.ts';
import config from '../core/config.ts';

const registerCommands = async (client: Client<true>) => {
  const body = commands.map((command) => ({
    ...command.data.toJSON(),
    contexts: [InteractionContextType.Guild],
  }));

  await client.application.commands.set(body);
  console.info(`Registered ${body.length} slash commands.`);

  // Commands used to be registered for a single server. Those copies would
  // show up next to the global ones.
  for (const guild of client.guilds.cache.values()) {
    const old = await guild.commands.fetch().catch(() => undefined);

    if (!old?.size) continue;

    await guild.commands.set([]);
    console.info(`Removed the old server-only commands from ${guild.name}.`);
  }
};

export default async (client: Client<true>) => {
  console.info(
    `Discord bot ready. Logged in as ${client.user.tag} in ${client.guilds.cache.size} server(s)!`
  );

  await importLegacySettings(client);
  await registerCommands(client);

  startReminderScheduler(client);
  startVoiceXp(client);

  for (const guild of client.guilds.cache.values()) {
    updateMemberCount(guild);
    updateServerLevel(guild);
  }

  startBirthdays(client);
  startGameNights(client);
  startJellyfinFeed(client);
  await cleanUpTempVoice(client);

  if (!config.devChannelId) return;

  const channel = client.channels.cache.get(config.devChannelId);

  if (!channel?.isSendable()) return;

  await channel.send(`Tadaima mina-san!`);
};
