import { describe, expect, it } from 'vitest';
import { DESTINATIONS } from '../data/destinations';
import { extractVibesFromNote, mergeVibesWithNote } from './noteToVibes';
import { scoreDestinations } from './scoring';
import type { Preferences } from '../types';

describe('noteToVibes', () => {
  it('extracts matching vibe tags from free-text notes', () => {
    expect(extractVibesFromNote('quiet but good food')).toEqual([
      'food',
      'relaxation',
    ]);
    expect(extractVibesFromNote('mountain trekking and waterfalls')).toEqual([
      'mountains',
      'nature',
    ]);
    expect(extractVibesFromNote('')).toEqual([]);
  });

  it('merges explicit vibes with note vibes without duplicates', () => {
    expect(
      mergeVibesWithNote(['food', 'city'], 'quiet spa and great food')
    ).toEqual(['food', 'city', 'relaxation']);
  });

  it('feeds extracted note vibes into plain scoring', () => {
    const basePrefs: Preferences = {
      name: 'Aman',
      regionPreference: 'india',
      originCity: 'Delhi',
      climates: ['warm'],
      budget: 60000,
      vibes: [],
      weights: { climate: 1, budget: 1, vibe: 5 },
      dealbreakers: [],
      tripLength: 5,
    };

    const withNote: Preferences = {
      ...basePrefs,
      note: 'quiet beach chill and seafood',
    };

    const plain = scoreDestinations(basePrefs, basePrefs, DESTINATIONS, 'average');
    const enhanced = scoreDestinations(withNote, withNote, DESTINATIONS, 'average');

    expect(enhanced[0].destination.vibes).toContain('beaches');
    expect(enhanced[0].finalScore).toBeGreaterThan(plain[0].finalScore);
  });
});
