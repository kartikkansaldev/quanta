import { DESTINATIONS } from './destinations';
import {
  ensureAnonymousUser,
  getOrCreateDisplayName,
  getSupabaseClient,
  isSupabaseConfigured,
} from '../lib/supabase';
import type {
  Destination,
  ItineraryDay,
  ParticipantInfo,
  PersonRole,
  Preferences,
  RoomState,
  RoomSyncStatus,
  ScoringMode,
  SectionProgress,
} from '../types';

export function computeSectionProgress(
  prefs: Preferences | null
): SectionProgress {
  if (!prefs) {
    return {
      regionAndOrigin: false,
      climate: false,
      budget: false,
      vibes: false,
      weightsAndLength: false,
    };
  }
  return {
    regionAndOrigin: Boolean(prefs.regionPreference && prefs.originCity),
    climate: prefs.climates.length > 0,
    budget: prefs.budget >= 10000,
    vibes: prefs.vibes.length > 0,
    weightsAndLength:
      prefs.weights.climate >= 1 &&
      prefs.weights.budget >= 1 &&
      prefs.weights.vibe >= 1 &&
      [3, 5, 7].includes(prefs.tripLength),
  };
}

const EMPTY_SECTIONS: SectionProgress = computeSectionProgress(null);

// ================= IN-MEMORY FALLBACK (unit tests / no .env) =================
const mockRooms = new Map<string, RoomState>();
const mockListeners = new Map<string, Set<(room: RoomState) => void>>();

function notifyMockRoom(code: string) {
  const room = mockRooms.get(code);
  if (!room) return;
  const snapshot: RoomState = structuredClone(room);
  mockListeners.get(code)?.forEach((cb) => cb(snapshot));
}

function generateMockCode(): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = 'TRIP-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

// ================= ROOM ID CACHE FOR SUPABASE =================
const roomIdByCode = new Map<string, string>();
const readyByCodeRole = new Map<string, boolean>();

function normalizeError(err: unknown): Error {
  if (err instanceof Error) {
    const msg = err.message;
    if (msg.includes('INVALID_CODE')) {
      return new Error('Invalid room code. Please double-check and try again.');
    }
    if (msg.includes('ROOM_FULL')) {
      return new Error(
        'This trip room is full (maximum 2 travelers per room).'
      );
    }
    if (msg.includes('Could not find the table') || msg.includes('does not exist')) {
      return new Error(
        'Supabase tables are not initialized yet. Run supabase/migrations/001_init.sql in the Supabase SQL Editor.'
      );
    }
    return err;
  }
  return new Error('Unexpected database error');
}

export interface CreateRoomResult {
  roomId: string;
  code: string;
  role: PersonRole;
  displayName: string;
  userId: string;
}

export interface JoinRoomResult extends RoomState {
  myRole: PersonRole;
  myUserId: string;
  myDisplayName: string;
}

export async function getDestinations(): Promise<Destination[]> {
  if (!isSupabaseConfigured()) {
    return structuredClone(DESTINATIONS);
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('destinations')
    .select('*')
    .order('id', { ascending: true });

  if (error) {
    throw normalizeError(error);
  }

  if (!data || data.length === 0) {
    throw new Error(
      'Destinations table is empty. Run supabase/migrations/001_init.sql to seed destinations.'
    );
  }

  return data.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    country: String(row.country),
    region: row.region as Destination['region'],
    climate: row.climate as Destination['climate'],
    avg_daily_cost: Number(row.avg_daily_cost),
    flight_cost_estimate: Number(row.flight_cost_estimate),
    flight_hours: Number(row.flight_hours),
    vibes: (row.vibes ?? []) as Destination['vibes'],
    lat: Number(row.lat),
    lng: Number(row.lng),
    best_months: (row.best_months ?? []) as string[],
    visa_note: row.visa_note ? String(row.visa_note) : undefined,
    activities: (row.activities ?? []) as Destination['activities'],
  }));
}

export async function createRoom(): Promise<CreateRoomResult> {
  if (!isSupabaseConfigured()) {
    let code = generateMockCode();
    while (mockRooms.has(code)) {
      code = generateMockCode();
    }
    const displayName = getOrCreateDisplayName();
    const userId = 'mock-user-a';
    mockRooms.set(code, {
      id: code,
      code,
      participants: [
        {
          role: 'A',
          userId,
          displayName,
          joinedAt: new Date().toISOString(),
        },
      ],
      prefsA: null,
      prefsB: null,
      readyA: false,
      readyB: false,
      sectionsA: { ...EMPTY_SECTIONS },
      sectionsB: { ...EMPTY_SECTIONS },
      chosenDestinationId: null,
      scoringMode: 'average',
      itinerary: [],
    });
    return { roomId: code, code, role: 'A', displayName, userId };
  }

  const user = await ensureAnonymousUser();
  const displayName = getOrCreateDisplayName();
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.rpc('create_room_with_participant', {
    p_display_name: displayName,
  });

  if (error || !data || !Array.isArray(data) || data.length === 0) {
    throw normalizeError(error ?? new Error('Failed to create room'));
  }

  const row = data[0] as {
    room_id: string;
    code: string;
    role: PersonRole;
    display_name: string;
  };
  roomIdByCode.set(row.code, row.room_id);

  return {
    roomId: row.room_id,
    code: row.code,
    role: row.role,
    displayName: row.display_name,
    userId: user.id,
  };
}

async function fetchRoomSnapshotById(roomId: string): Promise<RoomState> {
  const supabase = getSupabaseClient();

  const [roomRes, partRes, prefRes, itinRes] = await Promise.all([
    supabase
      .from('rooms')
      .select('id, code, chosen_destination_id, scoring_mode')
      .eq('id', roomId)
      .single(),
    supabase
      .from('participants')
      .select('role, user_id, display_name, joined_at')
      .eq('room_id', roomId)
      .order('joined_at', { ascending: true }),
    supabase
      .from('preferences')
      .select('role, data, is_ready, completed_sections')
      .eq('room_id', roomId),
    supabase
      .from('itineraries')
      .select('days')
      .eq('room_id', roomId)
      .maybeSingle(),
  ]);

  if (roomRes.error || !roomRes.data) {
    throw normalizeError(roomRes.error ?? new Error('Room not found'));
  }
  if (partRes.error) throw normalizeError(partRes.error);
  if (prefRes.error) throw normalizeError(prefRes.error);
  if (itinRes.error) throw normalizeError(itinRes.error);

  const participants: ParticipantInfo[] = (partRes.data ?? []).map((p) => ({
    role: p.role as PersonRole,
    userId: String(p.user_id),
    displayName: String(p.display_name),
    joinedAt: String(p.joined_at),
  }));

  let prefsA: Preferences | null = null;
  let prefsB: Preferences | null = null;
  let readyA = false;
  let readyB = false;
  let sectionsA: SectionProgress = { ...EMPTY_SECTIONS };
  let sectionsB: SectionProgress = { ...EMPTY_SECTIONS };

  for (const row of prefRes.data ?? []) {
    const role = row.role as PersonRole;
    const data = row.data as Preferences;
    const sections =
      (row.completed_sections as SectionProgress) ?? computeSectionProgress(data);
    if (role === 'A') {
      prefsA = data;
      readyA = Boolean(row.is_ready);
      sectionsA = sections;
    } else {
      prefsB = data;
      readyB = Boolean(row.is_ready);
      sectionsB = sections;
    }
  }

  const code = String(roomRes.data.code);
  roomIdByCode.set(code, roomId);
  readyByCodeRole.set(`${code}:A`, readyA);
  readyByCodeRole.set(`${code}:B`, readyB);

  return {
    id: roomId,
    code,
    participants,
    prefsA,
    prefsB,
    readyA,
    readyB,
    sectionsA,
    sectionsB,
    chosenDestinationId: roomRes.data.chosen_destination_id
      ? String(roomRes.data.chosen_destination_id)
      : null,
    scoringMode: (roomRes.data.scoring_mode as ScoringMode) ?? 'average',
    itinerary: ((itinRes.data?.days as ItineraryDay[]) ?? []).slice(),
  };
}

export async function joinRoom(code: string): Promise<JoinRoomResult> {
  const normCode = code.trim().toUpperCase();
  if (!normCode) {
    throw new Error('Please enter a room code.');
  }

  if (!isSupabaseConfigured()) {
    const existing = mockRooms.get(normCode);
    if (!existing) {
      throw new Error(`Invalid room code "${normCode}".`);
    }
    const displayName = getOrCreateDisplayName();
    if (existing.participants.length >= 2) {
      throw new Error('This trip room is full (maximum 2 travelers per room).');
    }
    const myRole: PersonRole = existing.participants.some((p) => p.role === 'A')
      ? 'B'
      : 'A';
    const userId = `mock-user-${myRole.toLowerCase()}`;
    existing.participants.push({
      role: myRole,
      userId,
      displayName,
      joinedAt: new Date().toISOString(),
    });
    notifyMockRoom(normCode);
    return {
      ...structuredClone(existing),
      myRole,
      myUserId: userId,
      myDisplayName: displayName,
    };
  }

  const user = await ensureAnonymousUser();
  const displayName = getOrCreateDisplayName();
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.rpc('join_room_by_code', {
    p_code: normCode,
    p_display_name: displayName,
  });

  if (error || !data || !Array.isArray(data) || data.length === 0) {
    throw normalizeError(error ?? new Error('INVALID_CODE'));
  }

  const row = data[0] as {
    room_id: string;
    code: string;
    role: PersonRole;
    display_name: string;
  };
  roomIdByCode.set(row.code, row.room_id);

  const snapshot = await fetchRoomSnapshotById(row.room_id);
  return {
    ...snapshot,
    myRole: row.role,
    myUserId: user.id,
    myDisplayName: row.display_name,
  };
}

export async function leaveRoom(code: string): Promise<void> {
  const normCode = code.trim().toUpperCase();
  if (!isSupabaseConfigured()) {
    const room = mockRooms.get(normCode);
    if (!room) return;
    room.participants.pop();
    notifyMockRoom(normCode);
    return;
  }

  const roomId = roomIdByCode.get(normCode);
  if (!roomId) return;

  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('leave_room', { p_room_id: roomId });
  if (error) {
    throw normalizeError(error);
  }
}

export async function savePreferences(
  code: string,
  role: PersonRole,
  prefs: Preferences,
  options?: { isReady?: boolean }
): Promise<void> {
  const normCode = code.trim().toUpperCase();
  const sections = computeSectionProgress(prefs);
  const nextReady =
    options?.isReady ?? readyByCodeRole.get(`${normCode}:${role}`) ?? false;
  readyByCodeRole.set(`${normCode}:${role}`, nextReady);

  if (!isSupabaseConfigured()) {
    const room = mockRooms.get(normCode);
    if (!room) throw new Error(`Room "${normCode}" not found.`);
    if (role === 'A') {
      room.prefsA = structuredClone(prefs);
      room.sectionsA = sections;
      room.readyA = nextReady;
    } else {
      room.prefsB = structuredClone(prefs);
      room.sectionsB = sections;
      room.readyB = nextReady;
    }
    notifyMockRoom(normCode);
    return;
  }

  const roomId = roomIdByCode.get(normCode);
  if (!roomId) throw new Error(`Room "${normCode}" is not initialized.`);

  const user = await ensureAnonymousUser();
  const supabase = getSupabaseClient();

  const { error } = await supabase.from('preferences').upsert(
    {
      room_id: roomId,
      user_id: user.id,
      role,
      data: prefs,
      is_ready: nextReady,
      completed_sections: sections,
    },
    { onConflict: 'room_id,role' }
  );

  if (error) {
    throw normalizeError(error);
  }
}

export function subscribeToRoom(
  code: string,
  onChange: (room: RoomState) => void,
  onStatusChange?: (status: RoomSyncStatus) => void
): () => void {
  const normCode = code.trim().toUpperCase();

  if (!isSupabaseConfigured()) {
    if (!mockListeners.has(normCode)) {
      mockListeners.set(normCode, new Set());
    }
    const set = mockListeners.get(normCode)!;
    set.add(onChange);
    onStatusChange?.('connected');

    const current = mockRooms.get(normCode);
    if (current) {
      onChange(structuredClone(current));
    }

    return () => {
      set.delete(onChange);
      if (set.size === 0) {
        mockListeners.delete(normCode);
      }
    };
  }

  const roomId = roomIdByCode.get(normCode);
  if (!roomId) {
    onStatusChange?.('disconnected');
    return () => {};
  }

  const supabase = getSupabaseClient();
  let disposed = false;
  let refreshTimer: number | null = null;

  const refresh = async () => {
    if (disposed) return;
    try {
      const snap = await fetchRoomSnapshotById(roomId);
      if (!disposed) {
        onChange(snap);
      }
    } catch {
      if (!disposed) {
        onStatusChange?.('reconnecting');
      }
    }
  };

  const scheduleRefresh = () => {
    if (disposed) return;
    if (refreshTimer !== null) {
      window.clearTimeout(refreshTimer);
    }
    refreshTimer = window.setTimeout(() => {
      refreshTimer = null;
      void refresh();
    }, 60);
  };

  void refresh();

  const channel = supabase
    .channel(`room-sync-${roomId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'rooms',
        filter: `id=eq.${roomId}`,
      },
      scheduleRefresh
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'participants',
        filter: `room_id=eq.${roomId}`,
      },
      scheduleRefresh
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'preferences',
        filter: `room_id=eq.${roomId}`,
      },
      scheduleRefresh
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'itineraries',
        filter: `room_id=eq.${roomId}`,
      },
      scheduleRefresh
    )
    .subscribe((status) => {
      if (disposed) return;
      if (status === 'SUBSCRIBED') {
        onStatusChange?.('connected');
        void refresh();
      } else if (
        status === 'CHANNEL_ERROR' ||
        status === 'TIMED_OUT' ||
        status === 'CLOSED'
      ) {
        onStatusChange?.('reconnecting');
      }
    });

  const handleOnline = () => {
    if (disposed) return;
    onStatusChange?.('reconnecting');
    void refresh().then(() => {
      if (!disposed) onStatusChange?.('connected');
    });
  };

  const handleOffline = () => {
    if (!disposed) onStatusChange?.('reconnecting');
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  return () => {
    disposed = true;
    if (refreshTimer !== null) {
      window.clearTimeout(refreshTimer);
    }
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    void supabase.removeChannel(channel);
  };
}

export async function saveItinerary(
  code: string,
  itinerary: ItineraryDay[],
  destinationId?: string | null
): Promise<void> {
  const normCode = code.trim().toUpperCase();

  if (!isSupabaseConfigured()) {
    const room = mockRooms.get(normCode);
    if (!room) throw new Error(`Room "${normCode}" not found.`);
    room.itinerary = structuredClone(itinerary);
    notifyMockRoom(normCode);
    return;
  }

  const roomId = roomIdByCode.get(normCode);
  if (!roomId) throw new Error(`Room "${normCode}" is not initialized.`);

  const supabase = getSupabaseClient();
  const { error } = await supabase.from('itineraries').upsert(
    {
      room_id: roomId,
      destination_id: destinationId ?? null,
      days: itinerary,
    },
    { onConflict: 'room_id' }
  );

  if (error) {
    throw normalizeError(error);
  }
}

export async function saveChosenDestination(
  code: string,
  destinationId: string | null
): Promise<void> {
  const normCode = code.trim().toUpperCase();

  if (!isSupabaseConfigured()) {
    const room = mockRooms.get(normCode);
    if (!room) throw new Error(`Room "${normCode}" not found.`);
    room.chosenDestinationId = destinationId;
    notifyMockRoom(normCode);
    return;
  }

  const roomId = roomIdByCode.get(normCode);
  if (!roomId) throw new Error(`Room "${normCode}" is not initialized.`);

  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('rooms')
    .update({ chosen_destination_id: destinationId })
    .eq('id', roomId);

  if (error) {
    throw normalizeError(error);
  }
}

export async function saveScoringMode(
  code: string,
  scoringMode: ScoringMode
): Promise<void> {
  const normCode = code.trim().toUpperCase();

  if (!isSupabaseConfigured()) {
    const room = mockRooms.get(normCode);
    if (!room) throw new Error(`Room "${normCode}" not found.`);
    room.scoringMode = scoringMode;
    notifyMockRoom(normCode);
    return;
  }

  const roomId = roomIdByCode.get(normCode);
  if (!roomId) throw new Error(`Room "${normCode}" is not initialized.`);

  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('rooms')
    .update({ scoring_mode: scoringMode })
    .eq('id', roomId);

  if (error) {
    throw normalizeError(error);
  }
}
