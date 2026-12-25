import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  describeEpisodes,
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
      '1 new episode'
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
