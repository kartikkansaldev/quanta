import { describe, expect, it } from 'vitest';
import { DESTINATIONS } from '../data/destinations';
import { buildItinerary, calculateItineraryBalance } from './itinerary';
import type { Preferences, TripLength } from '../types';

const prefsA: Preferences = {
  name: 'Aman',
  regionPreference: 'both',
  originCity: 'Delhi',
  climates: ['cold', 'mild'],
  budget: 75000,
  vibes: ['mountains', 'adventure', 'nature'],
  weights: { climate: 3, budget: 3, vibe: 5 },
  dealbreakers: [],
  tripLength: 5,
};

const prefsB: Preferences = {
  name: 'Priya',
  regionPreference: 'both',
  originCity: 'Mumbai',
  climates: ['warm', 'hot'],
  budget: 75000,
  vibes: ['beaches', 'relaxation', 'food'],
  weights: { climate: 3, budget: 3, vibe: 5 },
  dealbreakers: [],
  tripLength: 5,
};

describe('buildItinerary', () => {
  it.each([3, 5, 7] as TripLength[])(
    'builds a %i-day itinerary respecting the 60% max per person balance rule',
    (tripLength) => {
      for (const dest of DESTINATIONS) {
        const plan = buildItinerary(dest, prefsA, prefsB, tripLength);
        expect(plan.length).toBe(tripLength);

        const balance = calculateItineraryBalance(plan);
        expect(balance.total).toBeGreaterThan(0);
        expect(balance.isBalanced).toBe(true);
        expect(balance.countA / balance.total).toBeLessThanOrEqual(0.6);
        expect(balance.countB / balance.total).toBeLessThanOrEqual(0.6);
      }
    }
  );

  it('enforces <= 60% even when all activities match only Person A', () => {
    const dest = {
      ...DESTINATIONS[0],
      activities: DESTINATIONS[0].activities.map((a, i) => ({
        ...a,
        id: `m-${i}`,
        vibe: 'mountains' as const,
      })),
    };

    const plan = buildItinerary(dest, prefsA, prefsB, 5);
    const balance = calculateItineraryBalance(plan);
    expect(balance.isBalanced).toBe(true);
    expect(balance.countA / balance.total).toBeLessThanOrEqual(0.6);
  });
});
