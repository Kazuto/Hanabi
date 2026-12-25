import { Client, GatewayIntentBits } from 'discord.js';

export default new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    // For XP. Message content isn't needed, only who sent something.
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
  ],
  // Never ping @everyone or roles from user-provided text.
  allowedMentions: { parse: ['users'] },
});
