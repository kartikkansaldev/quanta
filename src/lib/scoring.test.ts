import { describe, expect, it } from 'vitest';
import { DESTINATIONS } from '../data/destinations';
import { calculateCostEstimate } from './cost';
import { formatINR } from './currency';
import {
  breaksDealbreaker,
  getRelaxationSuggestions,
  LONG_FLIGHT_HOURS_THRESHOLD,
  scoreDestinations,
} from './scoring';
import type { Destination, Preferences } from '../types';

function makePrefs(overrides: Partial<Preferences> = {}): Preferences {
  return {
    name: 'Alex',
    regionPreference: 'both',
    originCity: 'Delhi',
    climates: ['mild'],
    budget: 75000,
    vibes: ['mountains', 'nature', 'adventure'],
    weights: { climate: 3, budget: 3, vibe: 3 },
    dealbreakers: [],
    tripLength: 5,
    ...overrides,
  };
}

describe('formatINR', () => {
  it('formats amounts using Indian numbering system', () => {
    expect(formatINR(125000)).toBe('₹1,25,000');
    expect(formatINR(10000)).toBe('₹10,000');
    expect(formatINR(1000000)).toBe('₹10,00,000');
  });
});

describe('scoreDestinations', () => {
  it('gives 100% fairness and equal scores for identical preferences', () => {
    const prefsA = makePrefs({ name: 'Aman' });
    const prefsB = makePrefs({ name: 'Aman' });

    const results = scoreDestinations(prefsA, prefsB, DESTINATIONS, 'average');

    expect(results.length).toBe(DESTINATIONS.length);
    for (const item of results) {
      expect(item.scoreA).toBe(item.scoreB);
      expect(item.fairness).toBe(100);
      expect(item.finalScore).toBe(item.scoreA);
    }
    expect(results[0].explanation).toContain('Aman gets');
  });

  it('finds fair mixed destinations for opposite preferences (mountains/cold vs beaches/hot)', () => {
    const mountainLover = makePrefs({
      name: 'Aman',
      climates: ['cold', 'mild'],
      vibes: ['mountains', 'adventure', 'nature'],
      budget: 80000,
    });
    const beachLover = makePrefs({
      name: 'Priya',
      climates: ['warm', 'hot'],
      vibes: ['beaches', 'relaxation', 'food'],
      budget: 80000,
    });

    const results = scoreDestinations(
      mountainLover,
      beachLover,
      DESTINATIONS,
      'average'
    );

    expect(results.length).toBe(DESTINATIONS.length);
    const top = results[0];
    expect(top.fairness).toBeGreaterThanOrEqual(65);
    expect(Math.min(top.scoreA, top.scoreB)).toBeGreaterThanOrEqual(50);
  });

  it('enforces "Where to?" regionPreference as a hard filter and suggests relaxation on conflict', () => {
    const indiaOnly = makePrefs({ name: 'Aman', regionPreference: 'india' });
    const both = makePrefs({ name: 'Priya', regionPreference: 'both' });

    const onlyIndia = scoreDestinations(indiaOnly, both, DESTINATIONS, 'average');
    expect(onlyIndia.length).toBe(15);
    expect(onlyIndia.every((r) => r.destination.region === 'india')).toBe(true);

    const intlOnly = makePrefs({
      name: 'Priya',
      regionPreference: 'international',
    });
    const onlyIntl = scoreDestinations(both, intlOnly, DESTINATIONS, 'average');
    expect(onlyIntl.length).toBe(15);
    expect(onlyIntl.every((r) => r.destination.region === 'international')).toBe(
      true
    );

    const conflict = scoreDestinations(
      indiaOnly,
      intlOnly,
      DESTINATIONS,
      'average'
    );
    expect(conflict).toEqual([]);

    const hints = getRelaxationSuggestions(indiaOnly, intlOnly, DESTINATIONS);
    expect(hints.some((h) => h.includes('Where to?'))).toBe(true);
  });

  it('adjusts flight cost estimates based on originCity', () => {
    const manali = DESTINATIONS.find((d) => d.id === 'manali')!;
    const fromChandigarh = makePrefs({ originCity: 'Chandigarh' });
    const fromChennai = makePrefs({ originCity: 'Chennai' });

    const cost = calculateCostEstimate(manali, fromChandigarh, fromChennai, 5);
    expect(cost.flightsA).toBeLessThan(cost.flightsB);
    expect(cost.totalPerPersonA).toBeLessThan(cost.totalPerPersonB);
    expect(cost.totalGroup).toBe(cost.totalPerPersonA + cost.totalPerPersonB);
  });

  it('excludes destinations violating either person’s dealbreakers', () => {
    const prefsA = makePrefs({
      dealbreakers: ['no_long_flights'],
    });
    const prefsB = makePrefs({
      dealbreakers: ['no_extreme_heat', 'no_extreme_cold'],
    });

    const results = scoreDestinations(prefsA, prefsB, DESTINATIONS, 'average');

    expect(results.length).toBeGreaterThan(0);
    for (const r of results) {
      expect(r.destination.flight_hours).toBeLessThanOrEqual(
        LONG_FLIGHT_HOURS_THRESHOLD
      );
      expect(r.destination.climate).not.toBe('hot');
      expect(r.destination.climate).not.toBe('cold');
      expect(breaksDealbreaker(r.destination, ['no_long_flights'])).toBe(false);
    }
  });

  it('reflects weight changes when budget vs vibe priority shifts', () => {
    const cheapMismatch: Destination = {
      id: 'cheap-city',
      name: 'Budget Spot',
      country: 'India',
      region: 'india',
      climate: 'hot',
      avg_daily_cost: 2200,
      flight_cost_estimate: 6500,
      flight_hours: 2,
      vibes: ['nightlife', 'city'],
      lat: 19.0,
      lng: 72.8,
      best_months: ['Jan'],
      activities: [{ id: 'a1', name: 'Club', vibe: 'nightlife', cost: 800 }],
    };

    const priceyDream: Destination = {
      id: 'pricey-mountains',
      name: 'Dream Peaks',
      country: 'Switzerland',
      region: 'international',
      climate: 'mild',
      avg_daily_cost: 22000,
      flight_cost_estimate: 65000,
      flight_hours: 9,
      vibes: ['mountains', 'nature', 'adventure'],
      lat: 46.6,
      lng: 7.8,
      best_months: ['Jun'],
      visa_note: 'Schengen visa required.',
      activities: [{ id: 'a2', name: 'Hike', vibe: 'mountains', cost: 5000 }],
    };

    const budgetFocusedA = makePrefs({
      budget: 25000,
      weights: { climate: 1, budget: 5, vibe: 1 },
    });
    const budgetFocusedB = makePrefs({
      budget: 25000,
      weights: { climate: 1, budget: 5, vibe: 1 },
    });

    const budgetWinner = scoreDestinations(
      budgetFocusedA,
      budgetFocusedB,
      [cheapMismatch, priceyDream],
      'average'
    );
    expect(budgetWinner[0].destination.id).toBe('cheap-city');

    const vibeFocusedA = makePrefs({
      budget: 25000,
      weights: { climate: 5, budget: 1, vibe: 5 },
    });
    const vibeFocusedB = makePrefs({
      budget: 25000,
      weights: { climate: 5, budget: 1, vibe: 5 },
    });

    const vibeWinner = scoreDestinations(
      vibeFocusedA,
      vibeFocusedB,
      [cheapMismatch, priceyDream],
      'average'
    );
    expect(vibeWinner[0].destination.id).toBe('pricey-mountains');
  });

  it('handles budget edge cases (zero budget and high INR budget)', () => {
    const zeroBudget = makePrefs({
      budget: 0,
      weights: { climate: 1, budget: 5, vibe: 1 },
    });
    const normal = makePrefs({ budget: 250000 });

    const zeroResults = scoreDestinations(
      zeroBudget,
      normal,
      DESTINATIONS,
      'average'
    );
    expect(zeroResults.length).toBe(DESTINATIONS.length);
    for (const r of zeroResults) {
      expect(r.costEstimate.fitsBudgetA).toBe(false);
      expect(r.scoreA).toBeLessThan(r.scoreB);
    }

    const highA = makePrefs({ budget: 1000000 });
    const highB = makePrefs({ budget: 1000000 });
    const highResults = scoreDestinations(highA, highB, DESTINATIONS, 'average');
    for (const r of highResults) {
      expect(r.costEstimate.fitsBudgetA).toBe(true);
      expect(r.costEstimate.fitsBudgetB).toBe(true);
    }
  });

  it('returns empty array and helpful relaxation suggestions when dealbreakers exclude all destinations', () => {
    const hotOnly: Destination[] = DESTINATIONS.filter(
      (d) => d.climate === 'hot'
    );
    const prefsA = makePrefs({ dealbreakers: ['no_extreme_heat'] });
    const prefsB = makePrefs();

    const results = scoreDestinations(prefsA, prefsB, hotOnly, 'average');
    expect(results).toEqual([]);

    const hints = getRelaxationSuggestions(prefsA, prefsB, hotOnly);
    expect(hints.length).toBeGreaterThan(0);
    expect(hints.some((h) => h.toLowerCase().includes('heat'))).toBe(true);

    const emptyCatalog = scoreDestinations(prefsA, prefsB, [], 'average');
    expect(emptyCatalog).toEqual([]);
  });

  it('maximizes the lower score in "no_one_unhappy" mode', () => {
    const lopsided: Destination = {
      id: 'lopsided',
      name: 'Lopsided Bay',
      country: 'India',
      region: 'india',
      climate: 'mild',
      avg_daily_cost: 3500,
      flight_cost_estimate: 7500,
      flight_hours: 2,
      vibes: ['mountains', 'nature', 'adventure'],
      lat: 30,
      lng: 78,
      best_months: ['May'],
      activities: [{ id: 'l1', name: 'Peak', vibe: 'mountains', cost: 800 }],
    };

    const balanced: Destination = {
      id: 'balanced',
      name: 'Balanced Cove',
      country: 'India',
      region: 'india',
      climate: 'warm',
      avg_daily_cost: 4000,
      flight_cost_estimate: 8500,
      flight_hours: 2.5,
      vibes: ['mountains', 'beaches'],
      lat: 15,
      lng: 74,
      best_months: ['May'],
      activities: [
        { id: 'b1', name: 'Hill', vibe: 'mountains', cost: 800 },
        { id: 'b2', name: 'Surf', vibe: 'beaches', cost: 900 },
      ],
    };

    const prefsA = makePrefs({
      climates: ['mild'],
      vibes: ['mountains', 'nature', 'adventure'],
      weights: { climate: 5, budget: 1, vibe: 5 },
    });
    const prefsB = makePrefs({
      climates: ['hot'],
      vibes: ['beaches', 'nightlife', 'city'],
      weights: { climate: 5, budget: 1, vibe: 5 },
    });

    const minMax = scoreDestinations(
      prefsA,
      prefsB,
      [lopsided, balanced],
      'no_one_unhappy'
    );
    expect(minMax[0].destination.id).toBe('balanced');
    expect(minMax[0].finalScore).toBe(
      Math.min(minMax[0].scoreA, minMax[0].scoreB)
    );
  });
});
