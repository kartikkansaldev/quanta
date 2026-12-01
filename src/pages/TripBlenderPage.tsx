import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  Dice5,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  createRoom,
  getDestinations,
  saveChosenDestination,
  saveItinerary,
  savePreferences,
  subscribeToRoom,
} from '../data/api';
import { calculateCostEstimate, resolveDurationBlend } from '../lib/cost';
import { buildItinerary } from '../lib/itinerary';
import { getRelaxationSuggestions, scoreDestinations } from '../lib/scoring';
import { BlendPreview } from '../components/BlendPreview';
import { CostBreakdown } from '../components/CostBreakdown';
import { DestinationCard } from '../components/DestinationCard';
import { FooterSection } from '../components/FooterSection';
import { HeroShowcase } from '../components/HeroShowcase';
import { HowItWorksSection } from '../components/HowItWorksSection';
import { ItineraryBoard } from '../components/ItineraryBoard';
import { ItineraryExtras } from '../components/ItineraryExtras';
import { ItineraryHeroBanner } from '../components/ItineraryHeroBanner';
import { PreferencePanel } from '../components/PreferencePanel';
import { ResultsMap } from '../components/ResultsMap';
import { SavedTripsSection } from '../components/SavedTripsSection';
import { Stepper } from '../components/Stepper';
import type {
  Destination,
  ItineraryDay,
  Preferences,
  SavedTrip,
  ScoringMode,
  WizardStep,
} from '../types';

const DEFAULT_PREFS_A: Preferences = {
  name: 'Aman',
  regionPreference: 'both',
  originCity: 'Delhi',
  climates: ['cold', 'mild'],
  budget: 65000,
  vibes: ['mountains', 'adventure', 'nature'],
  weights: { climate: 3, budget: 3, vibe: 5 },
  dealbreakers: [],
  tripLength: 5,
};

const DEFAULT_PREFS_B: Preferences = {
  name: 'Priya',
  regionPreference: 'both',
  originCity: 'Mumbai',
  climates: ['warm', 'hot'],
  budget: 65000,
  vibes: ['beaches', 'relaxation', 'food'],
  weights: { climate: 3, budget: 4, vibe: 5 },
  dealbreakers: [],
  tripLength: 5,
};

const SAVED_TRIPS_KEY = 'dtb_saved_trips_v1';

type MapCostTab = 'split' | 'map' | 'cost';

export function TripBlenderPage() {
  const [step, setStep] = useState<WizardStep>('preferences');
  const [mapCostTab, setMapCostTab] = useState<MapCostTab>('split');
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [prefsA, setPrefsA] = useState<Preferences>(DEFAULT_PREFS_A);
  const [prefsB, setPrefsB] = useState<Preferences>(DEFAULT_PREFS_B);
  const [scoringMode, setScoringMode] = useState<ScoringMode>('average');
  const [chosenDestinationId, setChosenDestinationId] = useState<string | null>(
    null
  );
  const [itinerary, setItinerary] = useState<ItineraryDay[]>([]);
  const [surpriseMessage, setSurpriseMessage] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const blenderRef = useRef<HTMLElement | null>(null);
  const mapCostRef = useRef<HTMLElement | null>(null);

  const initSession = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [destList, room] = await Promise.all([
        getDestinations(),
        createRoom(),
      ]);
      setDestinations(destList);
      setRoomCode(room.code);
      await Promise.all([
        savePreferences(room.code, 'A', DEFAULT_PREFS_A),
        savePreferences(room.code, 'B', DEFAULT_PREFS_B),
      ]);

      // Load saved trips from localStorage or seed two representative samples
      try {
        const raw = window.localStorage.getItem(SAVED_TRIPS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as SavedTrip[];
          if (Array.isArray(parsed)) {
            setSavedTrips(parsed);
          }
        } else {
          const seededIds = ['rishikesh', 'bali'];
          const seededScored = scoreDestinations(
            DEFAULT_PREFS_A,
            DEFAULT_PREFS_B,
            destList,
            'average',
            5
          );
          const defaults: SavedTrip[] = seededIds
            .map((id) => seededScored.find((s) => s.destination.id === id))
            .filter((s): s is NonNullable<typeof s> => Boolean(s))
            .map((s) => ({
              id: `seed-${s.destination.id}`,
              savedAt: 'Sample blend',
              destinationId: s.destination.id,
              destinationName: s.destination.name,
              country: s.destination.country,
              nameA: DEFAULT_PREFS_A.name,
              nameB: DEFAULT_PREFS_B.name,
              scoreA: s.scoreA,
              scoreB: s.scoreB,
              finalScore: s.finalScore,
              fairness: s.fairness,
              tripLength: 5,
              totalPerPerson: s.costEstimate.totalPerPerson,
              totalGroup: s.costEstimate.totalGroup,
              prefsA: DEFAULT_PREFS_A,
              prefsB: DEFAULT_PREFS_B,
              itinerary: buildItinerary(
                s.destination,
                DEFAULT_PREFS_A,
                DEFAULT_PREFS_B,
                5
              ),
            }));
          setSavedTrips(defaults);
          window.localStorage.setItem(
            SAVED_TRIPS_KEY,
            JSON.stringify(defaults)
          );
        }
      } catch {
        // Ignore storage restrictions
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load destinations.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void initSession();
  }, []);

  useEffect(() => {
    if (!roomCode) return;
    return subscribeToRoom(roomCode, (room) => {
      if (room.prefsA) setPrefsA(room.prefsA);
      if (room.prefsB) setPrefsB(room.prefsB);
      setChosenDestinationId(room.chosenDestinationId);
      if (room.itinerary.length > 0) {
        setItinerary(room.itinerary);
      }
    });
  }, [roomCode]);

  const durationBlend = useMemo(
    () => resolveDurationBlend(prefsA, prefsB),
    [prefsA, prefsB]
  );
  const tripLength = durationBlend.days;
  const tripNights = durationBlend.nights;

  const scoredResults = useMemo(
    () =>
      scoreDestinations(prefsA, prefsB, destinations, scoringMode, tripLength),
    [prefsA, prefsB, destinations, scoringMode, tripLength]
  );

  const top3 = useMemo(() => scoredResults.slice(0, 3), [scoredResults]);
  const top5 = useMemo(() => scoredResults.slice(0, 5), [scoredResults]);

  const sharedClimates = useMemo(
    () => prefsA.climates.filter((c) => prefsB.climates.includes(c)),
    [prefsA.climates, prefsB.climates]
  );

  const sharedVibes = useMemo(
    () => prefsA.vibes.filter((v) => prefsB.vibes.includes(v)),
    [prefsA.vibes, prefsB.vibes]
  );

  const activeDestination = useMemo(() => {
    if (scoredResults.length === 0) return null;
    const found = scoredResults.find(
      (item) => item.destination.id === chosenDestinationId
    );
    return found ?? scoredResults[0];
  }, [scoredResults, chosenDestinationId]);

  const mapDestinations = useMemo(() => {
    if (!activeDestination) return top3;
    const inTop3 = top3.some(
      (d) => d.destination.id === activeDestination.destination.id
    );
    return inTop3 ? top3 : [...top3, activeDestination];
  }, [top3, activeDestination]);

  const relaxationHints = useMemo(
    () =>
      scoredResults.length === 0
        ? getRelaxationSuggestions(prefsA, prefsB, destinations)
        : [],
    [scoredResults.length, prefsA, prefsB, destinations]
  );

  const nameA = prefsA.name.trim() || 'Person A';
  const nameB = prefsB.name.trim() || 'Person B';

  useEffect(() => {
    if (!roomCode || scoredResults.length === 0) return;

    const currentStillValid = scoredResults.some(
      (r) => r.destination.id === chosenDestinationId
    );
    const target = currentStillValid
      ? scoredResults.find((r) => r.destination.id === chosenDestinationId)!
      : scoredResults[0];

    if (target.destination.id !== chosenDestinationId) {
      setChosenDestinationId(target.destination.id);
      void saveChosenDestination(roomCode, target.destination.id);
    }

    const generated = buildItinerary(
      target.destination,
      prefsA,
      prefsB,
      tripLength
    );
    setItinerary(generated);
    void saveItinerary(roomCode, generated);
  }, [roomCode, scoredResults, chosenDestinationId, prefsA, prefsB, tripLength]);

  const handleUpdatePrefsA = (updated: Preferences) => {
    setPrefsA(updated);
    setSurpriseMessage(null);
    if (roomCode) void savePreferences(roomCode, 'A', updated);
  };

  const handleUpdatePrefsB = (updated: Preferences) => {
    setPrefsB(updated);
    setSurpriseMessage(null);
    if (roomCode) void savePreferences(roomCode, 'B', updated);
  };

  const handleSelectDestination = (destinationId: string) => {
    setChosenDestinationId(destinationId);
    setSurpriseMessage(null);
    if (roomCode) {
      void saveChosenDestination(roomCode, destinationId);
    }
    const found = scoredResults.find((r) => r.destination.id === destinationId);
    if (found) {
      const nextPlan = buildItinerary(
        found.destination,
        prefsA,
        prefsB,
        tripLength
      );
      setItinerary(nextPlan);
      if (roomCode) void saveItinerary(roomCode, nextPlan);
    }
  };

  const handleSurpriseUs = () => {
    if (top5.length === 0) return;
    const pool =
      top5.length > 1
        ? top5.filter((item) => item.destination.id !== chosenDestinationId)
        : top5;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    handleSelectDestination(pick.destination.id);
    const rank =
      scoredResults.findIndex(
        (r) => r.destination.id === pick.destination.id
      ) + 1;
    setSurpriseMessage(
      `Surprise pick (#${rank} in Top 5): ${pick.destination.name}, ${pick.destination.country}!`
    );
  };

  const handleItineraryChange = (updated: ItineraryDay[]) => {
    setItinerary(updated);
    if (roomCode) void saveItinerary(roomCode, updated);
  };

  const handleRegenerateItinerary = () => {
    if (!activeDestination) return;
    const fresh = buildItinerary(
      activeDestination.destination,
      prefsA,
      prefsB,
      tripLength
    );
    handleItineraryChange(fresh);
  };

  const handleToggleFlexible = () => {
    const nextFlex = !(prefsA.flexibleLength || prefsB.flexibleLength);
    const nextA = { ...prefsA, flexibleLength: nextFlex };
    const nextB = { ...prefsB, flexibleLength: nextFlex };
    setPrefsA(nextA);
    setPrefsB(nextB);
    if (roomCode) {
      void savePreferences(roomCode, 'A', nextA);
      void savePreferences(roomCode, 'B', nextB);
    }
  };

  const activeCostBreakdown = useMemo(() => {
    if (!activeDestination) return null;
    return calculateCostEstimate(
      activeDestination.destination,
      prefsA,
      prefsB,
      tripLength,
      itinerary,
      tripNights
    );
  }, [activeDestination, prefsA, prefsB, tripLength, itinerary, tripNights]);

  const jumpToWizard = (targetStep: WizardStep = 'preferences') => {
    setStep(targetStep);
    blenderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const persistSavedTrips = (next: SavedTrip[]) => {
    setSavedTrips(next);
    try {
      window.localStorage.setItem(SAVED_TRIPS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const handleSaveCurrentTrip = () => {
    if (!activeDestination || !activeCostBreakdown) return;
    const newSaved: SavedTrip = {
      id: `${activeDestination.destination.id}-${Date.now()}`,
      savedAt: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      }),
      destinationId: activeDestination.destination.id,
      destinationName: activeDestination.destination.name,
      country: activeDestination.destination.country,
      nameA,
      nameB,
      scoreA: activeDestination.scoreA,
      scoreB: activeDestination.scoreB,
      finalScore: activeDestination.finalScore,
      fairness: activeDestination.fairness,
      tripLength,
      totalPerPerson: activeCostBreakdown.totalPerPerson,
      totalGroup: activeCostBreakdown.totalGroup,
      prefsA: structuredClone(prefsA),
      prefsB: structuredClone(prefsB),
      itinerary: structuredClone(itinerary),
    };
    const next = [newSaved, ...savedTrips].slice(0, 9);
    persistSavedTrips(next);
    setSaveNotice(
      `Saved ${activeDestination.destination.name} (${activeDestination.finalScore}% match) to Saved trips.`
    );
    window.setTimeout(() => setSaveNotice(null), 4000);
  };

  const handleLoadSavedTrip = (trip: SavedTrip) => {
    setPrefsA(structuredClone(trip.prefsA));
    setPrefsB(structuredClone(trip.prefsB));
    setChosenDestinationId(trip.destinationId);
    if (trip.itinerary.length > 0) {
      setItinerary(structuredClone(trip.itinerary));
    }
    if (roomCode) {
      void savePreferences(roomCode, 'A', trip.prefsA);
      void savePreferences(roomCode, 'B', trip.prefsB);
      void saveChosenDestination(roomCode, trip.destinationId);
    }
    jumpToWizard('results');
  };

  const handleDeleteSavedTrip = (id: string) => {
    persistSavedTrips(savedTrips.filter((t) => t.id !== id));
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F8F9FB] px-4 text-slate-700">
        <Loader2 className="h-8 w-8 animate-spin text-[#0F9D8A]" />
        <p className="text-sm font-light">Loading Dream Trip Blender...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FB] px-4">
        <div className="max-w-md rounded-[28px] border border-rose-200 bg-white p-6 text-center shadow-sm">
          <AlertCircle className="mx-auto mb-3 h-8 w-8 text-rose-600" />
          <h1 className="text-base font-bold text-slate-900">
            Could not load trip planner
          </h1>
          <p className="mt-1 text-xs text-slate-600">{error}</p>
          <button
            type="button"
            onClick={() => void initSession()}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#047857] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0F9D8A]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div id="top" className="min-h-screen bg-[#F8F9FB] text-slate-900">
      {/* 1. HERO SHOWCASE */}
      <HeroShowcase
        topDestination={top3[0] ?? null}
        nameA={nameA}
        nameB={nameB}
        tripLength={tripLength}
        onStartBlending={jumpToWizard}
      />

      {/* 2. HOW IT WORKS */}
      <HowItWorksSection onJumpToStep={jumpToWizard} />

      {/* 3. THE BLENDER WIZARD (Steps 1-4) */}
      <section
        id="blender"
        ref={blenderRef}
        className="relative overflow-hidden bg-[#F6F7F2] py-16 sm:py-20"
      >
        {/* Atmospheric blurred gradient blobs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-32 -top-20 h-[440px] w-[440px] rounded-full bg-[#C5DB6B]/25 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 top-8 h-[460px] w-[460px] rounded-full bg-[#FF9B85]/22 blur-[120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-1/2 h-[420px] w-[520px] -translate-x-1/2 rounded-full bg-[#0F9D8A]/18 blur-[120px]"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2.5 rounded-full bg-[#0E1A14] px-4 py-2 text-[13px] font-medium text-white shadow-xs">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0F9D8A] ring-4 ring-[#0F9D8A]/25" />
                The Blender · Steps 1–4
              </div>
              <h2 className="mt-5 text-[clamp(2.75rem,5.2vw,4.5rem)] font-extralight leading-[1.04] tracking-[-0.035em] text-[#0E1A14]">
                Two profiles in,
                <span className="block pl-4 italic text-[#8A978F] sm:pl-14">
                  one fair trip out.
                </span>
              </h2>
            </div>

            {/* Reference Pill Tabs: Destinations / Itinerary / Map / Cost */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-white/80 bg-white/80 p-1.5 shadow-sm backdrop-blur-md">
              {(
                [
                  { label: 'Destinations', target: 'results' as WizardStep },
                  { label: 'Itinerary', target: 'itinerary' as WizardStep },
                  {
                    label: 'Map',
                    target: 'map_cost' as WizardStep,
                    mapTab: 'map' as MapCostTab,
                  },
                  {
                    label: 'Cost',
                    target: 'map_cost' as WizardStep,
                    mapTab: 'cost' as MapCostTab,
                  },
                ] as const
              ).map((pill) => {
                const isActive =
                  step === pill.target &&
                  (!('mapTab' in pill) || mapCostTab === pill.mapTab);
                return (
                  <button
                    key={pill.label}
                    type="button"
                    onClick={() => {
                      setStep(pill.target);
                      if ('mapTab' in pill && pill.mapTab) {
                        setMapCostTab(pill.mapTab);
                      }
                    }}
                    className={`dtb-spring rounded-full px-4 py-2 text-[13px] font-semibold ${
                      isActive
                        ? 'bg-[#0E1A14] text-white shadow-xs'
                        : 'text-[#4A5A52] hover:bg-white hover:text-[#0E1A14]'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4-Step Wizard Stepper */}
          <div className="mb-10">
            <Stepper
              currentStep={step}
              onStepChange={setStep}
              hasResults={destinations.length > 0}
              hasChosenDestination={activeDestination !== null}
            />
          </div>

          {/* STEP 1: PREFERENCES */}
          {step === 'preferences' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                <PreferencePanel
                  role="A"
                  preferences={prefsA}
                  onChange={handleUpdatePrefsA}
                  sharedClimates={sharedClimates}
                  sharedVibes={sharedVibes}
                  sharedTripLength={prefsA.tripLength === prefsB.tripLength}
                />
                <PreferencePanel
                  role="B"
                  preferences={prefsB}
                  onChange={handleUpdatePrefsB}
                  sharedClimates={sharedClimates}
                  sharedVibes={sharedVibes}
                  sharedTripLength={prefsA.tripLength === prefsB.tripLength}
                />
              </div>

              <BlendPreview
                prefsA={prefsA}
                prefsB={prefsB}
                sharedClimates={sharedClimates}
                sharedVibes={sharedVibes}
                tripLength={tripLength}
                eligibleCount={scoredResults.length}
                topMatch={top3[0] ?? null}
                relaxationHint={relaxationHints[0]}
                onToggleFlexible={handleToggleFlexible}
                onFindTrip={() => setStep('results')}
              />
            </div>
          )}

        {/* STEP 2: DESTINATIONS */}
        {step === 'results' && (
          <div className="space-y-6">
            {/* Controls bar */}
            <div className="flex flex-col justify-between gap-3 rounded-[28px] border border-slate-200/80 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2 text-xs font-semibold text-slate-600">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#0F9D8A]" />
                  Blend mode:
                </span>
                <div className="inline-flex rounded-full bg-[#F8F9FB] p-1">
                  <button
                    type="button"
                    onClick={() => setScoringMode('average')}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      scoringMode === 'average'
                        ? 'bg-slate-950 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Average happiness
                  </button>
                  <button
                    type="button"
                    onClick={() => setScoringMode('no_one_unhappy')}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      scoringMode === 'no_one_unhappy'
                        ? 'bg-slate-950 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    No one unhappy
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep('preferences')}
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-[#F8F9FB]"
                >
                  Edit Preferences
                </button>
                <button
                  type="button"
                  disabled={top5.length === 0}
                  onClick={handleSurpriseUs}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#D94E3F] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#C84333] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Dice5 className="h-4 w-4" />
                  Surprise us (Top 5)
                </button>
              </div>
            </div>

            {surpriseMessage && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[24px] border border-teal-200 bg-teal-50/70 px-5 py-3.5 text-xs font-semibold text-[#047857]">
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#0F9D8A]" />
                  {surpriseMessage}
                </span>
                <button
                  type="button"
                  onClick={() => setStep('itinerary')}
                  className="rounded-full bg-[#047857] px-4 py-1.5 text-white hover:bg-[#0F9D8A]"
                >
                  Build This Itinerary →
                </button>
              </div>
            )}

            {scoredResults.length === 0 ? (
              <div className="rounded-[28px] border border-rose-200 bg-white p-8 text-center shadow-sm">
                <AlertCircle className="mx-auto mb-3 h-10 w-10 text-[#D94E3F]" />
                <h3 className="text-lg font-semibold text-slate-900">
                  No destination fits both preferences
                </h3>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                  Your combined &ldquo;Where to?&rdquo; and dealbreaker choices
                  excluded all {destinations.length} destinations. Try relaxing
                  one of these:
                </p>
                <ul className="mx-auto mt-4 max-w-md space-y-2 text-left text-xs text-slate-700">
                  {relaxationHints.map((hint) => (
                    <li
                      key={hint}
                      className="rounded-2xl border border-slate-200 bg-[#F8F9FB] px-4 py-2.5 font-medium"
                    >
                      • {hint}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => setStep('preferences')}
                  className="mt-5 rounded-full bg-[#047857] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0F9D8A]"
                >
                  Adjust Preferences
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {top3.map((item, idx) => (
                  <DestinationCard
                    key={item.destination.id}
                    item={item}
                    rank={idx + 1}
                    nameA={nameA}
                    nameB={nameB}
                    isSelected={
                      activeDestination?.destination.id === item.destination.id
                    }
                    onSelect={() =>
                      handleSelectDestination(item.destination.id)
                    }
                    onPlanItinerary={() => {
                      handleSelectDestination(item.destination.id);
                      setStep('itinerary');
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 3: ITINERARY */}
        {step === 'itinerary' && (
          <div className="space-y-7">
            {!activeDestination ? (
              <div className="rounded-[28px] border border-[#DCE4DF] bg-white/80 p-8 text-center shadow-sm backdrop-blur-md">
                <p className="text-sm font-semibold text-[#0E1A14]">
                  Choose a destination from Destinations first to build your
                  blended itinerary.
                </p>
                <button
                  type="button"
                  onClick={() => setStep('results')}
                  className="mt-4 rounded-full bg-[#047857] px-5 py-2 text-xs font-semibold text-white"
                >
                  Back to Destinations
                </button>
              </div>
            ) : (
              <>
                <ItineraryHeroBanner
                  activeDestination={activeDestination}
                  itinerary={itinerary}
                  tripLength={tripLength}
                  tripNights={tripNights}
                  nameA={nameA}
                  nameB={nameB}
                  onChangeDestination={() => setStep('results')}
                  onContinueToMapCost={() => setStep('map_cost')}
                />

                <ItineraryBoard
                  itinerary={itinerary}
                  nameA={nameA}
                  nameB={nameB}
                  destination={activeDestination.destination}
                  prefsA={prefsA}
                  prefsB={prefsB}
                  tripNights={tripNights}
                  onChange={handleItineraryChange}
                  onRegenerate={handleRegenerateItinerary}
                />

                <ItineraryExtras
                  destination={activeDestination.destination}
                  itinerary={itinerary}
                  prefsA={prefsA}
                  prefsB={prefsB}
                  tripLength={tripLength}
                  totalPerPersonCost={
                    activeCostBreakdown?.totalPerPerson ??
                    activeDestination.costEstimate.totalPerPerson
                  }
                  onContinueToMapCost={() => setStep('map_cost')}
                />
              </>
            )}
          </div>
        )}

        {/* STEP 4: MAP & COST */}
        {step === 'map_cost' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[28px] border border-slate-200/80 bg-white p-5 shadow-xs">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#0F9D8A]">
                  Step 4 · Spatial &amp; Budget Check
                </div>
                <h3 className="mt-0.5 text-lg font-semibold text-slate-900">
                  {activeDestination
                    ? `${activeDestination.destination.name}, ${activeDestination.destination.country} · ${tripLength} ${tripLength === 1 ? 'day' : 'days'} · ${tripNights} ${tripNights === 1 ? 'night' : 'nights'}`
                    : 'Choose a destination'}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveCurrentTrip}
                  disabled={!activeDestination}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#047857] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0F9D8A] disabled:opacity-50"
                >
                  <BookmarkCheck className="h-3.5 w-3.5" />
                  Save This Trip
                </button>
                <button
                  type="button"
                  onClick={() => setStep('itinerary')}
                  className="rounded-full border border-slate-200 bg-[#F8F9FB] px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  ← Back to Itinerary
                </button>
              </div>
            </div>

            {saveNotice && (
              <div className="rounded-full bg-[#047857]/10 px-4 py-2 text-center text-xs font-semibold text-[#047857]">
                {saveNotice}
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <ResultsMap
                destinations={mapDestinations}
                chosenDestinationId={
                  activeDestination?.destination.id ?? null
                }
                nameA={nameA}
                nameB={nameB}
                onSelectDestination={handleSelectDestination}
              />

              {activeDestination && activeCostBreakdown && (
                <CostBreakdown
                  destinationName={activeDestination.destination.name}
                  tripLength={tripLength}
                  tripNights={tripNights}
                  cost={activeCostBreakdown}
                  budgetA={prefsA.budget}
                  budgetB={prefsB.budget}
                  nameA={nameA}
                  nameB={nameB}
                  originA={prefsA.originCity}
                  originB={prefsB.originCity}
                />
              )}
            </div>
          </div>
        )}
        </div>
      </section>

      {/* 4. MAP AND COST ESTIMATE (Live Showcase Section) */}
      <section
        id="map-cost"
        ref={mapCostRef}
        className="mx-auto max-w-6xl px-4 pb-10 pt-8 sm:px-6"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs">
              <span className="h-2 w-2 rounded-full bg-[#D94E3F] ring-4 ring-[#D94E3F]/25" />
              Map &amp; cost estimate
            </div>
            <h2 className="mt-4 text-3xl font-extralight tracking-tight text-slate-900 sm:text-4xl">
              Where the pins land,
              <span className="block pl-6 text-slate-400 sm:pl-12">
                and what it costs.
              </span>
            </h2>
          </div>

          <div className="inline-flex rounded-full border border-slate-200/80 bg-white p-1 shadow-xs">
            {(
              [
                { id: 'split', label: 'Map + Cost' },
                { id: 'map', label: 'Map' },
                { id: 'cost', label: 'Cost' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMapCostTab(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  mapCostTab === tab.id
                    ? 'bg-slate-950 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div
          className={`grid grid-cols-1 gap-5 ${
            mapCostTab === 'split' ? 'lg:grid-cols-2' : ''
          }`}
        >
          {mapCostTab !== 'cost' && (
            <ResultsMap
              destinations={mapDestinations}
              chosenDestinationId={activeDestination?.destination.id ?? null}
              nameA={nameA}
              nameB={nameB}
              onSelectDestination={handleSelectDestination}
            />
          )}

          {mapCostTab !== 'map' &&
            activeDestination &&
            activeCostBreakdown && (
              <CostBreakdown
                destinationName={activeDestination.destination.name}
                tripLength={tripLength}
                tripNights={tripNights}
                cost={activeCostBreakdown}
                budgetA={prefsA.budget}
                budgetB={prefsB.budget}
                nameA={nameA}
                nameB={nameB}
                originA={prefsA.originCity}
                originB={prefsB.originCity}
              />
            )}
        </div>
      </section>

      {/* 5. SAVED TRIPS */}
      <SavedTripsSection
        savedTrips={savedTrips}
        activeDestinationId={activeDestination?.destination.id ?? null}
        onSaveCurrent={handleSaveCurrentTrip}
        onLoadTrip={handleLoadSavedTrip}
        onDeleteTrip={handleDeleteSavedTrip}
      />

      {/* 6. FOOTER */}
      <FooterSection />
    </div>
  );
}
