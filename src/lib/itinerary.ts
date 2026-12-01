import type {
  Activity,
  ActivityAttribution,
  Destination,
  ItineraryDay,
  ItineraryItem,
  Preferences,
  TripLength,
} from '../types';

export interface ItineraryBalance {
  countA: number;
  countB: number;
  countShared: number;
  total: number;
  percentA: number;
  percentB: number;
  percentShared: number;
  isBalanced: boolean;
}

export function calculateItineraryBalance(
  itinerary: ItineraryDay[]
): ItineraryBalance {
  let countA = 0;
  let countB = 0;
  let countShared = 0;

  for (const day of itinerary) {
    for (const item of day.items) {
      if (item.attribution === 'A') countA++;
      else if (item.attribution === 'B') countB++;
      else countShared++;
    }
  }

  const total = countA + countB + countShared;
  if (total === 0) {
    return {
      countA: 0,
      countB: 0,
      countShared: 0,
      total: 0,
      percentA: 0,
      percentB: 0,
      percentShared: 0,
      isBalanced: true,
    };
  }

  const percentA = Math.round((countA / total) * 100);
  const percentB = Math.round((countB / total) * 100);
  const percentShared = Math.round((countShared / total) * 100);
  const isBalanced = countA / total <= 0.6 && countB / total <= 0.6;

  return {
    countA,
    countB,
    countShared,
    total,
    percentA,
    percentB,
    percentShared,
    isBalanced,
  };
}

function classifyActivity(
  activity: Activity,
  prefsA: Preferences,
  prefsB: Preferences
): ActivityAttribution {
  const matchesA = prefsA.vibes.includes(activity.vibe);
  const matchesB = prefsB.vibes.includes(activity.vibe);

  if (matchesA && matchesB) return 'shared';
  if (matchesA) return 'A';
  if (matchesB) return 'B';
  return 'shared';
}

/**
 * Builds a day-by-day itinerary for the chosen trip length, alternating Person A,
 * Person B, and shared picks while strictly enforcing that neither person exceeds
 * 60% of total activities.
 */
export function buildItinerary(
  destination: Destination,
  prefsA: Preferences,
  prefsB: Preferences,
  tripLength: TripLength
): ItineraryDay[] {
  // Aim for 2 activities on travel days or 2 per day up to available activities
  const targetTotal = Math.min(
    destination.activities.length,
    Math.max(tripLength, tripLength === 3 ? 6 : tripLength === 5 ? 8 : 8)
  );

  const poolA: Activity[] = [];
  const poolB: Activity[] = [];
  const poolShared: Activity[] = [];

  for (const act of destination.activities) {
    const attr = classifyActivity(act, prefsA, prefsB);
    if (attr === 'A') poolA.push(act);
    else if (attr === 'B') poolB.push(act);
    else poolShared.push(act);
  }

  const maxPerPerson = Math.floor(targetTotal * 0.6);
  const selected: Array<{ activity: Activity; attribution: ActivityAttribution }> = [];
  let countA = 0;
  let countB = 0;

  let idxA = 0;
  let idxB = 0;
  let idxS = 0;

  // Round-robin: A -> B -> Shared, respecting the 60% cap per person
  let turn = 0;
  while (selected.length < targetTotal) {
    const remainingA = idxA < poolA.length && countA < maxPerPerson;
    const remainingB = idxB < poolB.length && countB < maxPerPerson;
    const remainingS = idxS < poolShared.length;

    if (!remainingA && !remainingB && !remainingS) {
      // If one pool still has unused activities only blocked by 60% cap, promote as shared compromise
      if (idxA < poolA.length) {
        selected.push({ activity: poolA[idxA++], attribution: 'shared' });
        continue;
      }
      if (idxB < poolB.length) {
        selected.push({ activity: poolB[idxB++], attribution: 'shared' });
        continue;
      }
      break;
    }

    const slot = turn % 3;
    turn++;

    if (slot === 0 && remainingA) {
      selected.push({ activity: poolA[idxA++], attribution: 'A' });
      countA++;
    } else if (slot === 1 && remainingB) {
      selected.push({ activity: poolB[idxB++], attribution: 'B' });
      countB++;
    } else if (slot === 2 && remainingS) {
      selected.push({ activity: poolShared[idxS++], attribution: 'shared' });
    } else if (remainingA && countA <= countB) {
      selected.push({ activity: poolA[idxA++], attribution: 'A' });
      countA++;
    } else if (remainingB) {
      selected.push({ activity: poolB[idxB++], attribution: 'B' });
      countB++;
    } else if (remainingS) {
      selected.push({ activity: poolShared[idxS++], attribution: 'shared' });
    }
  }

  // Final safety check: if total ended up smaller and A or B > 60%, convert excess to shared
  const actualMax = Math.floor(selected.length * 0.6);
  let seenA = 0;
  let seenB = 0;
  for (const entry of selected) {
    if (entry.attribution === 'A') {
      seenA++;
      if (seenA > actualMax) entry.attribution = 'shared';
    } else if (entry.attribution === 'B') {
      seenB++;
      if (seenB > actualMax) entry.attribution = 'shared';
    }
  }

  const days: ItineraryDay[] = Array.from({ length: tripLength }, (_, i) => ({
    day: i + 1,
    items: [],
  }));

  selected.forEach((entry, index) => {
    const dayIndex = index % tripLength;
    const item: ItineraryItem = {
      id: `${destination.id}-${entry.activity.id}-${index}`,
      activityId: entry.activity.id,
      name: entry.activity.name,
      vibe: entry.activity.vibe,
      cost: entry.activity.cost,
      attribution: entry.attribution,
    };
    days[dayIndex].items.push(item);
  });

  return days;
}
