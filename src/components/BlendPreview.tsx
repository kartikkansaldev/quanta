import { ArrowRight, Sparkles } from 'lucide-react';
import { resolveDurationBlend } from '../lib/cost';
import { formatINR } from '../lib/currency';
import { formatDays, formatNights } from './TripDurationControl';
import type {
  Climate,
  Preferences,
  ScoredDestination,
  VibeTag,
} from '../types';

interface BlendPreviewProps {
  prefsA: Preferences;
  prefsB: Preferences;
  sharedClimates: Climate[];
  sharedVibes: VibeTag[];
  tripLength: number;
  eligibleCount: number;
  topMatch: ScoredDestination | null;
  relaxationHint?: string;
  onToggleFlexible: () => void;
  onFindTrip: () => void;
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function BlendPreview({
  prefsA,
  prefsB,
  sharedClimates,
  sharedVibes,
  eligibleCount,
  topMatch,
  relaxationHint,
  onToggleFlexible,
  onFindTrip,
}: BlendPreviewProps) {
  const budgetGap = Math.abs(prefsA.budget - prefsB.budget);
  const blend = resolveDurationBlend(prefsA, prefsB);
  const isFlexible = Boolean(prefsA.flexibleLength || prefsB.flexibleLength);
  const hasBigGap = blend.gap > 5;

  const alignmentPct = topMatch ? topMatch.finalScore : 0;
  const orbMidStop = Math.max(
    32,
    Math.min(68, 35 + Math.round(alignmentPct * 0.3))
  );

  const overlapChips: string[] = [];
  if (sharedVibes.length > 0) {
    overlapChips.push(
      `Both like: ${sharedVibes.slice(0, 2).map(capitalize).join(', ')}`
    );
  } else if (sharedClimates.length > 0) {
    overlapChips.push(
      `Shared climate: ${sharedClimates.map(capitalize).join(', ')}`
    );
  } else {
    overlapChips.push('Opposite styles blended');
  }
  overlapChips.push(`Budget gap: ${formatINR(budgetGap)}`);

  if (blend.daysA !== blend.daysB) {
    overlapChips.push(
      `Trip length: ${blend.daysA} vs ${blend.daysB} days → blended ${formatDays(blend.days)} · ${formatNights(blend.nights)}`
    );
  } else {
    overlapChips.push(
      `Trip length: ${formatDays(blend.days)} · ${formatNights(blend.nights)} (Shared ✓)`
    );
  }

  const nameA = prefsA.name.trim() || 'Traveller A';
  const nameB = prefsB.name.trim() || 'Traveller B';

  return (
    <>
      {/* Main Desktop & Tablet Blend Bridge Card */}
      <div className="relative pt-4">
        <div
          aria-hidden="true"
          className="pointer-events-none mx-auto hidden h-7 max-w-2xl items-center justify-between px-12 lg:flex"
        >
          <span
            className="h-full w-1/2 rounded-bl-3xl border-b-2 border-l-2"
            style={{ borderColor: 'var(--a-300)' }}
          />
          <span
            className="h-full w-1/2 rounded-br-3xl border-b-2 border-r-2"
            style={{ borderColor: 'var(--b-300)' }}
          />
        </div>

        <div className="dtb-glass-blend relative rounded-[30px] p-7 sm:p-9">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            {/* Left: Merging Orb + Live Compatibility Meter */}
            <div className="flex flex-1 items-center gap-5">
              <div className="relative shrink-0">
                <div
                  className="dtb-blend-orb flex h-16 w-16 items-center justify-center rounded-full text-white"
                  style={{
                    background: `linear-gradient(135deg, #8FA83A 0%, #0F9D8A ${orbMidStop}%, #F2644E 100%)`,
                  }}
                >
                  <Sparkles className="h-6 w-6 drop-shadow-xs" />
                </div>
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1 -left-1 h-4 w-4 rounded-full border-2 border-white bg-[#8FA83A]"
                />
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-white bg-[#F2644E]"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#0E1A14]">
                    Blend Preview · {nameA} + {nameB}
                  </span>
                  <span className="text-[28px] font-semibold leading-none tracking-tight text-[#047857] sm:text-[30px]">
                    {topMatch ? `${alignmentPct}% aligned` : 'No match yet'}
                  </span>
                </div>

                {/* Live compatibility bar */}
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#E3EBE7]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${alignmentPct}%`,
                      background:
                        'linear-gradient(90deg, #8FA83A 0%, #0F9D8A 55%, #047857 100%)',
                    }}
                  />
                </div>

                {/* Overlap Chips + Warnings + Flexible ±2 Toggle */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {overlapChips.map((chip) => (
                    <span
                      key={chip}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#B3E8DE] bg-[#DDF5F0] px-3 py-1 text-[12px] font-semibold text-[#047857]"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[#0F9D8A]" />
                      {chip}
                    </span>
                  ))}

                  <button
                    type="button"
                    role="switch"
                    aria-checked={isFlexible}
                    onClick={onToggleFlexible}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[12px] font-semibold transition ${
                      isFlexible
                        ? 'border-[#0F9D8A] bg-[#0F9D8A] text-white'
                        : 'border-[#CFD9D3] bg-white text-[#0E1A14] hover:border-[#0F9D8A]'
                    }`}
                  >
                    <span>Flexible by ±2 days</span>
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isFlexible ? 'bg-white' : 'bg-[#8A978F]'
                      }`}
                    />
                  </button>
                </div>

                {/* Flexible Window Explanation */}
                {isFlexible && (
                  <p className="mt-2 text-[12px] font-medium text-[#047857]">
                    Windows: {nameA} ({blend.windowA[0]}–{blend.windowA[1]}d) ·{' '}
                    {nameB} ({blend.windowB[0]}–{blend.windowB[1]}d) →{' '}
                    {blend.overlapWindow
                      ? `Used overlap (${blend.overlapWindow[0]}–${blend.overlapWindow[1]}d) = ${blend.days} days`
                      : `No overlap — fell back to average (${blend.days} days)`}
                  </p>
                )}

                {/* Amber Hints */}
                {(hasBigGap || blend.isLongTrip) && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {hasBigGap && (
                      <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[12px] font-semibold text-amber-900">
                        Big difference. We&apos;ll plan around the middle.
                      </span>
                    )}
                    {blend.isLongTrip && (
                      <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[12px] font-semibold text-amber-900">
                        Long trips work best with a base-and-explore plan.
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Instant Match Summary */}
            <div className="w-full rounded-[22px] border border-[#DDF5F0] bg-white/85 px-5 py-4 lg:w-72">
              {topMatch ? (
                <>
                  <div className="text-[12px] font-semibold text-[#047857]">
                    #1 Instant blend ({eligibleCount} spots)
                  </div>
                  <div className="mt-0.5 text-[18px] font-semibold text-[#0E1A14]">
                    {topMatch.destination.name}, {topMatch.destination.country}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[13px] text-[#4A5A52]">
                    {topMatch.explanation}
                  </p>
                </>
              ) : (
                <>
                  <div className="text-[13px] font-semibold text-[#8E2A1C]">
                    Filters excluded all spots
                  </div>
                  <p className="mt-1 text-[13px] text-[#4A5A52]">
                    {relaxationHint}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Full-width Lime -> Teal -> Coral Primary CTA with Shine Hover */}
          <button
            type="button"
            onClick={onFindTrip}
            className="dtb-btn-shine mt-6 flex w-full items-center justify-center gap-2.5 rounded-full px-6 py-4 text-[16px] font-semibold text-white shadow-[0_18px_40px_-14px_rgba(15,157,138,0.55)] transition hover:-translate-y-0.5"
            style={{
              background:
                'linear-gradient(90deg, #5F7A21 0%, #0F9D8A 48%, #D64632 100%)',
            }}
          >
            <span>Find Our Trip</span>
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Mobile Sticky Mini Blend Preview Bar */}
      <div className="fixed inset-x-3 bottom-3 z-40 lg:hidden">
        <div className="flex items-center justify-between gap-3 rounded-full border border-[#B3E8DE] bg-white/90 px-4 py-2.5 shadow-[0_16px_40px_-10px_rgba(14,26,20,0.28)] backdrop-blur-xl">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="dtb-blend-orb flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
              style={{
                background:
                  'linear-gradient(135deg, #8FA83A 0%, #0F9D8A 50%, #F2644E 100%)',
              }}
            >
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold text-[#0E1A14]">
                {topMatch
                  ? `${alignmentPct}% aligned · ${topMatch.destination.name}`
                  : 'Adjust filters'}
              </div>
              <div className="truncate text-[11px] text-[#4A5A52]">
                {formatDays(blend.days)} · {formatNights(blend.nights)}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onFindTrip}
            className="shrink-0 rounded-full px-4 py-2 text-[13px] font-semibold text-white shadow-sm"
            style={{
              background:
                'linear-gradient(90deg, #5F7A21 0%, #0F9D8A 50%, #D64632 100%)',
            }}
          >
            Find Trip →
          </button>
        </div>
      </div>
    </>
  );
}
