import { Client, GatewayIntentBits } from 'discord.js';

export default new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  // Never ping @everyone or roles from user-provided text.
  allowedMentions: { parse: ['users'] },
});
