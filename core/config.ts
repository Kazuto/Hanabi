const env = (key: string) => process.env[key] || undefined;

// Settings for the bot as a whole. Each server's own settings (channels,
// roles, time zone) are made with /settings, see composables/useSettings.ts.
export default {
  token: env('DISCORD_TOKEN'),
  /** Default for servers that haven't picked a time zone. */
  timezone: env('TIMEZONE') ?? 'Europe/Berlin',
  devChannelId: env('DISCORD_BOT_DEV_CHANNEL_ID'),
  jellyfinChannelId: env('DISCORD_JELLYFIN_CHANNEL_ID'),
  jellyfinUrl: env('JELLYFIN_URL'),
  jellyfinApiKey: env('JELLYFIN_API_KEY'),
  jellyfinPublicUrl: env('JELLYFIN_PUBLIC_URL'),
  jellyfinExcludedLibraries: env('JELLYFIN_EXCLUDED_LIBRARIES'),
};
