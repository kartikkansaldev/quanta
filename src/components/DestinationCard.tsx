import {
  CheckCircle2,
  FileText,
  Globe2,
  Home,
  Plane,
  Scale,
  Sparkles,
  Sun,
} from 'lucide-react';
import { getDestinationMedia } from '../data/destinationMedia';
import { formatINR } from '../lib/currency';
import type { ScoredDestination } from '../types';

interface DestinationCardProps {
  item: ScoredDestination;
  rank: number;
  nameA: string;
  nameB: string;
  isSelected: boolean;
  onSelect: () => void;
  onPlanItinerary: () => void;
}

export function DestinationCard({
  item,
  rank,
  nameA,
  nameB,
  isSelected,
  onSelect,
  onPlanItinerary,
}: DestinationCardProps) {
  const {
    destination,
    scoreA,
    scoreB,
    finalScore,
    fairness,
    explanation,
    costEstimate,
  } = item;
  const isInternational = destination.region === 'international';
  const media = getDestinationMedia(destination.id, destination.name);

  return (
    <article
      onClick={onSelect}
      className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-[28px] border bg-white transition-all duration-300 ${
        isSelected
          ? 'border-[#0F9D8A] shadow-[0_20px_48px_-16px_rgba(15,157,138,0.28)] ring-2 ring-[#0F9D8A]/25'
          : 'border-slate-200/80 shadow-[0_12px_32px_-16px_rgba(15,23,42,0.08)] hover:-translate-y-0.5 hover:border-[#0F9D8A]/50'
      }`}
    >
      <div>
        {/* Duotone Unsplash Photo Header */}
        <div className="relative h-48 overflow-hidden bg-slate-900">
          <img
            src={media.imageUrl}
            alt={media.alt}
            className="dtb-duotone-card h-full w-full object-cover group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
          {/* Subtle olive-teal duotone tint */}
          <div
            className="pointer-events-none absolute inset-0 opacity-25 mix-blend-color"
            style={{
              background:
                'linear-gradient(125deg, #A9BD58 0%, #0F9D8A 100%)',
            }}
          />

          {/* Top Floating Glass Chips */}
          <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between gap-2">
            <span
              className={`dtb-glass-dark inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium text-white`}
            >
              <Sparkles className="h-3 w-3 text-[#D8EE85]" />
              {rank === 1 ? 'Best of Both Worlds' : `Rank #${rank}`}
            </span>

            <span className="rounded-full bg-[#0F9D8A] px-3 py-1 text-xs font-bold text-white shadow-sm">
              {finalScore}% Blend
            </span>
          </div>

          {/* Bottom Title Overlay */}
          <div className="absolute inset-x-4 bottom-3.5 text-white">
            <h3 className="text-xl font-semibold tracking-tight">
              {destination.name}
            </h3>
            <p className="text-xs font-light text-white/90">
              {destination.country} · {costEstimate.tripDays}{' '}
              {costEstimate.tripDays === 1 ? 'day' : 'days'} ·{' '}
              {costEstimate.tripNights}{' '}
              {costEstimate.tripNights === 1 ? 'night' : 'nights'}
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="p-5">
          {/* Region, climate & vibe pills */}
          <div className="mb-4 flex flex-wrap gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                isInternational
                  ? 'bg-slate-900/6 text-slate-700'
                  : 'bg-[#047857]/10 text-[#047857]'
              }`}
            >
              {isInternational ? (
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
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F8F9FB] px-2.5 py-0.5 text-[11px] font-medium capitalize text-slate-700">
              <Sun className="h-3 w-3 text-[#0F9D8A]" />
              {destination.climate}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F8F9FB] px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
              <Plane className="h-3 w-3 text-slate-500" />
              {destination.flight_hours}h flight
            </span>
            {destination.vibes.slice(0, 3).map((v) => (
              <span
                key={v}
                className="rounded-full bg-[#0F9D8A]/10 px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#047857]"
              >
                {v}
              </span>
            ))}
          </div>

          {/* A, B, and Fairness Meters */}
          <div className="mb-4 space-y-2.5 rounded-[22px] bg-[#F8F9FB] p-3.5">
            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold">
                <span className="text-[#047857]">{nameA} (Traveller A)</span>
                <span className="text-slate-900">{scoreA}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className="h-full rounded-full bg-[#047857] transition-all"
                  style={{ width: `${scoreA}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold">
                <span className="text-[#C84333]">{nameB} (Traveller B)</span>
                <span className="text-slate-900">{scoreB}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className="h-full rounded-full bg-[#D94E3F] transition-all"
                  style={{ width: `${scoreB}%` }}
                />
              </div>
            </div>

            <div className="pt-1">
              <div className="mb-1 flex items-center justify-between text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1 font-medium">
                  <Scale className="h-3 w-3 text-[#0F9D8A]" />
                  Fairness balance
                </span>
                <span className="font-bold text-slate-900">{fairness}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className="h-full rounded-full bg-[#0F9D8A] transition-all"
                  style={{ width: `${fairness}%` }}
                />
              </div>
            </div>
          </div>

          {/* Explanation */}
          <p className="mb-3 text-xs font-light leading-relaxed text-slate-600">
            {explanation}
          </p>

          {isInternational && destination.visa_note && (
            <div className="mb-2 flex items-start gap-1.5 rounded-2xl border border-slate-200 bg-[#F8F9FB] px-3 py-2 text-[11px] leading-snug text-slate-700">
              <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F9D8A]" />
              <span>{destination.visa_note}</span>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-5 py-4">
        <div>
          <div className="text-[11px] text-slate-500">Est. / person</div>
          <div className="text-sm font-bold text-slate-900">
            {formatINR(costEstimate.totalPerPerson)}
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPlanItinerary();
          }}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
            isSelected
              ? 'bg-[#0F9D8A] text-white hover:bg-[#047857]'
              : 'bg-slate-950 text-white hover:bg-[#0F9D8A]'
          }`}
        >
          {isSelected ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Open Itinerary
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              Choose &amp; Plan
            </>
          )}
        </button>
      </div>
    </article>
  );
}
