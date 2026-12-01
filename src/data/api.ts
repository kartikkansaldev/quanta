import { DESTINATIONS } from './destinations';
import type {
  Destination,
  ItineraryDay,
  PersonRole,
  Preferences,
  RoomState,
} from '../types';

/**
 * Phase 1 in-memory store behind the unified data layer.
 * Phase 2 replaces these implementations with Supabase calls without changing UI components.
 */
const rooms = new Map<string, RoomState>();
const listeners = new Map<string, Set<(room: RoomState) => void>>();

function notifyRoom(code: string) {
  const room = rooms.get(code);
  if (!room) return;
  const snapshot: RoomState = structuredClone(room);
  listeners.get(code)?.forEach((cb) => cb(snapshot));
}

function generateCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `TRIP-${num}`;
}

export async function getDestinations(): Promise<Destination[]> {
  return structuredClone(DESTINATIONS);
}

export async function createRoom(): Promise<{ code: string }> {
  let code = generateCode();
  while (rooms.has(code)) {
    code = generateCode();
  }
  rooms.set(code, {
    code,
    prefsA: null,
    prefsB: null,
    chosenDestinationId: null,
    scoringMode: 'average',
    itinerary: [],
  });
  return { code };
}

export async function joinRoom(code: string): Promise<RoomState> {
  const existing = rooms.get(code);
  if (!existing) {
    throw new Error(`Room "${code}" not found.`);
  }
  return structuredClone(existing);
}

export async function savePreferences(
  code: string,
  role: PersonRole,
  prefs: Preferences
): Promise<void> {
  const room = rooms.get(code);
  if (!room) {
    throw new Error(`Room "${code}" not found.`);
  }
  if (role === 'A') {
    room.prefsA = structuredClone(prefs);
  } else {
    room.prefsB = structuredClone(prefs);
  }
  notifyRoom(code);
}

export function subscribeToRoom(
  code: string,
  onChange: (room: RoomState) => void
): () => void {
  if (!listeners.has(code)) {
    listeners.set(code, new Set());
  }
  const set = listeners.get(code)!;
  set.add(onChange);

  const current = rooms.get(code);
  if (current) {
    onChange(structuredClone(current));
  }

  return () => {
    set.delete(onChange);
    if (set.size === 0) {
      listeners.delete(code);
    }
  };
}

export async function saveItinerary(
  code: string,
  itinerary: ItineraryDay[]
): Promise<void> {
  const room = rooms.get(code);
  if (!room) {
    throw new Error(`Room "${code}" not found.`);
  }
  room.itinerary = structuredClone(itinerary);
  notifyRoom(code);
}

export async function saveChosenDestination(
  code: string,
  destinationId: string | null
): Promise<void> {
  const room = rooms.get(code);
  if (!room) {
    throw new Error(`Room "${code}" not found.`);
  }
  room.chosenDestinationId = destinationId;
  notifyRoom(code);
}
