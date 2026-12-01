import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  computeSectionProgress,
  createRoom,
  getDestinations,
  joinRoom,
  leaveRoom,
  saveChosenDestination,
  saveItinerary,
  savePreferences,
  saveScoringMode,
  subscribeToRoom,
} from './api';
import type { ItineraryDay, Preferences } from '../types';

const samplePrefs: Preferences = {
  name: 'Sam',
  regionPreference: 'both',
  originCity: 'Bengaluru',
  climates: ['mild', 'warm'],
  budget: 80000,
  vibes: ['food', 'city', 'culture'],
  weights: { climate: 3, budget: 3, vibe: 4 },
  dealbreakers: [],
  tripLength: 5,
};

describe('Data layer (api.ts) in local fallback mode', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns 30 destinations split into 15 India and 15 international with INR costs and visa notes', async () => {
    const list = await getDestinations();
    expect(list.length).toBe(30);

    const india = list.filter((d) => d.region === 'india');
    const intl = list.filter((d) => d.region === 'international');
    expect(india.length).toBe(15);
    expect(intl.length).toBe(15);

    const maxDomesticFlight = Math.max(
      ...india.map((d) => d.flight_cost_estimate)
    );
    const avgIntlFlight =
      intl.reduce((s, d) => s + d.flight_cost_estimate, 0) / intl.length;
    expect(avgIntlFlight).toBeGreaterThan(maxDomesticFlight);

    for (const d of list) {
      expect(d.id).toBeTruthy();
      expect(d.activities.length).toBeGreaterThanOrEqual(5);
      expect(d.vibes.length).toBeGreaterThanOrEqual(2);
      if (d.region === 'international') {
        expect(d.visa_note).toBeTruthy();
      }
    }
  });

  it('creates a room, enforces 2-participant limit, syncs state, and handles leave', async () => {
    const { code } = await createRoom();
    expect(code).toMatch(/^TRIP-[A-Z0-9]{6}$/);

    const joinedB = await joinRoom(code);
    expect(joinedB.code).toBe(code);
    expect(joinedB.myRole).toBe('B');
    expect(joinedB.participants).toHaveLength(2);

    // 3rd participant must be rejected
    await expect(joinRoom(code)).rejects.toThrow(/full/i);

    const listener = vi.fn();
    const unsubscribe = subscribeToRoom(code, listener);

    await savePreferences(code, 'A', samplePrefs, { isReady: true });
    await saveScoringMode(code, 'no_one_unhappy');
    await saveChosenDestination(code, 'goa');

    const itinerary: ItineraryDay[] = [
      {
        day: 1,
        items: [
          {
            id: 'item-1',
            activityId: 'goa-1',
            name: 'Palolem beach chill',
            vibe: 'beaches',
            cost: 800,
            attribution: 'A',
          },
        ],
      },
    ];
    await saveItinerary(code, itinerary, 'goa');

    const latest = listener.mock.calls.at(-1)?.[0];
    expect(latest.prefsA?.name).toBe('Sam');
    expect(latest.readyA).toBe(true);
    expect(latest.scoringMode).toBe('no_one_unhappy');
    expect(latest.chosenDestinationId).toBe('goa');
    expect(latest.itinerary).toHaveLength(1);

    await leaveRoom(code);
    const afterLeave = listener.mock.calls.at(-1)?.[0];
    expect(afterLeave.participants).toHaveLength(1);

    unsubscribe();
  });

  it('computes section progress accurately and rejects invalid room codes', async () => {
    expect(computeSectionProgress(null)).toEqual({
      regionAndOrigin: false,
      climate: false,
      budget: false,
      vibes: false,
      weightsAndLength: false,
    });
    expect(computeSectionProgress(samplePrefs)).toEqual({
      regionAndOrigin: true,
      climate: true,
      budget: true,
      vibes: true,
      weightsAndLength: true,
    });

    await expect(joinRoom('TRIP-000000')).rejects.toThrow(/Invalid room code/i);
  });
});
