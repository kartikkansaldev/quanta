import { describe, expect, it } from 'vitest';
import { DESTINATIONS } from '../data/destinations';
import {
  calculateCostEstimate,
  resolveDurationBlend,
  resolveTravellerNights,
} from './cost';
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

  it.each([1, 7, 14, 30] as TripLength[])(
    'builds valid balanced itineraries for %i-day trips with no unintended empty active days',
    (tripLength) => {
      for (const dest of DESTINATIONS) {
        const plan = buildItinerary(dest, prefsA, prefsB, tripLength);
        expect(plan.length).toBe(tripLength);

        const balance = calculateItineraryBalance(plan);
        expect(balance.total).toBeGreaterThan(0);
        expect(balance.isBalanced).toBe(true);
        expect(balance.countA / balance.total).toBeLessThanOrEqual(0.6);
        expect(balance.countB / balance.total).toBeLessThanOrEqual(0.6);

        for (const day of plan) {
          if (day.isRestDay) {
            expect(tripLength).toBeGreaterThan(14);
          } else {
            expect(day.items.length).toBeGreaterThanOrEqual(1);
            expect(day.items.length).toBeLessThanOrEqual(3);
          }
        }
      }
    }
  );
});

describe('duration blend and per-night cost calculations', () => {
  it('computes nights rules, flexible ±2 overlap, fallback, and weekly cost breakdown', () => {
    expect(resolveTravellerNights({ ...prefsA, tripLength: 1 })).toBe(0);
    expect(
      resolveTravellerNights({
        ...prefsA,
        tripLength: 7,
        nightsMode: 'ends_with_night',
      })
    ).toBe(7);
    expect(
      resolveTravellerNights({ ...prefsA, tripLength: 7, customNights: 5 })
    ).toBe(5);

    const avgBlend = resolveDurationBlend(
      { ...prefsA, tripLength: 5 },
      { ...prefsB, tripLength: 9 }
    );
    expect(avgBlend.days).toBe(7);
    expect(avgBlend.nights).toBe(6);
    expect(avgBlend.strategy).toBe('average');

    const overlapBlend = resolveDurationBlend(
      { ...prefsA, tripLength: 5, flexibleLength: true },
      { ...prefsB, tripLength: 9, flexibleLength: true }
    );
    expect(overlapBlend.overlapWindow).toEqual([7, 7]);
    expect(overlapBlend.days).toBe(7);
    expect(overlapBlend.strategy).toBe('overlap');

    const fallbackBlend = resolveDurationBlend(
      { ...prefsA, tripLength: 3, flexibleLength: true },
      { ...prefsB, tripLength: 13, flexibleLength: true }
    );
    expect(fallbackBlend.overlapWindow).toBeNull();
    expect(fallbackBlend.days).toBe(8);
    expect(fallbackBlend.strategy).toBe('average_fallback');

    const coorg = DESTINATIONS.find((d) => d.id === 'coorg')!;
    const dayTripCost = calculateCostEstimate(coorg, prefsA, prefsB, 1, undefined, 0);
    expect(dayTripCost.stay).toBe(0);
    expect(dayTripCost.tripDays).toBe(1);
    expect(dayTripCost.tripNights).toBe(0);

    const thirtyDayCost = calculateCostEstimate(
      coorg,
      prefsA,
      prefsB,
      30,
      buildItinerary(coorg, prefsA, prefsB, 30),
      29
    );
    expect(thirtyDayCost.weeklyBreakdown.length).toBe(5);
    expect(thirtyDayCost.perDayAvg).toBe(
      Math.round(thirtyDayCost.totalPerPerson / 30)
    );
  });
});
