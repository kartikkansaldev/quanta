import type {
  CostBreakdown,
  Destination,
  ItineraryDay,
  OriginCity,
  Preferences,
  TripLength,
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

export function resolveTripLength(
  prefsA: Preferences,
  prefsB: Preferences
): TripLength {
  const avg = (prefsA.tripLength + prefsB.tripLength) / 2;
  if (avg <= 3.5) return 3;
  if (avg >= 6.5) return 7;
  return 5;
}

/**
 * Estimates per-person and group trip costs in INR broken down by
 * flights (per origin city), stay, food, and planned activities.
 */
export function calculateCostEstimate(
  destination: Destination,
  prefsA: Preferences,
  prefsB: Preferences,
  tripLength: TripLength,
  itinerary?: ItineraryDay[]
): CostBreakdown {
  const flightsA = Math.round(
    destination.flight_cost_estimate *
      getOriginFlightMultiplier(prefsA.originCity, destination)
  );
  const flightsB = Math.round(
    destination.flight_cost_estimate *
      getOriginFlightMultiplier(prefsB.originCity, destination)
  );
  const flights = Math.round((flightsA + flightsB) / 2);

  const totalDailyStayAndFood = destination.avg_daily_cost * tripLength;
  const stay = Math.round(totalDailyStayAndFood * 0.65);
  const food = Math.round(totalDailyStayAndFood * 0.35);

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
    activities = Math.round(
      avgActivityCost * Math.min(tripLength * 2, destination.activities.length)
    );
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
  };
}
