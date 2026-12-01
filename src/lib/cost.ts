import type {
  CostBreakdown,
  Destination,
  ItineraryDay,
  OriginCity,
  Preferences,
  TripLength,
  WeeklyCostSummary,
} from '../types';

export const ORIGIN_CITIES: OriginCity[] = [
  'Delhi',
  'Mumbai',
  'Bengaluru',
  'Chennai',
  'Kolkata',
  'Hyderabad',
  'Pune',
  'Chandigarh',
];

const ORIGIN_COORDS: Record<OriginCity, [number, number]> = {
  Delhi: [28.6139, 77.209],
  Mumbai: [19.076, 72.8777],
  Bengaluru: [12.9716, 77.5946],
  Chennai: [13.0827, 80.2707],
  Kolkata: [22.5726, 88.3639],
  Hyderabad: [17.385, 78.4867],
  Pune: [18.5204, 73.8567],
  Chandigarh: [30.7333, 76.7794],
};

const HUB_SURCHARGE: Record<OriginCity, number> = {
  Delhi: 0.96,
  Mumbai: 0.96,
  Bengaluru: 0.98,
  Chennai: 1.02,
  Kolkata: 1.04,
  Hyderabad: 1.02,
  Pune: 1.1,
  Chandigarh: 1.12,
};

function clampDays(value: number): number {
  return Math.max(1, Math.min(30, Math.round(value)));
}

function approxKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Simple distance-based multiplier by Indian origin city so flight costs vary
 * realistically between closer hubs and farther / connecting airports.
 */
export function getOriginFlightMultiplier(
  originCity: OriginCity,
  destination: Destination
): number {
  const [oLat, oLng] = ORIGIN_COORDS[originCity];
  const distKm = approxKm(oLat, oLng, destination.lat, destination.lng);

  if (destination.region === 'india') {
    if (distKm <= 450) return 0.68;
    if (distKm <= 900) return 0.85;
    if (distKm <= 1500) return 1.0;
    if (distKm <= 2100) return 1.16;
    return 1.3;
  }

  // International: combine major hub factor with relative distance
  const hub = HUB_SURCHARGE[originCity];
  const distanceFactor = distKm <= 2200 ? 0.92 : distKm <= 4500 ? 1.0 : 1.08;
  return Number((hub * distanceFactor).toFixed(2));
}

export function resolveTravellerNights(prefs: Preferences): number {
  const days = clampDays(prefs.tripLength);
  if (typeof prefs.customNights === 'number' && Number.isFinite(prefs.customNights)) {
    return Math.max(0, Math.min(days, Math.round(prefs.customNights)));
  }
  if (prefs.nightsMode === 'same_day') return 0;
  if (prefs.nightsMode === 'ends_with_night') return days;
  return Math.max(0, days - 1);
}

export type DurationBlendStrategy = 'shared' | 'average' | 'overlap' | 'average_fallback';

export interface DurationBlendResult {
  daysA: number;
  daysB: number;
  nightsA: number;
  nightsB: number;
  days: number;
  nights: number;
  windowA: [number, number];
  windowB: [number, number];
  overlapWindow: [number, number] | null;
  strategy: DurationBlendStrategy;
  gap: number;
  isLongTrip: boolean;
}

export function resolveDurationBlend(
  prefsA: Preferences,
  prefsB: Preferences
): DurationBlendResult {
  const daysA = clampDays(prefsA.tripLength);
  const daysB = clampDays(prefsB.tripLength);
  const nightsA = resolveTravellerNights(prefsA);
  const nightsB = resolveTravellerNights(prefsB);

  const flexA = Boolean(prefsA.flexibleLength);
  const flexB = Boolean(prefsB.flexibleLength);
  const windowA: [number, number] = flexA
    ? [Math.max(1, daysA - 2), Math.min(30, daysA + 2)]
    : [daysA, daysA];
  const windowB: [number, number] = flexB
    ? [Math.max(1, daysB - 2), Math.min(30, daysB + 2)]
    : [daysB, daysB];

  const overlapStart = Math.max(windowA[0], windowB[0]);
  const overlapEnd = Math.min(windowA[1], windowB[1]);
  const hasOverlap = overlapStart <= overlapEnd;
  const overlapWindow: [number, number] | null = hasOverlap
    ? [overlapStart, overlapEnd]
    : null;

  let days: number;
  let strategy: DurationBlendStrategy;

  if (daysA === daysB) {
    days = daysA;
    strategy = 'shared';
  } else if (flexA || flexB) {
    if (overlapWindow) {
      days = clampDays(Math.round((overlapWindow[0] + overlapWindow[1]) / 2));
      strategy = 'overlap';
    } else {
      days = clampDays(Math.round((daysA + daysB) / 2));
      strategy = 'average_fallback';
    }
  } else {
    days = clampDays(Math.round((daysA + daysB) / 2));
    strategy = 'average';
  }

  // Derive blended nights using the shared/blended rule
  let nights: number;
  const hasCustomA =
    typeof prefsA.customNights === 'number' && Number.isFinite(prefsA.customNights);
  const hasCustomB =
    typeof prefsB.customNights === 'number' && Number.isFinite(prefsB.customNights);

  if (hasCustomA || hasCustomB) {
    nights = Math.max(
      0,
      Math.min(days, Math.round((nightsA + nightsB) / 2))
    );
  } else if (
    prefsA.nightsMode === 'same_day' &&
    prefsB.nightsMode === 'same_day'
  ) {
    nights = 0;
  } else if (
    prefsA.nightsMode === 'ends_with_night' &&
    prefsB.nightsMode === 'ends_with_night'
  ) {
    nights = days;
  } else if (
    prefsA.nightsMode === 'ends_with_night' ||
    prefsB.nightsMode === 'ends_with_night'
  ) {
    nights = Math.max(0, Math.min(days, Math.round((days + Math.max(0, days - 1)) / 2)));
  } else {
    nights = Math.max(0, days - 1);
  }

  return {
    daysA,
    daysB,
    nightsA,
    nightsB,
    days,
    nights,
    windowA,
    windowB,
    overlapWindow,
    strategy,
    gap: Math.abs(daysA - daysB),
    isLongTrip: daysA > 14 || daysB > 14 || days > 14,
  };
}

export function resolveTripLength(
  prefsA: Preferences,
  prefsB: Preferences
): TripLength {
  return resolveDurationBlend(prefsA, prefsB).days;
}

export function resolveTripNights(
  prefsA: Preferences,
  prefsB: Preferences
): number {
  return resolveDurationBlend(prefsA, prefsB).nights;
}

/**
 * Estimates per-person and group trip costs in INR broken down by
 * flights (per origin city), stay (per night), food/transport (per day),
 * and planned activities (plus weekly breakdown for trips > 7 days).
 */
export function calculateCostEstimate(
  destination: Destination,
  prefsA: Preferences,
  prefsB: Preferences,
  tripLength: TripLength,
  itinerary?: ItineraryDay[],
  tripNightsOverride?: number
): CostBreakdown {
  const tripDays = clampDays(tripLength);
  const blendedDays = resolveTripLength(prefsA, prefsB);
  const tripNights =
    typeof tripNightsOverride === 'number'
      ? Math.max(0, Math.min(tripDays, Math.round(tripNightsOverride)))
      : tripDays === blendedDays
        ? resolveTripNights(prefsA, prefsB)
        : Math.max(0, tripDays - 1);

  const flightsA = Math.round(
    destination.flight_cost_estimate *
      getOriginFlightMultiplier(prefsA.originCity, destination)
  );
  const flightsB = Math.round(
    destination.flight_cost_estimate *
      getOriginFlightMultiplier(prefsB.originCity, destination)
  );
  const flights = Math.round((flightsA + flightsB) / 2);

  const nightlyStayRate = Math.round(destination.avg_daily_cost * 0.65);
  const dailyFoodRate = Math.round(destination.avg_daily_cost * 0.35);

  const stay = nightlyStayRate * tripNights;
  const food = dailyFoodRate * tripDays;

  let activities = 0;
  if (itinerary && itinerary.length > 0) {
    activities = Math.round(
      itinerary.reduce(
        (sum, day) =>
          sum + day.items.reduce((daySum, item) => daySum + item.cost, 0),
        0
      )
    );
  } else {
    const avgActivityCost =
      destination.activities.length > 0
        ? destination.activities.reduce((sum, a) => sum + a.cost, 0) /
          destination.activities.length
        : 1500;
    const estActivityCount =
      tripDays <= 7
        ? Math.min(tripDays * 2, destination.activities.length)
        : Math.min(Math.round(tripDays * 1.25), 32);
    activities = Math.round(avgActivityCost * estActivityCount);
  }

  const totalPerPersonA = flightsA + stay + food + activities;
  const totalPerPersonB = flightsB + stay + food + activities;
  const totalPerPerson = Math.round((totalPerPersonA + totalPerPersonB) / 2);
  const totalGroup = totalPerPersonA + totalPerPersonB;

  const fitsBudgetA = prefsA.budget >= totalPerPersonA;
  const fitsBudgetB = prefsB.budget >= totalPerPersonB;

  const percentOfBudgetA =
    prefsA.budget > 0 ? Math.round((totalPerPersonA / prefsA.budget) * 100) : 999;
  const percentOfBudgetB =
    prefsB.budget > 0 ? Math.round((totalPerPersonB / prefsB.budget) * 100) : 999;

  const perDayAvg = Math.round(totalPerPerson / Math.max(1, tripDays));

  // Build weekly breakdown (useful especially when tripDays > 7)
  const totalWeeks = Math.ceil(tripDays / 7);
  const weeklyBreakdown: WeeklyCostSummary[] = [];
  let remainingNights = tripNights;

  for (let w = 0; w < totalWeeks; w++) {
    const startDay = w * 7 + 1;
    const endDay = Math.min(tripDays, (w + 1) * 7);
    const daysCount = endDay - startDay + 1;
    const nightsCount =
      w === totalWeeks - 1
        ? remainingNights
        : Math.min(remainingNights, daysCount);
    remainingNights = Math.max(0, remainingNights - nightsCount);

    const weekStay = nightlyStayRate * nightsCount;
    const weekFood = dailyFoodRate * daysCount;
    let weekActivities = 0;
    if (itinerary && itinerary.length > 0) {
      weekActivities = Math.round(
        itinerary
          .filter((d) => d.day >= startDay && d.day <= endDay)
          .reduce(
            (sum, d) =>
              sum + d.items.reduce((itemSum, item) => itemSum + item.cost, 0),
            0
          )
      );
    } else {
      weekActivities = Math.round((activities * daysCount) / tripDays);
    }

    weeklyBreakdown.push({
      week: w + 1,
      startDay,
      endDay,
      daysCount,
      nightsCount,
      stay: weekStay,
      food: weekFood,
      activities: weekActivities,
      totalPerPerson: weekStay + weekFood + weekActivities,
    });
  }

  return {
    flights,
    flightsA,
    flightsB,
    stay,
    food,
    activities,
    totalPerPerson,
    totalPerPersonA,
    totalPerPersonB,
    totalGroup,
    fitsBudgetA,
    fitsBudgetB,
    percentOfBudgetA,
    percentOfBudgetB,
    tripDays,
    tripNights,
    perDayAvg,
    weeklyBreakdown,
  };
}
