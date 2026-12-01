// Supabase Edge Function: explain-trip
// Receives ONLY top 3 destinations, both travelers' vibe tags, happiness scores,
// and optional free-text notes. Returns 1-2 sentences per destination plus a
// compromise tip when one person's score is > 15 points lower than the other's.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface DestinationInput {
  id: string;
  name: string;
  country: string;
  vibes: string[];
  scoreA: number;
  scoreB: number;
}

interface ExplainRequest {
  destinations: DestinationInput[];
  vibesA: string[];
  vibesB: string[];
  notesA?: string;
  notesB?: string;
}

interface DestinationExplanation {
  summary: string;
  compromiseTip: string | null;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function sanitizeShortText(input: unknown, maxLen = 160): string {
  if (typeof input !== 'string') return '';
  return input.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeTags(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 6);
}

async function computeCacheKey(payload: ExplainRequest): Promise<string> {
  const canonical = JSON.stringify({
    destinations: payload.destinations.map((d) => ({
      id: d.id,
      scoreA: d.scoreA,
      scoreB: d.scoreB,
    })),
    vibesA: [...payload.vibesA].sort(),
    vibesB: [...payload.vibesB].sort(),
    notesA: payload.notesA ?? '',
    notesB: payload.notesB ?? '',
  });
  const encoded = new TextEncoder().encode(canonical);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function buildPrompt(payload: ExplainRequest): string {
  const destLines = payload.destinations
    .map((d) => {
      const gap = Math.abs(d.scoreA - d.scoreB);
      return `- id="${d.id}" (${d.name}, ${d.country}), vibes=[${d.vibes.join(', ')}], scoreA=${d.scoreA}%, scoreB=${d.scoreB}%, gap=${gap}`;
    })
    .join('\n');

  return [
    'You are a concise travel matchmaker for two travelers (Traveler A and Traveler B).',
    `Traveler A vibes: [${payload.vibesA.join(', ') || 'flexible'}]${payload.notesA ? `; note: "${payload.notesA}"` : ''}`,
    `Traveler B vibes: [${payload.vibesB.join(', ') || 'flexible'}]${payload.notesB ? `; note: "${payload.notesB}"` : ''}`,
    'Top 3 destinations:',
    destLines,
    '',
    'Respond ONLY with valid JSON matching:',
    '{"explanations":{"<id>":{"summary":"1-2 concise sentences on why this destination works for both travelers.","compromiseTip":"1 practical tip if gap > 15, otherwise null"}}}',
    'Rules: Do not mention names or personal data. Keep each summary under 35 words. Set compromiseTip to null when gap <= 15.',
  ].join('\n');
}

function parseLlmJson(
  rawText: string,
  destinations: DestinationInput[]
): Record<string, DestinationExplanation> | null {
  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned) as {
      explanations?: Record<
        string,
        { summary?: unknown; compromiseTip?: unknown }
      >;
    };
    if (!parsed.explanations || typeof parsed.explanations !== 'object') {
      return null;
    }

    const result: Record<string, DestinationExplanation> = {};
    for (const dest of destinations) {
      const entry = parsed.explanations[dest.id];
      if (!entry || typeof entry.summary !== 'string' || !entry.summary.trim()) {
        return null;
      }
      const needsTip = Math.abs(dest.scoreA - dest.scoreB) > 15;
      const tip =
        needsTip && typeof entry.compromiseTip === 'string' && entry.compromiseTip.trim()
          ? entry.compromiseTip.trim()
          : null;
      result[dest.id] = {
        summary: entry.summary.trim(),
        compromiseTip: tip,
      };
    }
    return result;
  } catch {
    return null;
  }
}

async function callGemini(prompt: string, apiKey: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: 'application/json',
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Gemini error ${res.status}`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

async function callOpenAI(prompt: string, apiKey: string): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!res.ok) {
    throw new Error(`OpenAI error ${res.status}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content ?? '';
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ source: 'fallback', explanations: null }, 200);
  }

  // Verify caller JWT
  const authHeader = req.headers.get('Authorization') ?? '';
  const userClient = createClient(supabaseUrl, anonKey || serviceRoleKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData.user) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  // Parse & strictly whitelist only allowed fields (no other personal data)
  let rawBody: Record<string, unknown>;
  try {
    rawBody = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  const rawDests = Array.isArray(rawBody.destinations)
    ? rawBody.destinations.slice(0, 3)
    : [];
  const destinations: DestinationInput[] = rawDests
    .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
    .map((d) => ({
      id: sanitizeShortText(d.id, 60),
      name: sanitizeShortText(d.name, 80),
      country: sanitizeShortText(d.country, 60),
      vibes: sanitizeTags(d.vibes),
      scoreA: Math.max(0, Math.min(100, Math.round(Number(d.scoreA ?? 0)))),
      scoreB: Math.max(0, Math.min(100, Math.round(Number(d.scoreB ?? 0)))),
    }))
    .filter((d) => d.id && d.name);

  if (destinations.length === 0) {
    return jsonResponse({ source: 'fallback', explanations: null }, 200);
  }

  const payload: ExplainRequest = {
    destinations,
    vibesA: sanitizeTags(rawBody.vibesA),
    vibesB: sanitizeTags(rawBody.vibesB),
    notesA: sanitizeShortText(rawBody.notesA, 160) || undefined,
    notesB: sanitizeShortText(rawBody.notesB, 160) || undefined,
  };

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const cacheKey = await computeCacheKey(payload);

  // 1. Check cache first (does not consume LLM quota)
  const { data: cached } = await admin
    .from('explanations_cache')
    .select('explanations, source')
    .eq('cache_key', cacheKey)
    .maybeSingle();

  if (cached?.explanations) {
    return jsonResponse(
      { source: cached.source ?? 'llm', cached: true, explanations: cached.explanations },
      200
    );
  }

  // 2. If no LLM key is configured as a Supabase secret, return graceful fallback
  const geminiKey = Deno.env.get('GEMINI_API_KEY')?.trim() ?? '';
  const openAiKey = Deno.env.get('OPENAI_API_KEY')?.trim() ?? '';
  if (!geminiKey && !openAiKey) {
    return jsonResponse({ source: 'fallback', explanations: null }, 200);
  }

  // 3. Enforce per-user rate limit (20 requests/hour)
  const { data: allowed, error: rateErr } = await admin.rpc(
    'check_explain_rate_limit',
    {
      p_user_id: userData.user.id,
      p_max_requests: 20,
    }
  );
  if (rateErr || allowed === false) {
    return jsonResponse(
      { error: 'Rate limit exceeded', source: 'fallback', explanations: null },
      429
    );
  }

  // 4. Call configured LLM provider
  try {
    const prompt = buildPrompt(payload);
    const rawLlmText = geminiKey
      ? await callGemini(prompt, geminiKey)
      : await callOpenAI(prompt, openAiKey);

    const parsed = parseLlmJson(rawLlmText, destinations);
    if (!parsed) {
      return jsonResponse({ source: 'fallback', explanations: null }, 200);
    }

    await admin.from('explanations_cache').upsert(
      {
        cache_key: cacheKey,
        explanations: parsed,
        source: 'llm',
      },
      { onConflict: 'cache_key' }
    );

    return jsonResponse(
      { source: 'llm', cached: false, explanations: parsed },
      200
    );
  } catch {
    return jsonResponse({ source: 'fallback', explanations: null }, 200);
  }
});
