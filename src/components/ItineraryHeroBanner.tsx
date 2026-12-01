import {
  ArrowLeft,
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
  nameA: string;
  nameB: string;
  onChangeDestination: () => void;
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
  const offset =
    circumference - (Math.max(0, Math.min(100, value)) / 100) * circumference;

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
  nameA,
  nameB,
  onChangeDestination,
}: ItineraryHeroBannerProps) {
  const { destination, scoreA, scoreB, finalScore, explanation } =
    activeDestination;
  const media = getDestinationMedia(destination.id, destination.name);
  const balance = calculateItineraryBalance(itinerary);
  const allItems = itinerary.flatMap((d) => d.items);
  const activitiesCost = allItems.reduce((sum, item) => sum + item.cost, 0);
  const isInternational = destination.region === 'international';

  return (
    <div className="relative overflow-hidden rounded-[32px] border border-white/60 bg-[#0E1A14] text-white shadow-[0_26px_70px_-22px_rgba(14,26,20,0.45)]">
      <img
        src={media.imageUrl}
        alt={media.alt}
        className="absolute inset-0 h-full w-full object-cover object-center opacity-70"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 mix-blend-color"
        style={{
          background:
            'linear-gradient(125deg, #A9BD58 0%, #0F9D8A 55%, #047857 100%)',
        }}
      />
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="dtb-glass-dark inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold text-white">
              <Sparkles className="h-3.5 w-3.5 text-[#D8EE85]" />
              {tripLength}-Day Blended Itinerary
            </span>
            <span className="dtb-glass-dark inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium text-white/95">
              {isInternational ? (
                <>
                  <Globe2 className="h-3.5 w-3.5 text-[#7FD6C6]" />
                  International
                </>
              ) : (
                <>
                  <Home className="h-3.5 w-3.5 text-[#D8EE85]" />
                  Domestic
                </>
              )}
            </span>
          </div>

          <button
            type="button"
            onClick={onChangeDestination}
            className="dtb-glass-dark inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-medium text-white transition hover:bg-white hover:text-[#0E1A14]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Change Destination
          </button>
        </div>

        <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <h2 className="text-[clamp(2.25rem,4.5vw,3.5rem)] font-extralight leading-[1.03] tracking-[-0.03em] text-white">
              {destination.name},{' '}
              <span className="font-normal text-[#D8EE85]">
                {destination.country}
              </span>
            </h2>
            <p className="mt-3 text-[15px] font-light leading-relaxed text-white/90">
              {explanation}
            </p>
            {isInternational && destination.visa_note && (
              <p className="mt-2.5 inline-flex items-center gap-2 rounded-full bg-black/30 px-3.5 py-1.5 text-[12px] text-white/90 backdrop-blur-md">
                <FileText className="h-3.5 w-3.5 shrink-0 text-[#7FD6C6]" />
                {destination.visa_note}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-5 sm:gap-6">
            <ScoreRing
              label={nameA}
              value={scoreA}
              strokeColor="#C5DB6B"
              trackColor="rgba(197, 219, 107, 0.25)"
            />
            <ScoreRing
              label="Blend"
              value={finalScore}
              strokeColor="#3EBCA7"
              trackColor="rgba(62, 188, 167, 0.28)"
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

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4 text-[13px] text-white/90">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              <strong className="font-semibold text-white">{balance.total}</strong>{' '}
              activities
            </span>
            <span className="text-white/40">·</span>
            <span>
              <strong className="font-semibold text-[#D8EE85]">
                {balance.percentA}%
              </strong>{' '}
              {nameA}
            </span>
            <span className="text-white/40">·</span>
            <span>
              <strong className="font-semibold text-[#7FD6C6]">
                {balance.percentShared}%
              </strong>{' '}
              Shared
            </span>
            <span className="text-white/40">·</span>
            <span>
              <strong className="font-semibold text-[#FFC5B5]">
                {balance.percentB}%
              </strong>{' '}
              {nameB}
            </span>
          </div>
          <span className="text-[12px] text-white/80">
            Activities est.:{' '}
            <strong className="font-semibold text-white">
              {formatINR(activitiesCost)}
            </strong>
            /person
          </span>
        </div>
      </div>
    </div>
  );
}
