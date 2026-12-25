import { AttachmentBuilder, EmbedBuilder, escapeMarkdown } from 'discord.js';
import type { Client, SendableChannels } from 'discord.js';
import config from '../core/config.ts';
import { createJsonFile } from './useJsonFile.ts';

export interface JellyfinItem {
  Id: string;
  Name: string;
  Type: string;
  DateCreated?: string;
  ProductionYear?: number;
  Overview?: string;
  SeriesId?: string;
  SeriesName?: string;
  ParentIndexNumber?: number;
  IndexNumber?: number;
  /** In ticks of 100 nanoseconds. */
  RunTimeTicks?: number;
  CommunityRating?: number;
  /** Not from Jellyfin: the metadata language of the item's library. */
  language?: string;
}

export interface JellyfinLibrary {
  Name: string;
  ItemId: string;
  CollectionType?: string;
  LibraryOptions?: { PreferredMetadataLanguage?: string };
}

interface Texts {
  movie: string;
  episode: string;
  episodes: (count: number) => string;
  runtime: string;
  rating: string;
}

const TEXTS: Record<string, Texts> = {
  en: {
    movie: 'New movie added',
    episode: 'New episode added',
    episodes: (count) => `${count} new episodes added`,
    runtime: 'Runtime',
    rating: 'Rating',
  },
  de: {
    movie: 'Neuer Film hinzugefügt',
    episode: 'Neue Episode hinzugefügt',
    episodes: (count) => `${count} neue Episoden hinzugefügt`,
    runtime: 'Laufzeit',
    rating: 'Bewertung',
  },
};

/** Texts in a language like `de` or `de-DE`, English if there are none. */
const textsFor = (language = '') =>
  TEXTS[language.split('-')[0]!.toLowerCase()] ?? TEXTS.en!;

export type Announcement =
  | { kind: 'movie'; item: JellyfinItem }
  | {
      kind: 'episodes';
      seriesId: string;
      seriesName: string;
      episodes: JellyfinItem[];
    };

const POLL_INTERVAL = 10 * 60 * 1000;
const MAX_OVERVIEW = 1500;
const JELLYFIN_BLUE = 0x00a4dc;

/** Groups new items so a whole season becomes one post instead of twenty. */
export const groupNewItems = (items: JellyfinItem[]): Announcement[] => {
  const announcements: Announcement[] = [];
  const bySeries = new Map<string, JellyfinItem[]>();

  for (const item of items) {
    if (item.Type === 'Movie') {
      announcements.push({ kind: 'movie', item });
    } else if (item.Type === 'Episode' && item.SeriesId) {
      let episodes = bySeries.get(item.SeriesId);

      if (!episodes) {
        episodes = [];
        bySeries.set(item.SeriesId, episodes);
        announcements.push({
          kind: 'episodes',
          seriesId: item.SeriesId,
          seriesName: item.SeriesName ?? 'Unknown series',
          episodes,
        });
      }

      episodes.push(item);
    }
  }

  return announcements;
};

const pad = (number: number) => String(number).padStart(2, '0');

/**
 * E.g. `S01E01–E08`, or `S01E02, E05 · S02E01` when there are gaps. Empty
 * when Jellyfin doesn't know the episode numbers.
 */
export const describeEpisodes = (episodes: JellyfinItem[]) => {
  const seasons = new Map<number, Set<number>>();

  for (const { ParentIndexNumber: season, IndexNumber: episode } of episodes) {
    if (season === undefined || episode === undefined) continue;
    seasons.set(season, (seasons.get(season) ?? new Set()).add(episode));
  }

  if (seasons.size === 0) return '';

  return [...seasons]
    .sort(([a], [b]) => a - b)
    .map(([season, set]) => {
      const numbers = [...set].sort((a, b) => a - b);
      const first = numbers[0]!;
      const last = numbers.at(-1)!;
      const prefix = `S${pad(season)}`;

      if (numbers.length > 1 && last - first + 1 === numbers.length) {
        return `${prefix}E${pad(first)}–E${pad(last)}`;
      }

      return prefix + numbers.map((number) => `E${pad(number)}`).join(', ');
    })
    .join(' · ');
};

/** E.g. `2:09:01`. */
export const formatRuntime = (ticks?: number) => {
  if (!ticks) return undefined;

  const seconds = Math.round(ticks / 10_000_000);

  return `${Math.floor(seconds / 3600)}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
};

const shorten = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

// What was added, then the summary in italics, then runtime and rating.
const describeItem = (heading: string[], texts: Texts, item?: JellyfinItem) => {
  const runtime = formatRuntime(item?.RunTimeTicks);
  const facts = [
    runtime && `${texts.runtime}: ${runtime}`,
    item?.CommunityRating &&
      `${texts.rating}: ${item.CommunityRating.toFixed(1)}`,
  ]
    .filter(Boolean)
    .join('\n');
  const overview = item?.Overview?.trim();

  return [
    heading.filter(Boolean).join('\n'),
    overview && `*${escapeMarkdown(shorten(overview, MAX_OVERVIEW))}*`,
    facts,
  ]
    .filter(Boolean)
    .join('\n\n');
};

export const describeAnnouncement = (announcement: Announcement) => {
  if (announcement.kind === 'movie') {
    const { Name, ProductionYear, language } = announcement.item;
    const texts = textsFor(language);

    return {
      title: `${Name}${ProductionYear ? ` (${ProductionYear})` : ''}`,
      description: describeItem(
        [`**${texts.movie}**`],
        texts,
        announcement.item
      ),
    };
  }

  const { seriesName, episodes } = announcement;
  const range = describeEpisodes(episodes);
  const [episode] = episodes;
  const texts = textsFor(episode?.language);

  return {
    title: seriesName,
    description:
      episodes.length === 1 && episode
        ? describeItem(
            [
              `**${texts.episode}**`,
              [range, escapeMarkdown(episode.Name)].filter(Boolean).join(' · '),
            ],
            texts,
            episode
          )
        : describeItem(
            [`**${texts.episodes(episodes.length)}**`, range],
            texts
          ),
  };
};

/** Library names from a comma-separated list, ignoring case. */
export const parseLibraryList = (list = '') =>
  list
    .split(',')
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);

/** The libraries to announce, and excluded names that match no library. */
export const pickLibraries = (
  libraries: JellyfinLibrary[],
  excluded: string[]
) => {
  const names = new Set(libraries.map(({ Name }) => Name.toLowerCase()));

  return {
    included: libraries.filter(
      ({ Name }) => !excluded.includes(Name.toLowerCase())
    ),
    unknown: excluded.filter((name) => !names.has(name)),
  };
};

const createdAt = (item: JellyfinItem) =>
  Date.parse(item.DateCreated ?? '') || 0;

// Remembers the newest item already announced.
const state = createJsonFile(
  new URL('../storage/jellyfin.json', import.meta.url)
);

const request = async (path: string) => {
  // Keeps a path prefix like http://host/jellyfin intact.
  const base = `${config.jellyfinUrl!.replace(/\/+$/, '')}/`;
  const response = await fetch(new URL(path, base), {
    headers: { Authorization: `MediaBrowser Token="${config.jellyfinApiKey}"` },
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`Jellyfin answered ${response.status} for ${path}`);
  }

  return response;
};

const fetchJson = async <T>(path: string) =>
  (await (await request(path)).json()) as T;

/** The newest movies and episodes in a library. */
const fetchLatest = async (libraryId: string) => {
  const query = new URLSearchParams({
    Recursive: 'true',
    IncludeItemTypes: 'Movie,Episode',
    IsMissing: 'false',
    SortBy: 'DateCreated',
    SortOrder: 'Descending',
    Fields: 'DateCreated,Overview',
    Limit: '200',
    ParentId: libraryId,
  });

  const body = await fetchJson<{ Items?: JellyfinItem[] }>(
    `Items?${query.toString()}`
  );

  return body.Items ?? [];
};

const excluded = parseLibraryList(config.jellyfinExcludedLibraries);
let loggedLibraries = false;

/** The newest items from every library that isn't excluded, newest first. */
const fetchNewItems = async () => {
  const [libraries, server] = await Promise.all([
    fetchJson<JellyfinLibrary[]>('Library/VirtualFolders'),
    // Only needed for libraries without a language of their own.
    fetchJson<{ PreferredMetadataLanguage?: string }>(
      'System/Configuration'
    ).catch((): { PreferredMetadataLanguage?: string } => ({})),
  ]);
  const { included, unknown } = pickLibraries(libraries, excluded);
  // Collections only point to movies that are in another library too.
  const announced = included
    .filter(({ CollectionType }) => CollectionType !== 'boxsets')
    .map((library) => ({
      ...library,
      language:
        library.LibraryOptions?.PreferredMetadataLanguage ||
        server.PreferredMetadataLanguage ||
        'en',
    }));

  if (!loggedLibraries) {
    loggedLibraries = true;
    console.info(
      `Announcing new items from these Jellyfin libraries: ${announced.map(({ Name, language }) => `${Name} (${language})`).join(', ') || 'none'}`
    );

    if (unknown.length) {
      console.warn(
        `JELLYFIN_EXCLUDED_LIBRARIES names libraries Jellyfin doesn't have: ${unknown.join(', ')}`
      );
    }
  }

  const items = new Map<string, JellyfinItem>();

  for (const { ItemId, language } of announced) {
    for (const item of await fetchLatest(ItemId)) {
      if (!items.has(item.Id)) items.set(item.Id, { ...item, language });
    }
  }

  return [...items.values()].sort((a, b) => createdAt(b) - createdAt(a));
};

const fetchPoster = async (itemId: string) =>
  Buffer.from(
    await (
      await request(`Items/${itemId}/Images/Primary?fillHeight=600&quality=90`)
    ).arrayBuffer()
  );

const post = async (channel: SendableChannels, announcement: Announcement) => {
  const id =
    announcement.kind === 'movie'
      ? announcement.item.Id
      : announcement.seriesId;
  const { title, description } = describeAnnouncement(announcement);
  const embed = new EmbedBuilder()
    .setColor(JELLYFIN_BLUE)
    .setTitle(title)
    .setDescription(description);

  if (config.jellyfinPublicUrl) {
    embed.setURL(
      `${config.jellyfinPublicUrl.replace(/\/+$/, '')}/web/#/details?id=${id}`
    );
  }

  const poster = await fetchPoster(id).catch(() => null);

  if (poster) embed.setImage('attachment://poster.jpg');

  await channel.send({
    embeds: [embed],
    files: poster
      ? [new AttachmentBuilder(poster, { name: 'poster.jpg' })]
      : [],
  });
};

const check = async (client: Client) => {
  const channel = client.channels.cache.get(config.jellyfinChannelId!);

  if (!channel?.isSendable()) return;

  const items = await fetchNewItems();
  const newest = Math.max(0, ...items.map(createdAt));
  const saved = (await state.read()) as { lastSeen?: number } | undefined;

  // On the first run, don't announce the whole library.
  if (saved?.lastSeen === undefined) {
    await state.write({ lastSeen: newest || Date.now() });
    return;
  }

  const lastSeen = saved.lastSeen;
  const fresh = items.filter((item) => createdAt(item) > lastSeen).reverse();

  for (const announcement of groupNewItems(fresh)) {
    await post(channel, announcement);
  }

  if (newest > lastSeen) await state.write({ lastSeen: newest });
};

export const startJellyfinFeed = (client: Client) => {
  if (
    !config.jellyfinUrl ||
    !config.jellyfinApiKey ||
    !config.jellyfinChannelId
  ) {
    return;
  }

  const run = () =>
    void check(client).catch((error) =>
      console.error('Jellyfin feed failed:', error)
    );

  run();
  return setInterval(run, POLL_INTERVAL);
};
