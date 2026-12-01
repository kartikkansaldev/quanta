import type { MatchMode, Preferences } from '../types';

function jaccardOverlap(a: string[], b: string[]): number {
  const setA = new Set(a);
  const setB = new Set(b);

  if (setA.size === 0 && setB.size === 0) return 100;
  if (setA.size === 0 || setB.size === 0) return 50;

  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  if (union === 0) return 0;
  return (intersection / union) * 100;
}

export function areRegionsCompatible(
  prefsA: Preferences,
  prefsB: Preferences
): boolean {
  return (
    prefsA.regionPreference === 'both' ||
    prefsB.regionPreference === 'both' ||
    prefsA.regionPreference === prefsB.regionPreference
  );
}

/**
 * Computes similarity 0-100 from climate overlap, vibe overlap, and budget closeness.
 * In "opposite" mode, inverts the similarity score (100 - similarity).
 */
export function computeMatchSimilarity(
  prefsA: Preferences,
  prefsB: Preferences,
  mode: MatchMode = 'similar'
): number {
  const climateOverlap = jaccardOverlap(prefsA.climates, prefsB.climates);
  const vibeOverlap = jaccardOverlap(prefsA.vibes, prefsB.vibes);

  const budgetA = Math.max(0, prefsA.budget);
  const budgetB = Math.max(0, prefsB.budget);

  let budgetCloseness = 0;
  if (budgetA === 0 && budgetB === 0) {
    budgetCloseness = 100;
  } else if (budgetA > 0 && budgetB > 0) {
    budgetCloseness =
      (Math.min(budgetA, budgetB) / Math.max(budgetA, budgetB)) * 100;
  }

  const similarity = Math.max(
    0,
    Math.min(
      100,
      Math.round((climateOverlap + vibeOverlap + budgetCloseness) / 3)
    )
  );

  return mode === 'opposite' ? 100 - similarity : similarity;
}

/**
 * Match score threshold drops every 15 seconds while searching so users
 * start with high-fit pairings and gracefully broaden before the 60s mark.
 */
export function getMatchThreshold(elapsedSeconds: number): number {
  if (elapsedSeconds < 15) return 70;
  if (elapsedSeconds < 30) return 50;
  if (elapsedSeconds < 45) return 30;
  return 0;
}
