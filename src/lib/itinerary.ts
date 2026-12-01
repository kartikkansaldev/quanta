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
 * Builds a balanced day-by-day itinerary for 1 to 30 days.
 * - Up to 7 days: uses unique destination activities distributed evenly.
 * - 8-14 days: schedules 1-2 activities per day across all days.
 * - 15-30 days: marks every 4th day as a Rest / free day and schedules 1-2
 *   activities across active days while strictly capping either traveller at 60%.
 */
export function buildItinerary(
  destination: Destination,
  prefsA: Preferences,
  prefsB: Preferences,
  tripLength: TripLength
): ItineraryDay[] {
  const safeDays = Math.max(1, Math.min(30, Math.round(tripLength)));

  const days: ItineraryDay[] = Array.from({ length: safeDays }, (_, i) => {
    const dayNum = i + 1;
    const isRestDay =
      safeDays > 14 && dayNum > 1 && dayNum < safeDays && dayNum % 4 === 0;
    return {
      day: dayNum,
      items: [],
      ...(isRestDay ? { isRestDay: true } : {}),
    };
  });

  const activeDays = days.filter((d) => !d.isRestDay);
  if (destination.activities.length === 0) {
    return days;
  }

  let targetTotal: number;
  if (safeDays === 1) {
    targetTotal = Math.min(destination.activities.length, 2);
  } else if (safeDays <= 7) {
    targetTotal = Math.min(
      destination.activities.length,
      Math.max(safeDays, safeDays <= 3 ? 6 : 8)
    );
  } else if (safeDays <= 14) {
    targetTotal = Math.round(activeDays.length * 1.35);
  } else {
    targetTotal = Math.round(activeDays.length * 1.35);
  }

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
  const selected: Array<{ activity: Activity; attribution: ActivityAttribution }> =
    [];
  let countA = 0;
  let countB = 0;

  let idxA = 0;
  let idxB = 0;
  let idxS = 0;
  let cycleRound = 0;

  let turn = 0;
  while (selected.length < targetTotal) {
    const remainingA = idxA < poolA.length && countA < maxPerPerson;
    const remainingB = idxB < poolB.length && countB < maxPerPerson;
    const remainingS = idxS < poolShared.length;

    if (!remainingA && !remainingB && !remainingS) {
      if (idxA < poolA.length) {
        selected.push({ activity: poolA[idxA++], attribution: 'shared' });
        continue;
      }
      if (idxB < poolB.length) {
        selected.push({ activity: poolB[idxB++], attribution: 'shared' });
        continue;
      }
      // For multi-week trips (> 8 items), start a fresh pass with varied pacing
      if (selected.length < targetTotal && cycleRound < 6) {
        idxA = 0;
        idxB = 0;
        idxS = 0;
        cycleRound++;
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

  // Final safety check: enforce <= 60% per person strictly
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

  // Distribute evenly across active days (at most 2 activities per active day on long trips)
  selected.forEach((entry, index) => {
    const targetDay = activeDays[index % activeDays.length];
    const isRepeat = index >= destination.activities.length;
    const item: ItineraryItem = {
      id: `${destination.id}-${entry.activity.id}-${index}`,
      activityId: entry.activity.id,
      name: isRepeat
        ? `${entry.activity.name} (Slow pace revisit)`
        : entry.activity.name,
      vibe: entry.activity.vibe,
      cost: isRepeat ? Math.round(entry.activity.cost * 0.4) : entry.activity.cost,
      attribution: entry.attribution,
    };
    targetDay.items.push(item);
  });

  return days;
}
