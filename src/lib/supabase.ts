import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

const ADJECTIVES = [
  'Swift',
  'Coastal',
  'Misty',
  'Golden',
  'Alpine',
  'Coral',
  'Cedar',
  'Solar',
  'Breezy',
  'Azure',
];

const ANIMALS = [
  'Falcon',
  'Otter',
  'Ibex',
  'Lynx',
  'Heron',
  'Kite',
  'Wren',
  'Fox',
  'Dolphin',
  'Crane',
];

const DISPLAY_NAME_KEY = 'dtb_anonymous_display_name';

export function getSupabaseConfig(): { url: string; anonKey: string } {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabaseConfig();
  return Boolean(url && anonKey);
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (cachedClient) return cachedClient;
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) {
    throw new Error(
      'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.'
    );
  }
  cachedClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  return cachedClient;
}

export function generateRandomDisplayName(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const animal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
  return `${adj} ${animal}`;
}

export function getOrCreateDisplayName(): string {
  if (typeof window === 'undefined') {
    return generateRandomDisplayName();
  }
  try {
    const existing = window.sessionStorage.getItem(DISPLAY_NAME_KEY);
    if (existing) return existing;
    const generated = generateRandomDisplayName();
    window.sessionStorage.setItem(DISPLAY_NAME_KEY, generated);
    return generated;
  } catch {
    return generateRandomDisplayName();
  }
}

export async function ensureAnonymousUser(): Promise<User> {
  const supabase = getSupabaseClient();
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(`Authentication check failed: ${sessionError.message}`);
  }
  if (sessionData.session?.user) {
    await supabase.realtime.setAuth(sessionData.session.access_token);
    return sessionData.session.user;
  }

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) {
    const msg = error?.message ?? 'Unknown anonymous sign-in error';
    throw new Error(
      `Anonymous sign-in failed (${msg}). Make sure Anonymous Sign-Ins are enabled in Supabase Auth Providers.`
    );
  }
  if (data.session?.access_token) {
    await supabase.realtime.setAuth(data.session.access_token);
  }
  return data.user;
}
