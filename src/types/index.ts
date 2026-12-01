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

export type TripLength = 3 | 5 | 7;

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
  note?: string; // Optional free-text preference note (private rooms)
  weights: PreferenceWeights;
  dealbreakers: Dealbreaker[];
  tripLength: TripLength;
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
}

export interface AiDestinationExplanation {
  summary: string;
  compromiseTip: string | null;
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
}

export interface ParticipantInfo {
  role: PersonRole;
  userId: string;
  displayName: string;
  joinedAt: string;
}

export interface SectionProgress {
  regionAndOrigin: boolean;
  climate: boolean;
  budget: boolean;
  vibes: boolean;
  weightsAndLength: boolean;
}

export type RoomSyncStatus = 'connected' | 'reconnecting' | 'disconnected';

export type MatchMode = 'similar' | 'opposite';

export type ReactionType = 'like' | 'love_it' | 'not_for_me';

export interface ReactionEntry {
  targetId: string;
  role: PersonRole;
  userId: string;
  reaction: ReactionType;
}

export interface QuickMatchResult {
  matched: boolean;
  roomId: string | null;
  roomCode: string | null;
  role: PersonRole | null;
  matchScore: number;
  partnerName: string | null;
}

export interface RoomState {
  id?: string;
  code: string;
  participants: ParticipantInfo[];
  prefsA: Preferences | null;
  prefsB: Preferences | null;
  readyA: boolean;
  readyB: boolean;
  sectionsA: SectionProgress;
  sectionsB: SectionProgress;
  chosenDestinationId: string | null;
  scoringMode: ScoringMode;
  itinerary: ItineraryDay[];
  reactions?: ReactionEntry[];
}

export type WizardStep = 'preferences' | 'results' | 'itinerary';
