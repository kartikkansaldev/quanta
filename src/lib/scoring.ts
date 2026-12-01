import { calculateCostEstimate, resolveTripLength } from './cost';
import { formatINR } from './currency';
import { mergeVibesWithNote } from './noteToVibes';
import type {
  Climate,
  Dealbreaker,
  Destination,
  DestinationRegion,
  Preferences,
  RegionPreference,
  ScoredDestination,
  ScoringMode,
  TripLength,
  VibeTag,
} from '../types';

export const LONG_FLIGHT_HOURS_THRESHOLD = 6;

const CLIMATE_SCALE: Record<Climate, number> = {
  cold: 0,
  mild: 1,
  warm: 2,
  hot: 3,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function allowsRegion(
  region: DestinationRegion,
  prefA: RegionPreference,
  prefB: RegionPreference
): boolean {
  const okA = prefA === 'both' || prefA === region;
  const okB = prefB === 'both' || prefB === region;
  return okA && okB;
}

export function breaksDealbreaker(
  destination: Destination,
  dealbreakers: Dealbreaker[]
): boolean {
  for (const db of dealbreakers) {
    if (
      db === 'no_long_flights' &&
      destination.flight_hours > LONG_FLIGHT_HOURS_THRESHOLD
    ) {
      return true;
    }
    if (db === 'no_extreme_heat' && destination.climate === 'hot') {
      return true;
    }
    if (db === 'no_extreme_cold' && destination.climate === 'cold') {
      return true;
    }
  }
  return false;
}

function scoreClimate(preferred: Climate[], actual: Climate): number {
  if (preferred.length === 0) return 50;
  if (preferred.includes(actual)) return 100;

  const minDistance = Math.min(
    ...preferred.map((c) => Math.abs(CLIMATE_SCALE[c] - CLIMATE_SCALE[actual]))
  );

  if (minDistance === 1) return 55;
  if (minDistance === 2) return 20;
  return 0;
}

function scoreBudget(budget: number, estimatedTotal: number): number {
  if (budget <= 0) return 0;
  const ratio = estimatedTotal / budget;

  if (ratio <= 0.85) return 100;
  if (ratio <= 1.0) {
    return Math.round(100 - ((ratio - 0.85) / 0.15) * 15);
  }
  if (ratio <= 1.5) {
    return Math.round(Math.max(0, 85 - ((ratio - 1.0) / 0.5) * 75));
  }
  return Math.round(Math.max(0, 10 - (ratio - 1.5) * 20));
}

function scoreVibes(
  preferredVibes: VibeTag[],
  destination: Destination
): { score: number; matched: VibeTag[] } {
  if (preferredVibes.length === 0) {
    return { score: 50, matched: [] };
  }

  const matched = preferredVibes.filter((v) => destination.vibes.includes(v));
  const activityVibeHits = preferredVibes.filter(
    (v) =>
      !matched.includes(v) &&
      destination.activities.some((act) => act.vibe === v)
  );

  const primaryRatio = matched.length / preferredVibes.length;
  const secondaryBonus = (activityVibeHits.length / preferredVibes.length) * 25;
  const score = clamp(Math.round(primaryRatio * 100 + secondaryBonus), 0, 100);

  return { score, matched };
}

function scoreSinglePerson(
  prefs: Preferences,
  destination: Destination,
  estimatedCost: number
): {
  score: number;
  climateScore: number;
  budgetScore: number;
  vibeScore: number;
  matchedVibes: VibeTag[];
} {
  const effectiveVibes = mergeVibesWithNote(prefs.vibes, prefs.note);
  const climateScore = scoreClimate(prefs.climates, destination.climate);
  const budgetScore = scoreBudget(prefs.budget, estimatedCost);
  const { score: vibeScore, matched: matchedVibes } = scoreVibes(
    effectiveVibes,
    destination
  );

  const wClimate = clamp(prefs.weights.climate, 1, 5);
  const wBudget = clamp(prefs.weights.budget, 1, 5);
  const wVibe = clamp(prefs.weights.vibe, 1, 5);
  const weightSum = wClimate + wBudget + wVibe;

  const score = Math.round(
    (climateScore * wClimate + budgetScore * wBudget + vibeScore * wVibe) /
      weightSum
  );

  return {
    score: clamp(score, 0, 100),
    climateScore,
    budgetScore,
    vibeScore,
    matchedVibes,
  };
}

function buildPersonHighlight(
  matchedVibes: VibeTag[],
  climateScore: number,
  budgetScore: number,
  destination: Destination
): string {
  if (matchedVibes.length > 0) {
    return matchedVibes.slice(0, 2).join(' & ');
  }
  if (budgetScore >= 85) {
    return 'great budget fit';
  }
  if (climateScore >= 85) {
    return `${destination.climate} climate`;
  }
  if (destination.vibes.length > 0) {
    return `${destination.vibes[0]} nearby`;
  }
  return 'balanced compromise';
}

function buildExplanation(
  prefsA: Preferences,
  prefsB: Preferences,
  scoreA: number,
  scoreB: number,
  matchedA: VibeTag[],
  matchedB: VibeTag[],
  climateA: number,
  climateB: number,
  budgetA: number,
  budgetB: number,
  destination: Destination
): string {
  const nameA = prefsA.name.trim() || 'Person A';
  const nameB = prefsB.name.trim() || 'Person B';
  const reasonA = buildPersonHighlight(matchedA, climateA, budgetA, destination);
  const reasonB = buildPersonHighlight(matchedB, climateB, budgetB, destination);

  return `${nameA} gets ${scoreA}% here (${reasonA}), ${nameB} gets ${scoreB}% (${reasonB}).`;
}

export function scoreDestinations(
  prefsA: Preferences,
  prefsB: Preferences,
  destinations: Destination[],
  mode: ScoringMode = 'average',
  tripLengthOverride?: TripLength
): ScoredDestination[] {
  const tripLength = tripLengthOverride ?? resolveTripLength(prefsA, prefsB);
  const combinedDealbreakers: Dealbreaker[] = Array.from(
    new Set([...prefsA.dealbreakers, ...prefsB.dealbreakers])
  );

  const eligible = destinations.filter(
    (dest) =>
      allowsRegion(dest.region, prefsA.regionPreference, prefsB.regionPreference) &&
      !breaksDealbreaker(dest, combinedDealbreakers)
  );

  const scored = eligible.map((destination): ScoredDestination => {
    const costEstimate = calculateCostEstimate(
      destination,
      prefsA,
      prefsB,
      tripLength
    );

    const resA = scoreSinglePerson(
      prefsA,
      destination,
      costEstimate.totalPerPersonA
    );
    const resB = scoreSinglePerson(
      prefsB,
      destination,
      costEstimate.totalPerPersonB
    );

    const avg = (resA.score + resB.score) / 2;
    const minScore = Math.min(resA.score, resB.score);
    const fairness = clamp(100 - Math.abs(resA.score - resB.score), 0, 100);

    const finalScore =
      mode === 'no_one_unhappy'
        ? minScore
        : Math.round(0.5 * avg + 0.5 * minScore);

    const explanation = buildExplanation(
      prefsA,
      prefsB,
      resA.score,
      resB.score,
      resA.matchedVibes,
      resB.matchedVibes,
      resA.climateScore,
      resB.climateScore,
      resA.budgetScore,
      resB.budgetScore,
      destination
    );

    return {
      destination,
      scoreA: resA.score,
      scoreB: resB.score,
      finalScore,
      fairness,
      explanation,
      matchedVibesA: resA.matchedVibes,
      matchedVibesB: resB.matchedVibes,
      costEstimate,
    };
  });

  scored.sort((a, b) => {
    if (b.finalScore !== a.finalScore) {
      return b.finalScore - a.finalScore;
    }
    const avgA = (a.scoreA + a.scoreB) / 2;
    const avgB = (b.scoreA + b.scoreB) / 2;
    if (avgB !== avgA) {
      return avgB - avgA;
    }
    if (b.fairness !== a.fairness) {
      return b.fairness - a.fairness;
    }
    return a.destination.id.localeCompare(b.destination.id);
  });

  return scored;
}

export function getRelaxationSuggestions(
  prefsA: Preferences,
  prefsB: Preferences,
  destinations: Destination[]
): string[] {
  const suggestions: string[] = [];
  const nameA = prefsA.name.trim() || 'Person A';
  const nameB = prefsB.name.trim() || 'Person B';
  const combinedDealbreakers = Array.from(
    new Set([...prefsA.dealbreakers, ...prefsB.dealbreakers])
  );

  if (destinations.length === 0) {
    return ['No destinations are available in the catalog right now.'];
  }

  // Check region conflict first (e.g., India only vs International only)
  if (
    (prefsA.regionPreference === 'india' &&
      prefsB.regionPreference === 'international') ||
    (prefsA.regionPreference === 'international' &&
      prefsB.regionPreference === 'india')
  ) {
    const labelA =
      prefsA.regionPreference === 'india' ? 'India only' : 'International only';
    const labelB =
      prefsB.regionPreference === 'india' ? 'India only' : 'International only';
    suggestions.push(
      `${nameA} picked "${labelA}" while ${nameB} picked "${labelB}" — switch at least one "Where to?" preference to "Both".`
    );
  } else {
    // Check if relaxing regionPreference to 'both' unlocks destinations
    const regionMatches = destinations.filter((d) =>
      allowsRegion(d.region, prefsA.regionPreference, prefsB.regionPreference)
    );
    if (regionMatches.length === 0) {
      suggestions.push(
        `Relax the "Where to?" filter to "Both" to include more destinations.`
      );
    } else {
      const relaxedRegionCount = destinations.filter(
        (d) => !breaksDealbreaker(d, combinedDealbreakers)
      ).length;
      if (relaxedRegionCount > 0) {
        suggestions.push(
          `Switch "Where to?" to "Both" to unlock ${relaxedRegionCount} destinations matching your dealbreakers.`
        );
      }
    }
  }

  for (const db of combinedDealbreakers) {
    const remaining = combinedDealbreakers.filter((item) => item !== db);
    const withoutThis = destinations.filter(
      (d) =>
        allowsRegion(d.region, prefsA.regionPreference, prefsB.regionPreference) &&
        !breaksDealbreaker(d, remaining)
    );
    if (withoutThis.length > 0) {
      if (db === 'no_long_flights') {
        suggestions.push(
          `Remove the "No long flights" dealbreaker to unlock ${withoutThis.length} destinations.`
        );
      } else if (db === 'no_extreme_heat') {
        suggestions.push(
          `Allow warm/hot destinations by relaxing "No extreme heat".`
        );
      } else if (db === 'no_extreme_cold') {
        suggestions.push(
          `Allow mountain/cold spots by relaxing "No extreme cold".`
        );
      }
    }
  }

  const minBudget = Math.min(prefsA.budget, prefsB.budget);
  const lowestCost = Math.min(
    ...destinations.map((d) => {
      const est = calculateCostEstimate(
        d,
        prefsA,
        prefsB,
        resolveTripLength(prefsA, prefsB)
      );
      return Math.min(est.totalPerPersonA, est.totalPerPersonB);
    })
  );
  if (minBudget < lowestCost) {
    suggestions.push(
      `Increase the lower budget above ${formatINR(lowestCost)} or shorten the trip length.`
    );
  }

  if (suggestions.length === 0) {
    suggestions.push(
      'Try selecting an additional climate option or changing "Where to?" to Both.'
    );
  }

  return suggestions;
}
