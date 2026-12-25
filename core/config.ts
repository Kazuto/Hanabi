const env = (key: string) => process.env[key] || undefined;

export default {
  token: env('DISCORD_TOKEN'),
  guildId: env('DISCORD_GUILD_ID'),
  welcomeChannelId: env('DISCORD_WELCOME_CHANNEL_ID'),
  modLogChannelId: env('DISCORD_MOD_LOG_CHANNEL_ID'),
  devChannelId: env('DISCORD_BOT_DEV_CHANNEL_ID'),
  statsChannelId: env('DISCORD_STATS_CHANNEL_ID'),
  statsChannelName: env('DISCORD_STATS_CHANNEL_NAME') ?? 'Users',
};
