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
import { cleanUpTempVoice } from '../composables/useTempVoice.ts';
import config from '../core/config.ts';

const registerCommands = async (client: Client<true>) => {
  const body = commands.map((command) => ({
    ...command.data.toJSON(),
    contexts: [InteractionContextType.Guild],
  }));

  if (!config.guildId) {
    await client.application.commands.set(body);
    console.info(`Registered ${body.length} global slash commands.`);
    return;
  }

  const guild = client.guilds.cache.get(config.guildId);

  if (!guild) {
    console.warn(
      `DISCORD_GUILD_ID is set to ${config.guildId}, but I'm not in that server. Skipping command registration.`
    );
    return;
  }

  await guild.commands.set(body);
  console.info(`Registered ${body.length} slash commands in ${guild.name}.`);
};

export default async (client: Client<true>) => {
  console.info(`Discord bot ready. Logged in as ${client.user.tag}!`);

  await registerCommands(client);

  startReminderScheduler(client);
  startVoiceXp(client);
  updateMemberCount(client);
  updateServerLevel(client);
  startBirthdays(client);
  startGameNights(client);
  startJellyfinFeed(client);
  await cleanUpTempVoice(client);

  if (!config.devChannelId) return;

  const channel = client.channels.cache.get(config.devChannelId);

  if (!channel?.isSendable()) return;

  await channel.send(`Tadaima mina-san!`);
};
