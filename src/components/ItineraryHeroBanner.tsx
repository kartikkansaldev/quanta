import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Globe2,
  Home,
  Sparkles,
} from 'lucide-react';
import { getDestinationMedia } from '../data/destinationMedia';
import { formatINR } from '../lib/currency';
import { calculateItineraryBalance } from '../lib/itinerary';
import type { ItineraryDay, ScoredDestination, TripLength } from '../types';

interface ItineraryHeroBannerProps {
  activeDestination: ScoredDestination;
  itinerary: ItineraryDay[];
  tripLength: TripLength;
  tripNights?: number;
  nameA: string;
  nameB: string;
  onChangeDestination: () => void;
  onContinueToMapCost: () => void;
}

interface ScoreRingProps {
  label: string;
  value: number;
  strokeColor: string;
  trackColor: string;
  size?: 'sm' | 'lg';
}

function ScoreRing({
  label,
  value,
  strokeColor,
  trackColor,
  size = 'sm',
}: ScoreRingProps) {
  const isLarge = size === 'lg';
  const dim = isLarge ? 86 : 72;
  const r = isLarge ? 35 : 29;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (Math.max(0, Math.min(100, value)) / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div
        className="relative flex items-center justify-center"
        style={{ width: dim, height: dim }}
      >
        <svg
          width={dim}
          height={dim}
          viewBox={`0 0 ${dim} ${dim}`}
          className="-rotate-90"
          aria-hidden="true"
        >
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={r}
            fill="rgba(14, 26, 20, 0.35)"
            stroke={trackColor}
            strokeWidth={isLarge ? 5.5 : 4.5}
          />
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth={isLarge ? 5.5 : 4.5}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
          <span
            className={`font-semibold leading-none ${
              isLarge ? 'text-[18px]' : 'text-[15px]'
            }`}
          >
            {value}%
          </span>
        </div>
      </div>
      <span className="mt-1.5 text-[12px] font-medium text-white/95">
        {label}
      </span>
    </div>
  );
}

export function ItineraryHeroBanner({
  activeDestination,
  itinerary,
  tripLength,
  tripNights,
  nameA,
  nameB,
  onChangeDestination,
  onContinueToMapCost,
}: ItineraryHeroBannerProps) {
  const { destination, scoreA, scoreB, finalScore, explanation } =
    activeDestination;
  const nights =
    typeof tripNights === 'number'
      ? tripNights
      : Math.max(0, tripLength - 1);
  const media = getDestinationMedia(destination.id, destination.name);
  const balance = calculateItineraryBalance(itinerary);
  const allItems = itinerary.flatMap((d) => d.items);
  const activitiesCost = allItems.reduce((sum, item) => sum + item.cost, 0);
  const isInternational = destination.region === 'international';

  return (
    <div className="relative overflow-hidden rounded-[32px] border border-white/60 bg-[#0E1A14] text-white shadow-[0_26px_70px_-22px_rgba(14,26,20,0.45)]">
      {/* Duotone Landscape Background Image */}
      <img
        src={media.imageUrl}
        alt={media.alt}
        className="absolute inset-0 h-full w-full object-cover object-center opacity-70"
      />
      {/* Lime-to-Teal Duotone Overlay matching main hero */}
      <div
        aria-hidden="true"
        className="absolute inset-0 mix-blend-color"
        style={{
          background:
            'linear-gradient(125deg, #A9BD58 0%, #0F9D8A 55%, #047857 100%)',
        }}
      />
      {/* Deep legibility gradient & subtle halftone grain */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(105deg, rgba(14,26,20,0.82) 0%, rgba(14,26,20,0.52) 55%, rgba(4,42,34,0.78) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="dtb-halftone-grain pointer-events-none absolute inset-0 opacity-35 mix-blend-overlay"
      />

      <div className="relative z-10 flex flex-col justify-between gap-7 p-6 sm:p-9 lg:p-10">
        {/* Top Row: Pills + Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="dtb-glass-dark inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold text-white">
              <Sparkles className="h-3.5 w-3.5 text-[#D8EE85]" />
              Best of Both Worlds
            </span>
            <span className="dtb-glass-dark rounded-full px-3.5 py-1.5 text-[12px] font-medium text-white">
              {tripLength} {tripLength === 1 ? 'day' : 'days'} · {nights}{' '}
              {nights === 1 ? 'night' : 'nights'}
            </span>
            <span className="dtb-glass-dark inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium text-white">
              {isInternational ? (
                <>
                  <Globe2 className="h-3.5 w-3.5 text-[#7FD6C6]" />
                  International
                </>
              ) : (
                <>
                  <Home className="h-3.5 w-3.5 text-[#C5DB6B]" />
                  Domestic
                </>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onChangeDestination}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/35 bg-white/12 px-4 py-2 text-[13px] font-semibold text-white backdrop-blur-md transition hover:bg-white/22"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Change Destination
            </button>
            <button
              type="button"
              onClick={onContinueToMapCost}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0E1A14] px-5 py-2 text-[13px] font-semibold text-white shadow-[0_10px_28px_-6px_rgba(15,157,138,0.7),0_0_0_2px_rgba(15,157,138,0.45)] transition hover:bg-[#047857]"
            >
              Map &amp; Cost
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Middle Row: Giant Thin Title + Three Circular Score Rings */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <h3 className="text-[clamp(2.35rem,5.2vw,4rem)] font-extralight leading-[0.95] tracking-[-0.035em] text-white">
              {destination.name},{' '}
              <span className="text-white/80">{destination.country}</span>
            </h3>
            <p className="mt-3 text-[15px] font-light leading-relaxed text-white/90">
              {explanation}
            </p>
            {isInternational && destination.visa_note && (
              <p className="mt-2.5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/25 px-3.5 py-1 text-[12px] text-white/90 backdrop-blur-sm">
                <FileText className="h-3.5 w-3.5 shrink-0 text-[#7FD6C6]" />
                {destination.visa_note}
              </p>
            )}
          </div>

          {/* 3 Circular Score Rings: A (Lime) - Blended (Teal) - B (Coral) */}
          <div className="flex items-center gap-4 self-start rounded-[26px] border border-white/20 bg-black/25 px-5 py-3.5 backdrop-blur-md lg:self-end">
            <ScoreRing
              label={nameA}
              value={scoreA}
              strokeColor="#C5DB6B"
              trackColor="rgba(197, 219, 107, 0.25)"
            />
            <ScoreRing
              label="Blended"
              value={finalScore}
              strokeColor="#0F9D8A"
              trackColor="rgba(15, 157, 138, 0.28)"
              size="lg"
            />
            <ScoreRing
              label={nameB}
              value={scoreB}
              strokeColor="#FF9B85"
              trackColor="rgba(255, 155, 133, 0.25)"
            />
          </div>
        </div>

        {/* Bottom Stat Chips */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-white/15 pt-4">
          <span className="rounded-full bg-white/15 px-3.5 py-1.5 text-[13px] font-medium text-white backdrop-blur-sm">
            Activities est.:{' '}
            <strong className="font-semibold">
              {formatINR(activitiesCost)}
            </strong>
          </span>
          <span className="rounded-full bg-white/15 px-3.5 py-1.5 text-[13px] font-medium text-white backdrop-blur-sm">
            <strong className="font-semibold">{balance.total}</strong> planned
            activities
          </span>
          <span className="rounded-full bg-[#0F9D8A]/35 px-3.5 py-1.5 text-[13px] font-medium text-white backdrop-blur-sm">
            <strong className="font-semibold">{balance.countShared}</strong>{' '}
            shared moments
          </span>
        </div>
      </div>
    </div>
  );
}
