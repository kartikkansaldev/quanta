import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Dice5,
  Flag,
  Link2,
  Loader2,
  Lock,
  LogOut,
  PlusCircle,
  RefreshCw,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  cancelQuickMatch,
  computeSectionProgress,
  createRoom,
  fetchTripExplanations,
  findQuickMatch,
  getDestinations,
  joinRoom,
  leaveRoom,
  saveChosenDestination,
  saveItinerary,
  savePreferences,
  saveScoringMode,
  sendReaction,
  submitReport,
  subscribeToMatchQueue,
  subscribeToRoom,
} from '../data/api';
import { calculateCostEstimate, resolveTripLength } from '../lib/cost';
import { buildItinerary } from '../lib/itinerary';
import { getRelaxationSuggestions, scoreDestinations } from '../lib/scoring';
import { getOrCreateDisplayName, isSupabaseConfigured } from '../lib/supabase';
import { CostBreakdown } from '../components/CostBreakdown';
import { DestinationCard } from '../components/DestinationCard';
import { FooterSection } from '../components/FooterSection';
import { HeroShowcase } from '../components/HeroShowcase';
import { HowItWorksSection } from '../components/HowItWorksSection';
import { ItineraryBoard } from '../components/ItineraryBoard';
import { ItineraryExtras } from '../components/ItineraryExtras';
import { ItineraryHeroBanner } from '../components/ItineraryHeroBanner';
import { PreferencePanel } from '../components/PreferencePanel';
import { QuickMatchSearch } from '../components/QuickMatchSearch';
import { ResultsMap } from '../components/ResultsMap';
import { ReactionBar, ReportModal } from '../components/SafetyBar';
import { Stepper } from '../components/Stepper';
import type {
  AiDestinationExplanation,
  Destination,
  ItineraryDay,
  MatchMode,
  ParticipantInfo,
  PersonRole,
  Preferences,
  ReactionType,
  RoomState,
  RoomSyncStatus,
  ScoringMode,
  SectionProgress,
  WizardStep,
} from '../types';

function createDefaultPrefs(role: PersonRole, displayName: string): Preferences {
  if (role === 'A') {
    return {
      name: displayName,
      regionPreference: 'both',
      originCity: 'Delhi',
      climates: ['cold', 'mild'],
      budget: 65000,
      vibes: ['mountains', 'adventure', 'nature'],
      weights: { climate: 3, budget: 3, vibe: 5 },
      dealbreakers: [],
      tripLength: 5,
    };
  }
  return {
    name: displayName,
    regionPreference: 'both',
    originCity: 'Mumbai',
    climates: ['warm', 'hot'],
    budget: 65000,
    vibes: ['beaches', 'relaxation', 'food'],
    weights: { climate: 3, budget: 4, vibe: 5 },
    dealbreakers: [],
    tripLength: 5,
  };
}

const SECTION_LABELS: Array<{ key: keyof SectionProgress; label: string }> = [
  { key: 'regionAndOrigin', label: 'Where to & city' },
  { key: 'climate', label: 'Climate' },
  { key: 'budget', label: 'Budget' },
  { key: 'vibes', label: 'Vibe tags' },
  { key: 'weightsAndLength', label: 'Weights & days' },
];

export function TripBlenderPage() {
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Room & auth identity
  const [myDisplayName, setMyDisplayName] = useState<string>(() =>
    getOrCreateDisplayName()
  );
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [myRole, setMyRole] = useState<PersonRole | null>(null);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [syncStatus, setSyncStatus] = useState<RoomSyncStatus>('connected');
  const [partnerLeftNotice, setPartnerLeftNotice] = useState(false);

  // Lobby form state
  const [joinCodeInput, setJoinCodeInput] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('room') ?? '';
  });
  const [lobbyActionLoading, setLobbyActionLoading] = useState<
    'create' | 'join' | null
  >(null);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  // Local editable preferences for the current user only
  const [myPrefs, setMyPrefs] = useState<Preferences | null>(null);
  const [myReady, setMyReady] = useState(false);
  const [step, setStep] = useState<WizardStep>('preferences');
  const [surpriseMessage, setSurpriseMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Phase 3: Quick Match & Safety state
  const [lobbyMode, setLobbyMode] = useState<'private' | 'quick'>('private');
  const [quickPrefs, setQuickPrefs] = useState<Preferences>(() =>
    createDefaultPrefs('A', getOrCreateDisplayName())
  );
  const [matchMode, setMatchMode] = useState<MatchMode>('similar');
  const [isSearchingMatch, setIsSearchingMatch] = useState(false);
  const [searchElapsed, setSearchElapsed] = useState(0);
  const [searchTimedOut, setSearchTimedOut] = useState(false);
  const [matchBanner, setMatchBanner] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [aiExplanations, setAiExplanations] = useState<
    Record<string, AiDestinationExplanation>
  >({});

  const blenderRef = useRef<HTMLElement | null>(null);
  const hadPartnerRef = useRef(false);
  const autoAdvancedRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  const loadInitialCatalog = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const list = await getDestinations();
      setDestinations(list);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Failed to load destinations.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialCatalog();
  }, [loadInitialCatalog]);

  // Subscribe to Realtime updates once inside a room
  useEffect(() => {
    if (!roomCode || !myRole) return;

    const unsubscribe = subscribeToRoom(
      roomCode,
      (nextRoom) => {
        setRoomState(nextRoom);

        const partnerRole: PersonRole = myRole === 'A' ? 'B' : 'A';
        const hasPartner = nextRoom.participants.some(
          (p) => p.role === partnerRole
        );

        if (hasPartner) {
          hadPartnerRef.current = true;
          setPartnerLeftNotice(false);
        } else if (hadPartnerRef.current) {
          setPartnerLeftNotice(true);
          autoAdvancedRef.current = false;
        }
      },
      (status) => setSyncStatus(status)
    );

    return () => {
      unsubscribe();
    };
  }, [roomCode, myRole]);

  const partnerRole: PersonRole | null =
    myRole === 'A' ? 'B' : myRole === 'B' ? 'A' : null;

  const partnerParticipant: ParticipantInfo | null = useMemo(() => {
    if (!roomState || !partnerRole) return null;
    return roomState.participants.find((p) => p.role === partnerRole) ?? null;
  }, [roomState, partnerRole]);

  const prefsA = useMemo(() => {
    if (myRole === 'A' && myPrefs) return myPrefs;
    return roomState?.prefsA ?? null;
  }, [myRole, myPrefs, roomState?.prefsA]);

  const prefsB = useMemo(() => {
    if (myRole === 'B' && myPrefs) return myPrefs;
    return roomState?.prefsB ?? null;
  }, [myRole, myPrefs, roomState?.prefsB]);

  const readyA = myRole === 'A' ? myReady : Boolean(roomState?.readyA);
  const readyB = myRole === 'B' ? myReady : Boolean(roomState?.readyB);
  const bothReady = Boolean(readyA && readyB && prefsA && prefsB);

  useEffect(() => {
    if (bothReady && !autoAdvancedRef.current) {
      autoAdvancedRef.current = true;
      setStep('results');
    } else if (!bothReady && step !== 'preferences') {
      autoAdvancedRef.current = false;
      setStep('preferences');
    }
  }, [bothReady, step]);

  const scoringMode: ScoringMode = roomState?.scoringMode ?? 'average';

  const tripLength = useMemo(() => {
    if (!prefsA || !prefsB) return myPrefs?.tripLength ?? 5;
    return resolveTripLength(prefsA, prefsB);
  }, [prefsA, prefsB, myPrefs?.tripLength]);

  const scoredResults = useMemo(() => {
    if (!bothReady || !prefsA || !prefsB) return [];
    return scoreDestinations(
      prefsA,
      prefsB,
      destinations,
      scoringMode,
      tripLength
    );
  }, [bothReady, prefsA, prefsB, destinations, scoringMode, tripLength]);

  const top3 = useMemo(() => scoredResults.slice(0, 3), [scoredResults]);
  const top5 = useMemo(() => scoredResults.slice(0, 5), [scoredResults]);

  const activeDestination = useMemo(() => {
    if (scoredResults.length === 0) return null;
    const chosenId = roomState?.chosenDestinationId ?? null;
    const found = scoredResults.find(
      (item) => item.destination.id === chosenId
    );
    return found ?? scoredResults[0];
  }, [scoredResults, roomState?.chosenDestinationId]);

  const mapDestinations = useMemo(() => {
    if (!activeDestination) return top3;
    const inTop3 = top3.some(
      (d) => d.destination.id === activeDestination.destination.id
    );
    return inTop3 ? top3 : [...top3, activeDestination];
  }, [top3, activeDestination]);

  const relaxationHints = useMemo(() => {
    if (!bothReady || !prefsA || !prefsB || scoredResults.length > 0) {
      return [];
    }
    return getRelaxationSuggestions(prefsA, prefsB, destinations);
  }, [bothReady, prefsA, prefsB, scoredResults.length, destinations]);

  // Seed initial shared selection & itinerary once both are ready and none saved yet
  useEffect(() => {
    if (
      !roomCode ||
      !bothReady ||
      !prefsA ||
      !prefsB ||
      scoredResults.length === 0 ||
      myRole !== 'A'
    ) {
      return;
    }

    const currentValid = scoredResults.some(
      (r) => r.destination.id === roomState?.chosenDestinationId
    );
    if (!currentValid) {
      const first = scoredResults[0];
      const freshPlan = buildItinerary(
        first.destination,
        prefsA,
        prefsB,
        tripLength
      );
      void saveChosenDestination(roomCode, first.destination.id);
      void saveItinerary(roomCode, freshPlan, first.destination.id);
    } else if ((roomState?.itinerary.length ?? 0) === 0 && activeDestination) {
      const freshPlan = buildItinerary(
        activeDestination.destination,
        prefsA,
        prefsB,
        tripLength
      );
      void saveItinerary(
        roomCode,
        freshPlan,
        activeDestination.destination.id
      );
    }
  }, [
    roomCode,
    bothReady,
    prefsA,
    prefsB,
    scoredResults,
    roomState?.chosenDestinationId,
    roomState?.itinerary.length,
    activeDestination,
    tripLength,
    myRole,
  ]);

  const activeItinerary: ItineraryDay[] = useMemo(() => {
    if (roomState && roomState.itinerary.length > 0) {
      return roomState.itinerary;
    }
    if (activeDestination && prefsA && prefsB) {
      return buildItinerary(
        activeDestination.destination,
        prefsA,
        prefsB,
        tripLength
      );
    }
    return [];
  }, [roomState, activeDestination, prefsA, prefsB, tripLength]);

  const activeCostBreakdown = useMemo(() => {
    if (!activeDestination || !prefsA || !prefsB) return null;
    return calculateCostEstimate(
      activeDestination.destination,
      prefsA,
      prefsB,
      tripLength,
      activeItinerary
    );
  }, [activeDestination, prefsA, prefsB, tripLength, activeItinerary]);

  // Phase 4: Enhance template explanations asynchronously via explain-trip Edge Function
  const explainKey = useMemo(() => {
    if (!bothReady || !prefsA || !prefsB || top3.length === 0) return '';
    return JSON.stringify({
      d: top3.map((x) => [x.destination.id, x.scoreA, x.scoreB]),
      va: prefsA.vibes,
      vb: prefsB.vibes,
      na: prefsA.note ?? '',
      nb: prefsB.note ?? '',
    });
  }, [bothReady, prefsA, prefsB, top3]);

  useEffect(() => {
    if (!explainKey || !prefsA || !prefsB || top3.length === 0) {
      setAiExplanations({});
      return;
    }

    let cancelled = false;
    setAiExplanations({});

    const timer = window.setTimeout(() => {
      void fetchTripExplanations({
        top3,
        vibesA: prefsA.vibes,
        vibesB: prefsB.vibes,
        notesA: prefsA.note,
        notesB: prefsB.note,
      }).then((result) => {
        if (!cancelled && result) {
          setAiExplanations(result);
        }
      });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [explainKey]);

  const jumpToWizard = (targetStep?: WizardStep) => {
    if (targetStep && roomCode && (targetStep === 'preferences' || bothReady)) {
      if (targetStep === 'preferences' || (targetStep === 'results' && bothReady) || (targetStep === 'itinerary' && bothReady && activeDestination)) {
        setStep(targetStep);
      }
    }
    blenderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCreateTrip = async () => {
    setLobbyActionLoading('create');
    setLobbyError(null);
    try {
      const created = await createRoom();
      const initial = createDefaultPrefs('A', created.displayName);
      setMyDisplayName(created.displayName);
      setMyRole(created.role);
      setRoomCode(created.code);
      setMyPrefs(initial);
      setMyReady(false);
      hadPartnerRef.current = false;
      autoAdvancedRef.current = false;
      setPartnerLeftNotice(false);
      setStep('preferences');
      await savePreferences(created.code, created.role, initial, {
        isReady: false,
      });
    } catch (err) {
      setLobbyError(
        err instanceof Error ? err.message : 'Could not create trip room.'
      );
    } finally {
      setLobbyActionLoading(null);
    }
  };

  const handleJoinTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setLobbyActionLoading('join');
    setLobbyError(null);
    try {
      const joined = await joinRoom(joinCodeInput);
      const existingRolePrefs =
        joined.myRole === 'A' ? joined.prefsA : joined.prefsB;
      const existingRoleReady =
        joined.myRole === 'A' ? joined.readyA : joined.readyB;
      const initial =
        existingRolePrefs ??
        createDefaultPrefs(joined.myRole, joined.myDisplayName);

      setMyDisplayName(joined.myDisplayName);
      setMyRole(joined.myRole);
      setRoomCode(joined.code);
      setRoomState(joined);
      setMyPrefs(initial);
      setMyReady(existingRoleReady);
      hadPartnerRef.current = joined.participants.length === 2;
      autoAdvancedRef.current = Boolean(
        joined.readyA && joined.readyB && joined.prefsA && joined.prefsB
      );
      setPartnerLeftNotice(false);

      if (!existingRolePrefs) {
        await savePreferences(joined.code, joined.myRole, initial, {
          isReady: false,
        });
      }
    } catch (err) {
      setLobbyError(
        err instanceof Error ? err.message : 'Could not join trip room.'
      );
    } finally {
      setLobbyActionLoading(null);
    }
  };

  const enterMatchedRoom = useCallback(
    async (
      matchedCode: string,
      matchScore?: number,
      partnerName?: string | null
    ) => {
      try {
        const joined = await joinRoom(matchedCode);
        const rolePrefs =
          joined.myRole === 'A' ? joined.prefsA : joined.prefsB;
        setIsSearchingMatch(false);
        setSearchTimedOut(false);
        setMyDisplayName(joined.myDisplayName);
        setMyRole(joined.myRole);
        setRoomCode(joined.code);
        setRoomState(joined);
        setMyPrefs(
          rolePrefs ?? createDefaultPrefs(joined.myRole, joined.myDisplayName)
        );
        setMyReady(true);
        hadPartnerRef.current = true;
        autoAdvancedRef.current = true;
        setPartnerLeftNotice(false);
        setStep('results');
        const partnerLabel =
          partnerName ??
          joined.participants.find((p) => p.role !== joined.myRole)
            ?.displayName ??
          'Travel Partner';
        setMatchBanner(
          matchScore && matchScore > 0
            ? `Matched with ${partnerLabel} (${matchScore}% ${
                matchMode === 'opposite' ? 'opposite-tastes' : 'taste'
              } compatibility)!`
            : `Matched with ${partnerLabel}!`
        );
      } catch (err) {
        setIsSearchingMatch(false);
        setLobbyError(
          err instanceof Error ? err.message : 'Could not enter matched room.'
        );
      }
    },
    [matchMode]
  );

  useEffect(() => {
    if (!isSearchingMatch || searchTimedOut) return;

    let cancelled = false;
    let unsubQueue: (() => void) | null = null;

    void subscribeToMatchQueue((result) => {
      if (!cancelled && result.matched && result.roomCode) {
        void enterMatchedRoom(
          result.roomCode,
          result.matchScore,
          result.partnerName
        );
      }
    }).then((unsub) => {
      if (cancelled) {
        unsub();
      } else {
        unsubQueue = unsub;
      }
    });

    const secTimer = window.setInterval(() => {
      setSearchElapsed((prev) => {
        const next = prev + 1;
        if (next >= 60) {
          setSearchTimedOut(true);
        }
        return next;
      });
    }, 1000);

    const pollTimer = window.setInterval(() => {
      void findQuickMatch(quickPrefs, matchMode, false)
        .then((res) => {
          if (!cancelled && res.matched && res.roomCode) {
            void enterMatchedRoom(
              res.roomCode,
              res.matchScore,
              res.partnerName
            );
          }
        })
        .catch(() => {
          // Keep polling silently while searching
        });
    }, 4000);

    return () => {
      cancelled = true;
      window.clearInterval(secTimer);
      window.clearInterval(pollTimer);
      if (unsubQueue) unsubQueue();
    };
  }, [isSearchingMatch, searchTimedOut, quickPrefs, matchMode, enterMatchedRoom]);

  const handleStartQuickMatch = async (resetTimer = true) => {
    setLobbyError(null);
    setSearchElapsed(0);
    setSearchTimedOut(false);
    setIsSearchingMatch(true);
    try {
      const res = await findQuickMatch(quickPrefs, matchMode, resetTimer);
      if (res.matched && res.roomCode) {
        await enterMatchedRoom(res.roomCode, res.matchScore, res.partnerName);
      }
    } catch (err) {
      setIsSearchingMatch(false);
      setLobbyError(
        err instanceof Error ? err.message : 'Quick Match search failed.'
      );
    }
  };

  const handleCancelQuickMatch = async () => {
    setIsSearchingMatch(false);
    setSearchTimedOut(false);
    setSearchElapsed(0);
    try {
      await cancelQuickMatch();
    } catch {
      // Ignore cancel cleanup errors
    }
  };

  const handleCreatePrivateFromSearch = async () => {
    await handleCancelQuickMatch();
    setLobbyActionLoading('create');
    setLobbyError(null);
    try {
      const created = await createRoom();
      const prefsToUse: Preferences = {
        ...quickPrefs,
        name: created.displayName,
      };
      setMyDisplayName(created.displayName);
      setMyRole(created.role);
      setRoomCode(created.code);
      setMyPrefs(prefsToUse);
      setMyReady(false);
      hadPartnerRef.current = false;
      autoAdvancedRef.current = false;
      setPartnerLeftNotice(false);
      setStep('preferences');
      await savePreferences(created.code, created.role, prefsToUse, {
        isReady: false,
      });
    } catch (err) {
      setLobbyError(
        err instanceof Error ? err.message : 'Could not create private room.'
      );
    } finally {
      setLobbyActionLoading(null);
    }
  };

  const handleReact = async (reaction: ReactionType) => {
    if (!roomCode || !myRole || !activeDestination) return;
    setActionError(null);
    try {
      await sendReaction(
        roomCode,
        myRole,
        activeDestination.destination.id,
        reaction
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to save reaction.'
      );
    }
  };

  const handleLeaveRoom = async () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (roomCode) {
      try {
        await leaveRoom(roomCode);
      } catch {
        // Ignore leave errors when resetting local state
      }
    }
    setRoomCode(null);
    setMyRole(null);
    setRoomState(null);
    setMyPrefs(null);
    setMyReady(false);
    setPartnerLeftNotice(false);
    setSurpriseMessage(null);
    setMatchBanner(null);
    setShowReportModal(false);
    setAiExplanations({});
    setActionError(null);
    hadPartnerRef.current = false;
    autoAdvancedRef.current = false;
    setStep('preferences');
  };

  const handleCopy = async (kind: 'code' | 'link') => {
    if (!roomCode) return;
    const text =
      kind === 'code'
        ? roomCode
        : `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  };

  const persistPrefsNow = async (nextPrefs: Preferences, nextReady: boolean) => {
    if (!roomCode || !myRole) return;
    setActionError(null);
    try {
      await savePreferences(roomCode, myRole, nextPrefs, { isReady: nextReady });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to sync preferences.'
      );
    }
  };

  const handleMyPrefsChange = (updated: Preferences) => {
    setMyPrefs(updated);
    setSurpriseMessage(null);
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void persistPrefsNow(updated, myReady);
    }, 220);
  };

  const handleToggleReady = async (ready: boolean) => {
    if (!myPrefs) return;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setMyReady(ready);
    await persistPrefsNow(myPrefs, ready);
  };

  const handleScoringModeChange = async (mode: ScoringMode) => {
    if (!roomCode) return;
    setActionError(null);
    try {
      await saveScoringMode(roomCode, mode);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to update blend mode.'
      );
    }
  };

  const handleSelectDestination = async (destinationId: string) => {
    if (!roomCode || !prefsA || !prefsB) return;
    setSurpriseMessage(null);
    setActionError(null);
    const found = scoredResults.find((r) => r.destination.id === destinationId);
    try {
      await saveChosenDestination(roomCode, destinationId);
      if (found) {
        const nextPlan = buildItinerary(
          found.destination,
          prefsA,
          prefsB,
          tripLength
        );
        await saveItinerary(roomCode, nextPlan, destinationId);
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to save destination.'
      );
    }
  };

  const handleSurpriseUs = async () => {
    if (top5.length === 0) return;
    const chosenId = roomState?.chosenDestinationId ?? null;
    const pool =
      top5.length > 1
        ? top5.filter((item) => item.destination.id !== chosenId)
        : top5;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    await handleSelectDestination(pick.destination.id);
    const rank =
      scoredResults.findIndex(
        (r) => r.destination.id === pick.destination.id
      ) + 1;
    setSurpriseMessage(
      `Surprise pick (#${rank} in Top 5): ${pick.destination.name}, ${pick.destination.country}!`
    );
  };

  const handleItineraryChange = async (updated: ItineraryDay[]) => {
    if (!roomCode) return;
    setActionError(null);
    setRoomState((prev) => (prev ? { ...prev, itinerary: updated } : prev));
    try {
      await saveItinerary(
        roomCode,
        updated,
        activeDestination?.destination.id ?? null
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to sync itinerary.'
      );
    }
  };

  const handleRegenerateItinerary = async () => {
    if (!activeDestination || !prefsA || !prefsB) return;
    const fresh = buildItinerary(
      activeDestination.destination,
      prefsA,
      prefsB,
      tripLength
    );
    await handleItineraryChange(fresh);
  };

  const nameA = prefsA?.name.trim() || 'Person A';
  const nameB = prefsB?.name.trim() || 'Person B';

  const mySections = useMemo(
    () => computeSectionProgress(myPrefs),
    [myPrefs]
  );
  const partnerSections = useMemo(() => {
    if (!roomState || !partnerRole) return computeSectionProgress(null);
    return partnerRole === 'A' ? roomState.sectionsA : roomState.sectionsB;
  }, [roomState, partnerRole]);
  const partnerReady =
    partnerRole === 'A'
      ? Boolean(roomState?.readyA)
      : Boolean(roomState?.readyB);

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F8F9FB] px-4 text-slate-700">
        <Loader2 className="h-8 w-8 animate-spin text-[#0F9D8A]" />
        <p className="text-sm font-light">Loading Dream Trip Blender...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FB] px-4">
        <div className="max-w-md rounded-[28px] border border-rose-200 bg-white p-6 text-center shadow-sm">
          <AlertCircle className="mx-auto mb-3 h-8 w-8 text-rose-600" />
          <h1 className="text-base font-bold text-slate-900">
            Could not load trip planner
          </h1>
          <p className="mt-1 text-xs text-slate-600">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadInitialCatalog()}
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
    <div id="top" className="min-h-screen bg-[#F8F9FB] text-[#0E1A14]">
      {/* 1. HERO SHOWCASE */}
      <HeroShowcase
        topDestination={top3[0] ?? null}
        nameA={nameA}
        nameB={nameB}
        tripLength={tripLength}
        statusBadge={
          roomCode
            ? `${roomCode} · Person ${myRole}`
            : `Traveler: ${myDisplayName}`
        }
        onStartBlending={jumpToWizard}
      />

      {/* 2. HOW IT WORKS */}
      <HowItWorksSection onJumpToStep={jumpToWizard} />

      {/* 3. THE BLENDER WORKSPACE */}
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
          {/* Editorial Heading */}
          <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2.5 rounded-full bg-[#0E1A14] px-4 py-2 text-[13px] font-medium text-white shadow-xs">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0F9D8A] ring-4 ring-[#0F9D8A]/25" />
                {roomCode ? `Live Room · ${roomCode}` : 'The Blender · Connect & Plan'}
              </div>
              <h2 className="mt-5 text-[clamp(2.5rem,5vw,4.25rem)] font-extralight leading-[1.04] tracking-[-0.035em] text-[#0E1A14]">
                Two profiles in,
                <span className="block pl-4 italic text-[#8A978F] sm:pl-14">
                  one fair trip out.
                </span>
              </h2>
            </div>

            <div className="rounded-full border border-white/80 bg-white/80 px-4 py-2 text-xs font-medium text-[#4A5A52] shadow-xs backdrop-blur-md">
              Signed in anonymously as{' '}
              <strong className="font-semibold text-[#0E1A14]">
                {myDisplayName}
              </strong>
            </div>
          </div>

          {/* ==================== LOBBY VIEW ==================== */}
          {!roomCode || !myRole || !myPrefs ? (
            <div className="space-y-6">
              {!isSupabaseConfigured() && (
                <div className="flex items-start gap-2 rounded-[22px] border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>
                    Supabase is not configured in this build (
                    <code className="font-mono">VITE_SUPABASE_URL</code> /{' '}
                    <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>{' '}
                    missing). Rooms will only work inside this single browser
                    tab until those env vars are added and redeployed.
                  </span>
                </div>
              )}

              {lobbyError && (
                <div className="flex items-center gap-2 rounded-[22px] border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{lobbyError}</span>
                </div>
              )}

              {isSearchingMatch ? (
                <QuickMatchSearch
                  mode={matchMode}
                  elapsedSeconds={searchElapsed}
                  timedOut={searchTimedOut}
                  onCancel={() => void handleCancelQuickMatch()}
                  onRetry={() => void handleStartQuickMatch(true)}
                  onCreatePrivateRoom={() =>
                    void handleCreatePrivateFromSearch()
                  }
                />
              ) : (
                <div className="space-y-6">
                  {/* Segmented Switcher: Private Room Code vs Quick Match Partner */}
                  <div className="mx-auto flex max-w-md rounded-full border border-white/80 bg-white/85 p-1.5 shadow-sm backdrop-blur-md">
                    <button
                      type="button"
                      onClick={() => setLobbyMode('private')}
                      className={`dtb-spring flex-1 rounded-full px-4 py-2 text-xs font-semibold ${
                        lobbyMode === 'private'
                          ? 'bg-[#0E1A14] text-white shadow-xs'
                          : 'text-[#4A5A52] hover:text-[#0E1A14]'
                      }`}
                    >
                      Private Room Code
                    </button>
                    <button
                      type="button"
                      onClick={() => setLobbyMode('quick')}
                      className={`dtb-spring flex-1 rounded-full px-4 py-2 text-xs font-semibold ${
                        lobbyMode === 'quick'
                          ? 'bg-[#0F9D8A] text-white shadow-xs'
                          : 'text-[#4A5A52] hover:text-[#0E1A14]'
                      }`}
                    >
                      Quick Match Partner
                    </button>
                  </div>

                  {lobbyMode === 'private' ? (
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                      {/* Create Trip */}
                      <section className="dtb-glass-a flex flex-col justify-between rounded-[32px] p-7">
                        <div>
                          <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#EEF4D8] text-[#2F4A1E]">
                            <PlusCircle className="h-5 w-5" />
                          </div>
                          <h3 className="text-xl font-medium tracking-tight text-[#0E1A14]">
                            Start a New Trip Room
                          </h3>
                          <p className="mt-2 text-xs font-light leading-relaxed text-[#4A5A52]">
                            Create a private room with an unguessable code and
                            share it with your travel partner. Both devices stay
                            synced in real time.
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={lobbyActionLoading !== null}
                          onClick={() => void handleCreateTrip()}
                          className="dtb-btn-shine mt-7 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#047857] px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F9D8A] disabled:opacity-60"
                        >
                          {lobbyActionLoading === 'create' ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Creating room...
                            </>
                          ) : (
                            <>
                              Create trip
                              <ArrowRight className="h-4 w-4" />
                            </>
                          )}
                        </button>
                      </section>

                      {/* Join Trip */}
                      <section className="dtb-glass-b flex flex-col justify-between rounded-[32px] p-7">
                        <form
                          onSubmit={(e) => void handleJoinTrip(e)}
                          className="flex h-full flex-col justify-between"
                        >
                          <div>
                            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#FFE6DF] text-[#8E2A1C]">
                              <Users className="h-5 w-5" />
                            </div>
                            <h3 className="text-xl font-medium tracking-tight text-[#0E1A14]">
                              Join Partner’s Trip
                            </h3>
                            <p className="mt-2 text-xs font-light leading-relaxed text-[#4A5A52]">
                              Enter the room code shared by your partner (for
                              example{' '}
                              <span className="font-mono font-semibold text-[#0E1A14]">
                                TRIP-48K2P9
                              </span>
                              ) to enter your preferences privately.
                            </p>

                            <label
                              htmlFor="room-code-input"
                              className="mt-5 mb-1.5 block text-[13px] font-semibold text-[#0E1A14]"
                            >
                              Room Code
                            </label>
                            <input
                              id="room-code-input"
                              type="text"
                              value={joinCodeInput}
                              onChange={(e) =>
                                setJoinCodeInput(e.target.value.toUpperCase())
                              }
                              placeholder="TRIP-XXXXXX"
                              className="w-full rounded-2xl border border-[#DCE4DF] bg-white px-4 py-3 font-mono text-sm font-bold uppercase tracking-wider text-[#0E1A14] outline-none transition focus:border-[#D64632] focus:ring-2 focus:ring-[#D64632]/15"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={
                              lobbyActionLoading !== null ||
                              !joinCodeInput.trim()
                            }
                            className="dtb-btn-shine mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0E1A14] px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#D64632] disabled:cursor-not-allowed disabled:opacity-55"
                          >
                            {lobbyActionLoading === 'join' ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Joining room...
                              </>
                            ) : (
                              <>
                                Join trip
                                <ArrowRight className="h-4 w-4" />
                              </>
                            )}
                          </button>
                        </form>
                      </section>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <section className="dtb-glass-blend rounded-[30px] p-6">
                        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                          <div>
                            <div className="flex items-center gap-2">
                              <Shuffle className="h-4 w-4 text-[#0F9D8A]" />
                              <h3 className="text-lg font-medium text-[#0E1A14]">
                                Quick Match Random Pairing
                              </h3>
                            </div>
                            <p className="mt-0.5 text-xs font-light text-[#4A5A52]">
                              Fill in your travel tastes below and pair with
                              another waiting traveller anonymously (preset
                              reactions only).
                            </p>
                          </div>

                          <div className="inline-flex rounded-full border border-[#DCE4DF] bg-white p-1">
                            <button
                              type="button"
                              onClick={() => setMatchMode('similar')}
                              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                                matchMode === 'similar'
                                  ? 'bg-[#047857] text-white shadow-xs'
                                  : 'text-[#4A5A52] hover:text-[#0E1A14]'
                              }`}
                            >
                              Match with similar tastes
                            </button>
                            <button
                              type="button"
                              onClick={() => setMatchMode('opposite')}
                              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                                matchMode === 'opposite'
                                  ? 'bg-[#D64632] text-white shadow-xs'
                                  : 'text-[#4A5A52] hover:text-[#0E1A14]'
                              }`}
                            >
                              Match with opposite tastes
                            </button>
                          </div>
                        </div>

                        <div className="mt-5 flex justify-end">
                          <button
                            type="button"
                            onClick={() => void handleStartQuickMatch(true)}
                            className="dtb-btn-shine inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0E1A14] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F9D8A] sm:w-auto"
                          >
                            <Shuffle className="h-4 w-4" />
                            Find a travel partner
                          </button>
                        </div>
                      </section>

                      <PreferencePanel
                        role="A"
                        preferences={quickPrefs}
                        allowNoteInput={false}
                        onChange={(updated) =>
                          setQuickPrefs({ ...updated, name: myDisplayName })
                        }
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* ==================== ROOM VIEW ==================== */
            <div className="space-y-6">
              {/* Room Controls & Live Sync Bar */}
              <div className="dtb-glass-blend flex flex-wrap items-center justify-between gap-3 rounded-[28px] p-4 sm:px-6">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-full bg-[#0E1A14] px-3.5 py-1.5 text-xs font-semibold text-white">
                    Person {myRole} · {myDisplayName}
                  </span>

                  <div className="flex items-center gap-1 rounded-full border border-[#DCE4DF] bg-white px-3 py-1 text-xs font-bold text-[#0E1A14]">
                    <span className="font-mono tracking-wider">{roomCode}</span>
                    <button
                      type="button"
                      title="Copy room code"
                      onClick={() => void handleCopy('code')}
                      className="rounded-full p-1 text-[#4A5A52] hover:bg-[#F6F7F2] hover:text-[#0E1A14]"
                    >
                      {copiedType === 'code' ? (
                        <Check className="h-3.5 w-3.5 text-[#047857]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      title="Copy invite link"
                      onClick={() => void handleCopy('link')}
                      className="rounded-full p-1 text-[#4A5A52] hover:bg-[#F6F7F2] hover:text-[#0E1A14]"
                    >
                      {copiedType === 'link' ? (
                        <Check className="h-3.5 w-3.5 text-[#047857]" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                      syncStatus === 'connected'
                        ? 'bg-[#DDF5F0] text-[#047857]'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {syncStatus === 'connected' ? (
                      <>
                        <Wifi className="h-3.5 w-3.5" />
                        Live sync
                      </>
                    ) : (
                      <>
                        <WifiOff className="h-3.5 w-3.5 animate-pulse" />
                        Reconnecting...
                      </>
                    )}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowReportModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Report
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLeaveRoom()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#CFD9D3] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0E1A14] transition hover:border-[#0E1A14]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Leave trip
                  </button>
                </div>
              </div>

              {/* 3-Step Frosted Stepper */}
              <Stepper
                currentStep={step}
                onStepChange={setStep}
                hasResults={bothReady}
                hasChosenDestination={bothReady && activeDestination !== null}
              />

              {/* Alerts */}
              {syncStatus !== 'connected' && (
                <div className="flex items-center gap-2 rounded-[22px] border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
                  <WifiOff className="h-4 w-4 shrink-0" />
                  <span>
                    Connection interrupted — automatically reconnecting and
                    syncing latest room changes...
                  </span>
                </div>
              )}

              {partnerLeftNotice && !partnerParticipant && (
                <div className="flex items-center justify-between gap-3 rounded-[22px] border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
                  <span>
                    Your travel partner left the room. Share code{' '}
                    <span className="font-mono underline">{roomCode}</span> if
                    they need to rejoin.
                  </span>
                </div>
              )}

              {actionError && (
                <div className="flex items-center gap-2 rounded-[22px] border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              {matchBanner && (
                <div className="flex items-center justify-between gap-2 rounded-[22px] border border-[#B3E8DE] bg-[#EFFCF9] px-4 py-3 text-xs font-semibold text-[#047857]">
                  <span className="inline-flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#0F9D8A]" />
                    {matchBanner}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMatchBanner(null)}
                    className="text-[11px] underline opacity-75 hover:opacity-100"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* STEP 1: PRIVATE PREFERENCES + PARTNER PROGRESS */}
              {step === 'preferences' && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-7">
                    <PreferencePanel
                      role={myRole}
                      preferences={myPrefs}
                      onChange={handleMyPrefsChange}
                    />
                  </div>

                  <aside className="space-y-4 lg:col-span-5">
                    <section className="dtb-glass-blend rounded-[32px] p-6 sm:p-7">
                      <div className="mb-4 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#DDF5F0] text-[#047857]">
                            <Users className="h-4 w-4" />
                          </span>
                          <div>
                            <h3 className="text-base font-semibold text-[#0E1A14]">
                              Room Progress
                            </h3>
                            <p className="text-xs text-[#4A5A52]">
                              Answers stay private until both lock in
                            </p>
                          </div>
                        </div>
                        <Lock className="h-4 w-4 text-[#8A978F]" />
                      </div>

                      <div
                        className={`mb-5 rounded-2xl border p-3.5 text-xs ${
                          partnerParticipant
                            ? 'border-[#B3E8DE] bg-[#EFFCF9] text-[#047857]'
                            : 'border-[#DCE4DF] bg-white/80 text-[#4A5A52]'
                        }`}
                      >
                        {partnerParticipant ? (
                          <div className="flex items-center justify-between gap-2 font-semibold">
                            <span>
                              Partner joined: {partnerParticipant.displayName}{' '}
                              (Person {partnerRole})
                            </span>
                            <span className="rounded-full bg-[#047857] px-2.5 py-0.5 text-[10px] text-white">
                              Online
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 font-semibold text-[#0E1A14]">
                              <Clock className="h-3.5 w-3.5 text-[#D64632]" />
                              Waiting for your partner to join...
                            </div>
                            <p className="text-[11px] text-[#4A5A52]">
                              Share code{' '}
                              <span className="font-mono font-bold text-[#0E1A14]">
                                {roomCode}
                              </span>{' '}
                              or copy the invite link above.
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-[#0E1A14]">
                          <div>
                            You (Person {myRole})
                            <span className="ml-1.5 text-[10px] text-[#047857]">
                              {myReady ? '• Locked' : '• Editing'}
                            </span>
                          </div>
                          <div>
                            Partner (Person {partnerRole})
                            <span className="ml-1.5 text-[10px] text-[#D64632]">
                              {partnerParticipant
                                ? partnerReady
                                  ? '• Locked'
                                  : '• Editing'
                                : '• Not joined'}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-2">
                          {SECTION_LABELS.map((sec) => {
                            const mineDone = mySections[sec.key];
                            const partnerDone =
                              Boolean(partnerParticipant) &&
                              partnerSections[sec.key];
                            return (
                              <div
                                key={sec.key}
                                className="grid grid-cols-2 items-center gap-2 rounded-2xl bg-white/85 px-3.5 py-2.5 text-xs"
                              >
                                <div className="flex items-center gap-1.5">
                                  <CheckCircle2
                                    className={`h-3.5 w-3.5 shrink-0 ${
                                      mineDone
                                        ? 'text-[#047857]'
                                        : 'text-slate-300'
                                    }`}
                                  />
                                  <span
                                    className={
                                      mineDone
                                        ? 'font-medium text-[#0E1A14]'
                                        : 'text-[#8A978F]'
                                    }
                                  >
                                    {sec.label}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <CheckCircle2
                                    className={`h-3.5 w-3.5 shrink-0 ${
                                      partnerDone
                                        ? 'text-[#047857]'
                                        : 'text-slate-300'
                                    }`}
                                  />
                                  <span
                                    className={
                                      partnerDone
                                        ? 'font-medium text-[#0E1A14]'
                                        : 'text-[#8A978F]'
                                    }
                                  >
                                    {sec.label}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="mt-6 space-y-2">
                        {!myReady ? (
                          <button
                            type="button"
                            onClick={() => void handleToggleReady(true)}
                            className="dtb-btn-shine inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0E1A14] px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F9D8A]"
                          >
                            Lock in my preferences
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        ) : (
                          <div className="space-y-2.5">
                            <div className="rounded-2xl border border-[#B3E8DE] bg-[#EFFCF9] px-3.5 py-2.5 text-center text-xs font-semibold text-[#047857]">
                              {bothReady
                                ? 'Both travellers locked in! Results are ready.'
                                : 'Locked in! Waiting for your partner to lock in...'}
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => void handleToggleReady(false)}
                                className="flex-1 rounded-full border border-[#CFD9D3] bg-white px-3 py-2 text-xs font-semibold text-[#0E1A14] hover:border-[#0E1A14]"
                              >
                                Unlock to edit
                              </button>
                              {bothReady && (
                                <button
                                  type="button"
                                  onClick={() => setStep('results')}
                                  className="flex-1 rounded-full bg-[#047857] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0F9D8A]"
                                >
                                  View Results →
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </section>
                  </aside>
                </div>
              )}

              {/* STEP 2: RESULTS */}
              {step === 'results' && bothReady && prefsA && prefsB && (
                <div className="space-y-6">
                  <div className="flex flex-col justify-between gap-3 rounded-[28px] border border-slate-200/80 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2 text-xs font-semibold text-slate-600">
                        <SlidersHorizontal className="h-3.5 w-3.5 text-[#0F9D8A]" />
                        Blend mode:
                      </span>
                      <div className="inline-flex rounded-full bg-[#F8F9FB] p-1">
                        <button
                          type="button"
                          onClick={() =>
                            void handleScoringModeChange('average')
                          }
                          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                            scoringMode === 'average'
                              ? 'bg-[#047857] text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Average happiness
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleScoringModeChange('no_one_unhappy')
                          }
                          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                            scoringMode === 'no_one_unhappy'
                              ? 'bg-[#047857] text-white shadow-xs'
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
                        className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-slate-900"
                      >
                        Edit My Preferences
                      </button>
                      <button
                        type="button"
                        disabled={top5.length === 0}
                        onClick={() => void handleSurpriseUs()}
                        className="dtb-btn-shine inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0F9D8A] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Dice5 className="h-4 w-4" />
                        Surprise us (Top 5)
                      </button>
                    </div>
                  </div>

                  {surpriseMessage && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[24px] border border-[#0F9D8A]/30 bg-[#0F9D8A]/10 px-5 py-3.5 text-xs font-semibold text-[#047857]">
                      <span className="inline-flex items-center gap-2">
                        <Sparkles className="h-4 w-4" />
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
                      <AlertCircle className="mx-auto mb-3 h-10 w-10 text-rose-500" />
                      <h3 className="text-lg font-medium text-slate-900">
                        No destination fits both preferences
                      </h3>
                      <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                        Your combined &ldquo;Where to?&rdquo; and dealbreaker
                        choices excluded all {destinations.length} destinations.
                        Try relaxing one of these:
                      </p>
                      <ul className="mx-auto mt-4 max-w-md space-y-2 text-left text-xs text-slate-700">
                        {relaxationHints.map((hint) => (
                          <li
                            key={hint}
                            className="rounded-2xl border border-slate-200 bg-[#F8F9FB] px-3.5 py-2.5 font-medium"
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
                        Adjust My Preferences
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                        {top3.map((item, idx) => (
                          <DestinationCard
                            key={item.destination.id}
                            item={item}
                            rank={idx + 1}
                            nameA={nameA}
                            nameB={nameB}
                            isSelected={
                              activeDestination?.destination.id ===
                              item.destination.id
                            }
                            aiExplanation={
                              aiExplanations[item.destination.id] ?? null
                            }
                            onSelect={() =>
                              void handleSelectDestination(item.destination.id)
                            }
                            onPlanItinerary={() => {
                              void handleSelectDestination(item.destination.id);
                              setStep('itinerary');
                            }}
                          />
                        ))}
                      </div>

                      {activeDestination && myRole && (
                        <ReactionBar
                          targetId={activeDestination.destination.id}
                          destinationName={activeDestination.destination.name}
                          myRole={myRole}
                          reactions={roomState?.reactions ?? []}
                          nameA={nameA}
                          nameB={nameB}
                          onReact={(reaction) => void handleReact(reaction)}
                        />
                      )}

                      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                        <ResultsMap
                          destinations={mapDestinations}
                          chosenDestinationId={
                            activeDestination?.destination.id ?? null
                          }
                          nameA={nameA}
                          nameB={nameB}
                          onSelectDestination={(id) =>
                            void handleSelectDestination(id)
                          }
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
              {step === 'itinerary' && bothReady && prefsA && prefsB && (
                <div className="space-y-6">
                  {!activeDestination ? (
                    <div className="rounded-[28px] border border-slate-200 bg-white p-8 text-center shadow-sm">
                      <p className="text-sm font-medium text-slate-700">
                        Choose a destination from Results first to build your
                        blended itinerary.
                      </p>
                      <button
                        type="button"
                        onClick={() => setStep('results')}
                        className="mt-4 rounded-full bg-[#047857] px-5 py-2.5 text-xs font-semibold text-white"
                      >
                        Back to Results
                      </button>
                    </div>
                  ) : (
                    <>
                      <ItineraryHeroBanner
                        activeDestination={activeDestination}
                        itinerary={activeItinerary}
                        tripLength={tripLength}
                        nameA={nameA}
                        nameB={nameB}
                        onChangeDestination={() => setStep('results')}
                      />

                      {myRole && (
                        <ReactionBar
                          targetId={activeDestination.destination.id}
                          destinationName={activeDestination.destination.name}
                          myRole={myRole}
                          reactions={roomState?.reactions ?? []}
                          nameA={nameA}
                          nameB={nameB}
                          onReact={(reaction) => void handleReact(reaction)}
                        />
                      )}

                      <ItineraryBoard
                        itinerary={activeItinerary}
                        nameA={nameA}
                        nameB={nameB}
                        onChange={(next) => void handleItineraryChange(next)}
                        onRegenerate={() => void handleRegenerateItinerary()}
                      />

                      {activeCostBreakdown && (
                        <>
                          <ItineraryExtras
                            activeDestination={activeDestination}
                            itinerary={activeItinerary}
                            tripLength={tripLength}
                            nameA={nameA}
                            nameB={nameB}
                            totalPerPersonCost={
                              activeCostBreakdown.totalPerPerson
                            }
                          />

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
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 4. FOOTER */}
      <FooterSection />

      {showReportModal && roomCode && (
        <ReportModal
          onClose={() => setShowReportModal(false)}
          onSubmit={(reason) => submitReport(roomCode, reason)}
          onLeaveAfterReport={handleLeaveRoom}
        />
      )}
    </div>
  );
}
