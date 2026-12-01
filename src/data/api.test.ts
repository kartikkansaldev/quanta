import { describe, expect, it, vi } from 'vitest';
import {
  createRoom,
  getDestinations,
  joinRoom,
  saveChosenDestination,
  saveItinerary,
  savePreferences,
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

describe('Phase 1 local data layer (api.ts)', () => {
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

  it('creates a room, joins it, saves state, and notifies subscribers', async () => {
    const { code } = await createRoom();
    expect(code).toMatch(/^TRIP-\d{4}$/);

    const joined = await joinRoom(code);
    expect(joined.code).toBe(code);

    const listener = vi.fn();
    const unsubscribe = subscribeToRoom(code, listener);

    await savePreferences(code, 'A', samplePrefs);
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
    await saveItinerary(code, itinerary);

    const latest = listener.mock.calls.at(-1)?.[0];
    expect(latest.prefsA?.name).toBe('Sam');
    expect(latest.chosenDestinationId).toBe('goa');
    expect(latest.itinerary).toHaveLength(1);

    unsubscribe();
  });

  it('throws on invalid room code', async () => {
    await expect(joinRoom('TRIP-0000')).rejects.toThrow();
  });
});
