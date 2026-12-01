import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Compass,
  Dice5,
  FileText,
  Globe2,
  Home,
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
import { calculateCostEstimate, resolveTripLength } from '../lib/cost';
import { buildItinerary } from '../lib/itinerary';
import { getRelaxationSuggestions, scoreDestinations } from '../lib/scoring';
import { CostBreakdown } from '../components/CostBreakdown';
import { DestinationCard } from '../components/DestinationCard';
import { ItineraryBoard } from '../components/ItineraryBoard';
import { PreferencePanel } from '../components/PreferencePanel';
import { ResultsMap } from '../components/ResultsMap';
import { Stepper } from '../components/Stepper';
import type {
  Destination,
  ItineraryDay,
  Preferences,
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

export function TripBlenderPage() {
  const [step, setStep] = useState<WizardStep>('preferences');
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [prefsA, setPrefsA] = useState<Preferences>(DEFAULT_PREFS_A);
  const [prefsB, setPrefsB] = useState<Preferences>(DEFAULT_PREFS_B);
  const [scoringMode, setScoringMode] = useState<ScoringMode>('average');
  const [chosenDestinationId, setChosenDestinationId] = useState<string | null>(null);
  const [itinerary, setItinerary] = useState<ItineraryDay[]>([]);
  const [surpriseMessage, setSurpriseMessage] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  const tripLength = useMemo(
    () => resolveTripLength(prefsA, prefsB),
    [prefsA, prefsB]
  );

  const scoredResults = useMemo(
    () => scoreDestinations(prefsA, prefsB, destinations, scoringMode, tripLength),
    [prefsA, prefsB, destinations, scoringMode, tripLength]
  );

  const top3 = useMemo(() => scoredResults.slice(0, 3), [scoredResults]);
  const top5 = useMemo(() => scoredResults.slice(0, 5), [scoredResults]);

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

  // Keep chosen destination & itinerary valid when preferences change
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

  const activeCostBreakdown = useMemo(() => {
    if (!activeDestination) return null;
    return calculateCostEstimate(
      activeDestination.destination,
      prefsA,
      prefsB,
      tripLength,
      itinerary
    );
  }, [activeDestination, prefsA, prefsB, tripLength, itinerary]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#FAF6F0] px-4 text-slate-700">
        <Loader2 className="h-8 w-8 animate-spin text-[#0E7490]" />
        <p className="text-sm font-medium">Loading Dream Trip Blender...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF6F0] px-4">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <AlertCircle className="mx-auto mb-3 h-8 w-8 text-rose-600" />
          <h1 className="text-base font-bold text-slate-900">
            Could not load trip planner
          </h1>
          <p className="mt-1 text-xs text-slate-600">{error}</p>
          <button
            type="button"
            onClick={() => void initSession()}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0E7490] px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF6F0] pb-14">
      {/* Header */}
      <header className="border-b border-amber-200/70 bg-gradient-to-r from-[#0E7490] via-[#0F6A83] to-[#EA580C] text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
                <Compass className="h-5 w-5 text-amber-200" />
              </span>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                  Dream Trip Blender
                </h1>
                <p className="text-xs text-cyan-100 sm:text-sm">
                  Two travel styles, one destination where both of you win.
                </p>
              </div>
            </div>

            <div className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
              Blended length: {tripLength} Days
            </div>
          </div>

          <Stepper
            currentStep={step}
            onStepChange={setStep}
            hasResults={destinations.length > 0}
            hasChosenDestination={activeDestination !== null}
          />
        </div>
      </header>

      <main className="mx-auto mt-6 max-w-6xl px-4 sm:px-6">
        {/* STEP 1: PREFERENCES */}
        {step === 'preferences' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <PreferencePanel
                role="A"
                preferences={prefsA}
                onChange={handleUpdatePrefsA}
              />
              <PreferencePanel
                role="B"
                preferences={prefsB}
                onChange={handleUpdatePrefsB}
              />
            </div>

            {/* Live instant preview bar */}
            <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
              {top3.length > 0 ? (
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Instant Live Match ({scoredResults.length} eligible spots)
                  </div>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    #1 {top3[0].destination.name}, {top3[0].destination.country}{' '}
                    <span className="text-[#0E7490]">
                      ({top3[0].finalScore}% blend)
                    </span>
                  </p>
                  <p className="text-xs text-slate-600">{top3[0].explanation}</p>
                </div>
              ) : (
                <div>
                  <div className="text-xs font-bold text-rose-600">
                    No destination matches both filters & dealbreakers right now
                  </div>
                  <p className="text-xs text-slate-600">
                    {relaxationHints[0]}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setStep('results')}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-orange-700 sm:w-auto"
              >
                See Blended Results
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: RESULTS */}
        {step === 'results' && (
          <div className="space-y-6">
            {/* Controls bar */}
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#0E7490]" />
                  Blend mode:
                </span>
                <div className="inline-flex rounded-xl bg-[#FAF6F0] p-1">
                  <button
                    type="button"
                    onClick={() => setScoringMode('average')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      scoringMode === 'average'
                        ? 'bg-[#0E7490] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Average happiness
                  </button>
                  <button
                    type="button"
                    onClick={() => setScoringMode('no_one_unhappy')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      scoringMode === 'no_one_unhappy'
                        ? 'bg-[#0E7490] text-white shadow-xs'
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
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Edit Preferences
                </button>
                <button
                  type="button"
                  disabled={top5.length === 0}
                  onClick={handleSurpriseUs}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Dice5 className="h-4 w-4" />
                  Surprise us (Top 5)
                </button>
              </div>
            </div>

            {surpriseMessage && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-xs font-semibold text-[#EA580C]">
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-4 w-4" />
                  {surpriseMessage}
                </span>
                <button
                  type="button"
                  onClick={() => setStep('itinerary')}
                  className="rounded-lg bg-[#EA580C] px-3 py-1 text-white hover:bg-orange-700"
                >
                  Build This Itinerary →
                </button>
              </div>
            )}

            {scoredResults.length === 0 ? (
              <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
                <AlertCircle className="mx-auto mb-3 h-10 w-10 text-rose-500" />
                <h2 className="text-lg font-bold text-slate-900">
                  No destination fits both preferences
                </h2>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                  Your combined "Where to?" and dealbreaker choices excluded all{' '}
                  {destinations.length} destinations. Try relaxing one of these:
                </p>
                <ul className="mx-auto mt-4 max-w-md space-y-2 text-left text-xs text-slate-700">
                  {relaxationHints.map((hint) => (
                    <li
                      key={hint}
                      className="rounded-xl border border-amber-200 bg-[#FAF6F0] px-3 py-2 font-medium"
                    >
                      • {hint}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => setStep('preferences')}
                  className="mt-5 rounded-xl bg-[#0E7490] px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-800"
                >
                  Adjust Preferences
                </button>
              </div>
            ) : (
              <>
                {/* Top 3 Cards */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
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
                      onSelect={() => handleSelectDestination(item.destination.id)}
                      onPlanItinerary={() => {
                        handleSelectDestination(item.destination.id);
                        setStep('itinerary');
                      }}
                    />
                  ))}
                </div>

                {/* Map + Cost Breakdown */}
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
              </>
            )}
          </div>
        )}

        {/* STEP 3: ITINERARY */}
        {step === 'itinerary' && (
          <div className="space-y-6">
            {!activeDestination ? (
              <div className="rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm">
                <p className="text-sm font-semibold text-slate-700">
                  Choose a destination from Results first to build your blended
                  itinerary.
                </p>
                <button
                  type="button"
                  onClick={() => setStep('results')}
                  className="mt-4 rounded-xl bg-[#0E7490] px-4 py-2 text-xs font-semibold text-white"
                >
                  Back to Results
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-white p-5 shadow-sm">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-[#EA580C]">
                        {tripLength}-Day Blended Itinerary
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          activeDestination.destination.region === 'international'
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {activeDestination.destination.region === 'international' ? (
                          <>
                            <Globe2 className="h-3 w-3" />
                            International
                          </>
                        ) : (
                          <>
                            <Home className="h-3 w-3" />
                            Domestic
                          </>
                        )}
                      </span>
                    </div>
                    <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                      {activeDestination.destination.name},{' '}
                      {activeDestination.destination.country}
                    </h2>
                    <p className="text-xs text-slate-600">
                      {activeDestination.explanation}
                    </p>
                    {activeDestination.destination.region === 'international' &&
                      activeDestination.destination.visa_note && (
                        <p className="inline-flex items-center gap-1.5 text-[11px] text-indigo-800">
                          <FileText className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                          {activeDestination.destination.visa_note}
                        </p>
                      )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setStep('results')}
                    className="rounded-xl border border-slate-200 bg-[#FAF6F0] px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-amber-100"
                  >
                    ← Change Destination
                  </button>
                </div>

                <ItineraryBoard
                  itinerary={itinerary}
                  nameA={nameA}
                  nameB={nameB}
                  onChange={handleItineraryChange}
                  onRegenerate={handleRegenerateItinerary}
                />

                {activeCostBreakdown && (
                  <CostBreakdown
                    destinationName={activeDestination.destination.name}
                    tripLength={tripLength}
                    cost={activeCostBreakdown}
                    budgetA={prefsA.budget}
                    budgetB={prefsB.budget}
                    nameA={nameA}
                    nameB={nameB}
                    originA={prefsA.originCity}
                    originB={prefsB.originCity}
                  />
                )}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
