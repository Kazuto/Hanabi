const env = (key: string) => process.env[key] || undefined;

export default {
  token: env('DISCORD_TOKEN'),
  guildId: env('DISCORD_GUILD_ID'),
  timezone: env('TIMEZONE') ?? 'Europe/Berlin',
  welcomeChannelId: env('DISCORD_WELCOME_CHANNEL_ID'),
  modLogChannelId: env('DISCORD_MOD_LOG_CHANNEL_ID'),
  devChannelId: env('DISCORD_BOT_DEV_CHANNEL_ID'),
  levelUpChannelId: env('DISCORD_LEVEL_UP_CHANNEL_ID'),
  statsChannelId: env('DISCORD_STATS_CHANNEL_ID'),
  statsChannelName: env('DISCORD_STATS_CHANNEL_NAME') ?? 'Users',
  levelStatsChannelId: env('DISCORD_SERVER_LEVEL_CHANNEL_ID'),
  levelStatsChannelName: env('DISCORD_SERVER_LEVEL_NAME') ?? 'Server Level',
  birthdayChannelId: env('DISCORD_BIRTHDAY_CHANNEL_ID'),
  birthdayRoleId: env('DISCORD_BIRTHDAY_ROLE_ID'),
  gameNightChannelId: env('DISCORD_GAME_NIGHT_CHANNEL_ID'),
  tempVoiceChannelId: env('DISCORD_TEMP_VOICE_CHANNEL_ID'),
  suggestionsChannelId: env('DISCORD_SUGGESTIONS_CHANNEL_ID'),
  jellyfinChannelId: env('DISCORD_JELLYFIN_CHANNEL_ID'),
  jellyfinUrl: env('JELLYFIN_URL'),
  jellyfinApiKey: env('JELLYFIN_API_KEY'),
  jellyfinPublicUrl: env('JELLYFIN_PUBLIC_URL'),
};
