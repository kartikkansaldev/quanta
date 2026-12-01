import type { VibeTag } from '../types';

const VIBE_KEYWORDS: Array<{ vibe: VibeTag; patterns: RegExp[] }> = [
  {
    vibe: 'mountains',
    patterns: [/\bmountain/i, /\bhill/i, /\bpeak/i, /\balpine/i, /\bsnow/i, /\btrek/i, /\bhik/i],
  },
  {
    vibe: 'beaches',
    patterns: [/\bbeach/i, /\bocean/i, /\bsea\b/i, /\bcoast/i, /\bisland/i, /\bsurf/i, /\bcove/i],
  },
  {
    vibe: 'city',
    patterns: [/\bcity\b/i, /\burban/i, /\bshopping/i, /\bskyline/i, /\bmuseum/i, /\bcafe/i],
  },
  {
    vibe: 'culture',
    patterns: [/\bcultur/i, /\bheritag/i, /\bhistory/i, /\btemple/i, /\bpalace/i, /\bart\b/i, /\bfort/i],
  },
  {
    vibe: 'food',
    patterns: [/\bfood/i, /\beat/i, /\bdining/i, /\bstreet food/i, /\bcuisine/i, /\bcoffee/i, /\brestaurant/i],
  },
  {
    vibe: 'adventure',
    patterns: [/\badventur/i, /\bthrill/i, /\brafting/i, /\bscuba/i, /\bdive/i, /\bparagliding/i, /\bkayak/i, /\bclimb/i],
  },
  {
    vibe: 'relaxation',
    patterns: [/\bquiet/i, /\bcalm/i, /\bpeace/i, /\brelax/i, /\bchill/i, /\bspa\b/i, /\bslow/i, /\btranquil/i],
  },
  {
    vibe: 'nightlife',
    patterns: [/\bnightlife/i, /\bparty/i, /\bclub/i, /\bbar\b/i, /\bbars\b/i, /\bdrinks/i, /\blive music/i],
  },
  {
    vibe: 'nature',
    patterns: [/\bnature/i, /\bforest/i, /\bwaterfall/i, /\blake\b/i, /\bwildlife/i, /\bgreen/i, /\bscenic/i],
  },
];

/**
 * Converts a short free-text preference note (e.g. "quiet but good food")
 * into matching VibeTag[] so it can enrich plain scoring deterministically.
 */
export function extractVibesFromNote(note?: string): VibeTag[] {
  if (!note || !note.trim()) return [];
  const text = note.trim();
  const detected: VibeTag[] = [];

  for (const entry of VIBE_KEYWORDS) {
    if (entry.patterns.some((rx) => rx.test(text))) {
      detected.push(entry.vibe);
    }
  }
  return detected;
}

/**
 * Merges explicitly picked vibes with note-extracted vibes without duplicates.
 */
export function mergeVibesWithNote(
  explicitVibes: VibeTag[],
  note?: string
): VibeTag[] {
  const fromNote = extractVibesFromNote(note);
  if (fromNote.length === 0) return explicitVibes;
  return Array.from(new Set([...explicitVibes, ...fromNote]));
}
