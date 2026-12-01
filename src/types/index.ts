export type Climate = 'cold' | 'mild' | 'warm' | 'hot';

export type DestinationRegion = 'india' | 'international';

export type RegionPreference = 'india' | 'international' | 'both';

export type OriginCity =
  | 'Delhi'
  | 'Mumbai'
  | 'Bengaluru'
  | 'Chennai'
  | 'Kolkata'
  | 'Hyderabad'
  | 'Pune'
  | 'Chandigarh';

export type VibeTag =
  | 'mountains'
  | 'beaches'
  | 'city'
  | 'culture'
  | 'food'
  | 'adventure'
  | 'relaxation'
  | 'nightlife'
  | 'nature';

export type Dealbreaker =
  | 'no_long_flights'
  | 'no_extreme_heat'
  | 'no_extreme_cold';

export type TripLength = number;

export type NightsMode = 'overnight' | 'ends_with_night' | 'same_day';

export type ScoringMode = 'average' | 'no_one_unhappy';

export type PersonRole = 'A' | 'B';

export type ActivityAttribution = 'A' | 'B' | 'shared';

export interface PreferenceWeights {
  climate: number; // 1-5
  budget: number; // 1-5
  vibe: number; // 1-5
}

export interface Preferences {
  name: string;
  regionPreference: RegionPreference;
  originCity: OriginCity;
  climates: Climate[];
  budget: number; // Total trip budget in INR per person
  vibes: VibeTag[]; // Max 3
  weights: PreferenceWeights;
  dealbreakers: Dealbreaker[];
  tripLength: TripLength;
  nightsMode?: NightsMode;
  customNights?: number | null;
  flexibleLength?: boolean;
}

export interface Activity {
  id: string;
  name: string;
  vibe: VibeTag;
  cost: number; // Estimated INR per person
}

export interface Destination {
  id: string;
  name: string;
  country: string;
  region: DestinationRegion;
  climate: Climate;
  avg_daily_cost: number; // Stay + food per person per day in INR
  flight_cost_estimate: number; // Baseline round-trip per person in INR
  flight_hours: number; // Approximate flight duration from India in hours
  vibes: VibeTag[];
  lat: number;
  lng: number;
  best_months: string[];
  visa_note?: string; // Informational visa/passport note for international destinations
  activities: Activity[];
}

export interface WeeklyCostSummary {
  week: number;
  startDay: number;
  endDay: number;
  daysCount: number;
  nightsCount: number;
  stay: number;
  food: number;
  activities: number;
  totalPerPerson: number;
}

export interface CostBreakdown {
  flights: number; // Average round-trip per person in INR
  flightsA: number;
  flightsB: number;
  stay: number;
  food: number;
  activities: number;
  totalPerPerson: number; // Average per person
  totalPerPersonA: number;
  totalPerPersonB: number;
  totalGroup: number;
  fitsBudgetA: boolean;
  fitsBudgetB: boolean;
  percentOfBudgetA: number;
  percentOfBudgetB: number;
  tripDays: number;
  tripNights: number;
  perDayAvg: number;
  weeklyBreakdown: WeeklyCostSummary[];
}

export interface ScoredDestination {
  destination: Destination;
  scoreA: number;
  scoreB: number;
  finalScore: number;
  fairness: number;
  explanation: string;
  matchedVibesA: VibeTag[];
  matchedVibesB: VibeTag[];
  costEstimate: CostBreakdown;
}

export interface ItineraryItem {
  id: string;
  activityId: string;
  name: string;
  vibe: VibeTag;
  cost: number; // INR
  attribution: ActivityAttribution;
}

export interface ItineraryDay {
  day: number;
  items: ItineraryItem[];
  isRestDay?: boolean;
}

export interface RoomState {
  code: string;
  prefsA: Preferences | null;
  prefsB: Preferences | null;
  chosenDestinationId: string | null;
  scoringMode: ScoringMode;
  itinerary: ItineraryDay[];
}

export type WizardStep = 'preferences' | 'results' | 'itinerary' | 'map_cost';

export interface SavedTrip {
  id: string;
  savedAt: string;
  destinationId: string;
  destinationName: string;
  country: string;
  nameA: string;
  nameB: string;
  scoreA: number;
  scoreB: number;
  finalScore: number;
  fairness: number;
  tripLength: TripLength;
  totalPerPerson: number;
  totalGroup: number;
  prefsA: Preferences;
  prefsB: Preferences;
  itinerary: ItineraryDay[];
}
