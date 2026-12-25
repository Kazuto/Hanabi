import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  describeAnnouncement,
  describeEpisodes,
  formatRuntime,
  groupNewItems,
  parseLibraryList,
  pickLibraries,
} from './useJellyfin.ts';
import type { JellyfinItem } from './useJellyfin.ts';

const episode = (
  seriesId: string,
  season: number,
  number: number
): JellyfinItem => ({
  Id: `${seriesId}-${season}-${number}`,
  Name: `Episode ${number}`,
  Type: 'Episode',
  SeriesId: seriesId,
  SeriesName: seriesId.toUpperCase(),
  ParentIndexNumber: season,
  IndexNumber: number,
});

describe('Jellyfin announcements', () => {
  test('groups episodes by series and keeps movies separate', () => {
    const movie = { Id: 'm', Name: 'Spirited Away', Type: 'Movie' };
    const groups = groupNewItems([
      episode('a', 1, 1),
      movie,
      episode('b', 1, 1),
      episode('a', 1, 2),
      { Id: 's', Name: 'A whole series', Type: 'Series' },
    ]);

    assert.deepEqual(
      groups.map((group) =>
        group.kind === 'movie'
          ? group.item.Name
          : `${group.seriesName}: ${group.episodes.length}`
      ),
      ['A: 2', 'Spirited Away', 'B: 1']
    );
  });

  test('describes episodes as compact ranges', () => {
    const season = (numbers: number[], number = 1) =>
      numbers.map((n) => episode('a', number, n));

    assert.equal(describeEpisodes(season([1])), 'S01E01');
    assert.equal(describeEpisodes(season([3, 1, 2, 2])), 'S01E01–E03');
    assert.equal(describeEpisodes(season([2, 5])), 'S01E02, E05');
    assert.equal(
      describeEpisodes([...season([1, 2], 2), ...season([10])]),
      'S01E10 · S02E01–E02'
    );
    assert.equal(
      describeEpisodes([{ Id: 'x', Name: 'Pilot', Type: 'Episode' }]),
      ''
    );
  });
});

describe('Jellyfin libraries', () => {
  const libraries = [
    { Name: 'Movies', ItemId: '1' },
    { Name: 'Shows', ItemId: '2' },
    { Name: 'Home Videos', ItemId: '3' },
  ];

  test('reads a comma-separated list of names, ignoring case', () => {
    assert.deepEqual(parseLibraryList(' Home Videos ,kids,, '), [
      'home videos',
      'kids',
    ]);
    assert.deepEqual(parseLibraryList(undefined), []);
  });

  test('leaves out excluded libraries and reports unknown names', () => {
    const { included, unknown } = pickLibraries(
      libraries,
      parseLibraryList('home videos, Kids')
    );

    assert.deepEqual(
      included.map(({ Name }) => Name),
      ['Movies', 'Shows']
    );
    assert.deepEqual(unknown, ['kids']);
  });
});

describe('Jellyfin posts', () => {
  test('formats runtimes like 2:09:01', () => {
    assert.equal(formatRuntime(77_410_000_000), '2:09:01');
    assert.equal(formatRuntime(25_200_000_000), '0:42:00');
    assert.equal(formatRuntime(undefined), undefined);
  });

  test('describes a movie with its summary, runtime and rating', () => {
    assert.deepEqual(
      describeAnnouncement({
        kind: 'movie',
        item: {
          Id: '1',
          Name: 'Glass',
          Type: 'Movie',
          ProductionYear: 2019,
          Overview: 'Crumb is *still* on the loose.',
          RunTimeTicks: 77_410_000_000,
          CommunityRating: 6.6,
        },
      }),
      {
        title: 'Glass (2019)',
        description:
          '**New movie added**\n\n*Crumb is \\*still\\* on the loose.*\n\nRuntime: 2:09:01\nRating: 6.6',
      }
    );
  });

  test("uses the library's language", () => {
    assert.deepEqual(
      describeAnnouncement({
        kind: 'movie',
        item: {
          Id: '1',
          Name: 'Glass',
          Type: 'Movie',
          RunTimeTicks: 77_410_000_000,
          CommunityRating: 6.6,
          language: 'de',
        },
      }).description,
      '**Neuer Film hinzugefügt**\n\nLaufzeit: 2:09:01\nBewertung: 6.6'
    );
    assert.match(
      describeAnnouncement({
        kind: 'movie',
        item: { Id: '1', Name: 'Glass', Type: 'Movie', language: 'ja' },
      }).description,
      /New movie added/
    );
  });

  test('lists several episodes without a summary', () => {
    const episode = (number: number) => ({
      Id: String(number),
      Name: `Episode ${number}`,
      Type: 'Episode',
      SeriesId: 's',
      ParentIndexNumber: 1,
      IndexNumber: number,
    });

    assert.deepEqual(
      describeAnnouncement({
        kind: 'episodes',
        seriesId: 's',
        seriesName: 'Severance',
        episodes: [episode(1), episode(2)],
      }),
      {
        title: 'Severance',
        description: '**2 new episodes added**\nS01E01–E02',
      }
    );
  });
});
