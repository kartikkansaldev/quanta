import { describe, expect, it } from 'vitest';
import {
  areRegionsCompatible,
  computeMatchSimilarity,
  getMatchThreshold,
} from './matching';
import type { Preferences } from '../types';

function makePrefs(overrides: Partial<Preferences> = {}): Preferences {
  return {
    name: 'Swift Falcon',
    regionPreference: 'both',
    originCity: 'Delhi',
    climates: ['cold', 'mild'],
    budget: 70000,
    vibes: ['mountains', 'nature', 'adventure'],
    weights: { climate: 3, budget: 3, vibe: 4 },
    dealbreakers: [],
    tripLength: 5,
    ...overrides,
  };
}

describe('Quick Match similarity & threshold', () => {
  it('returns 100 in similar mode and 0 in opposite mode for identical preferences', () => {
    const a = makePrefs();
    const b = makePrefs();
    expect(computeMatchSimilarity(a, b, 'similar')).toBe(100);
    expect(computeMatchSimilarity(a, b, 'opposite')).toBe(0);
  });

  it('scores opposite tastes low in similar mode and high in opposite mode', () => {
    const mountainCold = makePrefs({
      climates: ['cold'],
      vibes: ['mountains', 'adventure', 'nature'],
      budget: 40000,
    });
    const beachHot = makePrefs({
      climates: ['hot'],
      vibes: ['beaches', 'nightlife', 'relaxation'],
      budget: 160000,
    });

    const sim = computeMatchSimilarity(mountainCold, beachHot, 'similar');
    const opp = computeMatchSimilarity(mountainCold, beachHot, 'opposite');

    expect(sim).toBeLessThan(20);
    expect(opp).toBeGreaterThan(80);
    expect(sim + opp).toBe(100);
  });

  it('checks region compatibility cleanly', () => {
    const india = makePrefs({ regionPreference: 'india' });
    const intl = makePrefs({ regionPreference: 'international' });
    const both = makePrefs({ regionPreference: 'both' });

    expect(areRegionsCompatible(india, intl)).toBe(false);
    expect(areRegionsCompatible(india, both)).toBe(true);
    expect(areRegionsCompatible(intl, both)).toBe(true);
    expect(areRegionsCompatible(india, india)).toBe(true);
  });

  it('lowers compatibility threshold every 15 seconds', () => {
    expect(getMatchThreshold(0)).toBe(70);
    expect(getMatchThreshold(14)).toBe(70);
    expect(getMatchThreshold(15)).toBe(50);
    expect(getMatchThreshold(29)).toBe(50);
    expect(getMatchThreshold(30)).toBe(30);
    expect(getMatchThreshold(44)).toBe(30);
    expect(getMatchThreshold(45)).toBe(0);
    expect(getMatchThreshold(60)).toBe(0);
  });
});
