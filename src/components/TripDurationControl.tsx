import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ChevronDown, Minus, Moon, Plus, Sun } from 'lucide-react';
import { resolveTravellerNights } from '../lib/cost';
import type { NightsMode, PersonRole, Preferences } from '../types';

interface TripDurationControlProps {
  role: PersonRole;
  preferences: Preferences;
  sharedTripLength: boolean;
  onChange: (updated: Preferences) => void;
}

const DURATION_TICKS = [1, 7, 14, 21, 30];

const DURATION_QUICK_PICKS: Array<{ label: string; days: number }> = [
  { label: 'Weekend (3)', days: 3 },
  { label: 'Week (7)', days: 7 },
  { label: '10 days', days: 10 },
  { label: 'Two weeks (14)', days: 14 },
  { label: 'Three weeks (21)', days: 21 },
  { label: 'Month (30)', days: 30 },
];

export function formatDays(days: number): string {
  return days === 1 ? '1 day' : `${days} days`;
}

export function formatNights(nights: number): string {
  return nights === 1 ? '1 night' : `${nights} nights`;
}

function getDurationHelper(days: number): string {
  if (days <= 3) return 'Quick getaway';
  if (days <= 6) return 'Short break';
  if (days <= 9) return 'Full week';
  if (days <= 14) return 'Long escape';
  if (days <= 21) return 'Extended journey';
  return 'Slow travel';
}

function getRuleCaption(preferences: Preferences): string {
  if (typeof preferences.customNights === 'number') {
    return 'Rule: custom nights override';
  }
  if (preferences.nightsMode === 'same_day') {
    return 'Rule: return same day (0 nights)';
  }
  if (preferences.nightsMode === 'ends_with_night') {
    return 'Rule: ends with a night (days = nights)';
  }
  return 'Rule: overnight stays (nights = days − 1)';
}

export function TripDurationControl({
  role,
  preferences,
  sharedTripLength,
  onChange,
}: TripDurationControlProps) {
  const isA = role === 'A';
  const days = Math.max(1, Math.min(30, Math.round(preferences.tripLength)));
  const nights = resolveTravellerNights(preferences);
  const nightsMode: NightsMode = preferences.nightsMode ?? 'overnight';

  const [draftInput, setDraftInput] = useState(String(days));
  const [showCustomNights, setShowCustomNights] = useState(
    typeof preferences.customNights === 'number'
  );

  const holdTimeoutRef = useRef<number | null>(null);
  const holdIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    setDraftInput(String(days));
  }, [days]);

  const stopHold = () => {
    if (holdTimeoutRef.current !== null) {
      window.clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (holdIntervalRef.current !== null) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  };

  useEffect(() => stopHold, []);

  const primaryHex = isA ? '#8FA83A' : '#F2644E';
  const deepHex = isA ? '#2F4A1E' : '#8E2A1C';
  const glowRgba = isA
    ? 'rgba(197, 219, 107, 0.55)'
    : 'rgba(255, 155, 133, 0.55)';

  const activeGradientStyle: CSSProperties = {
    background: isA
      ? 'linear-gradient(135deg, #627B24 0%, #2F4A1E 100%)'
      : 'linear-gradient(135deg, #E2523D 0%, #8E2A1C 100%)',
  };

  const pct = ((days - 1) / (30 - 1)) * 100;
  const clampedTooltipPct = Math.max(14, Math.min(86, pct));

  const setDaysValue = (nextRaw: number) => {
    const nextDays = Math.max(1, Math.min(30, Math.round(nextRaw)));
    const nextCustomNights =
      typeof preferences.customNights === 'number'
        ? Math.min(nextDays, preferences.customNights)
        : preferences.customNights;
    onChange({
      ...preferences,
      tripLength: nextDays,
      customNights: nextCustomNights,
    });
  };

  const daysRef = useRef(days);
  daysRef.current = days;

  const startHold = (delta: number) => {
    stopHold();
    setDaysValue(daysRef.current + delta);
    holdTimeoutRef.current = window.setTimeout(() => {
      holdIntervalRef.current = window.setInterval(() => {
        setDaysValue(daysRef.current + delta);
      }, 75);
    }, 300);
  };

  const setNightsMode = (mode: NightsMode) => {
    onChange({
      ...preferences,
      nightsMode: mode,
      customNights: null,
    });
  };

  const setCustomNights = (nextRaw: number | null) => {
    if (nextRaw === null) {
      onChange({ ...preferences, customNights: null });
      return;
    }
    const clamped = Math.max(0, Math.min(days, Math.round(nextRaw)));
    onChange({ ...preferences, customNights: clamped });
  };

  return (
    <div className="space-y-3.5">
      {/* Header Row: Label + Helper + Shared Badge + Large Days·Nights Value */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor={`trip-duration-${role}`}
            className="text-[13px] font-semibold text-[#0E1A14]"
          >
            Trip duration
          </label>
          <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[12px] font-medium text-[#4A5A52]">
            {getDurationHelper(days)}
          </span>
          {sharedTripLength && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#DDF5F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#047857]">
              Shared ✓
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-1 text-[12px] text-[#4A5A52]"
            aria-hidden="true"
          >
            <Sun className="h-3.5 w-3.5 text-[#B4690E]" />
            <Moon className="h-3.5 w-3.5 text-[#0F9D8A]" />
          </span>
          <span
            className="text-[26px] font-semibold leading-none tracking-tight sm:text-[28px]"
            style={{ color: deepHex }}
          >
            {formatDays(days)} · {formatNights(nights)}
          </span>
        </div>
      </div>

      {/* Visual Strip of Sun (days) & Moon (nights) dots */}
      <div
        aria-hidden="true"
        className="flex flex-wrap items-center gap-1 rounded-2xl border border-white/80 bg-white/65 px-3 py-2"
      >
        {Array.from({ length: days }, (_, i) => (
          <span
            key={`sun-${i}`}
            title={`Day ${i + 1}`}
            className="h-2 w-2 rounded-full bg-[#D99B26] transition-transform duration-150"
          />
        ))}
        {nights > 0 && (
          <span className="mx-1 h-3 w-px bg-[#D4DDD7]" />
        )}
        {Array.from({ length: nights }, (_, i) => (
          <span
            key={`moon-${i}`}
            title={`Night ${i + 1}`}
            className="h-2 w-2 rounded-full bg-[#0F9D8A] transition-transform duration-150"
          />
        ))}
      </div>

      {/* Slider + Stepper Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        {/* Slider + Floating Tooltip + Ticks */}
        <div className="relative flex-1 px-1 pt-9">
          <div
            className="pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1 text-[12px] font-semibold text-white shadow-sm transition-all duration-150"
            style={{
              left: `${clampedTooltipPct}%`,
              ...activeGradientStyle,
            }}
          >
            {formatDays(days)} · {formatNights(nights)}
          </div>

          <input
            id={`trip-duration-${role}`}
            type="range"
            min={1}
            max={30}
            step={1}
            value={days}
            aria-label="Trip length in days"
            aria-valuetext={`${formatDays(days)}, ${formatNights(nights)}`}
            onKeyDown={(e) => {
              if (e.key === 'PageUp') {
                e.preventDefault();
                setDaysValue(days + 7);
              } else if (e.key === 'PageDown') {
                e.preventDefault();
                setDaysValue(days - 7);
              }
            }}
            onChange={(e) => setDaysValue(Number(e.target.value))}
            className="dtb-range dtb-range-days w-full"
            style={
              {
                '--slider-color': primaryHex,
                '--slider-glow': glowRgba,
                background: `linear-gradient(90deg, ${primaryHex} 0%, ${deepHex} ${pct}%, #E2E8E4 ${pct}%)`,
              } as CSSProperties
            }
          />

          {/* Tick Marks & Labels at 1, 7, 14, 21, 30 */}
          <div className="relative mt-2.5 h-6">
            {DURATION_TICKS.map((tick) => {
              const posPct = ((tick - 1) / (30 - 1)) * 100;
              const isSelectedTick = days === tick;
              return (
                <button
                  key={tick}
                  type="button"
                  onClick={() => setDaysValue(tick)}
                  style={{ left: `${posPct}%` }}
                  className={`absolute top-0 flex -translate-x-1/2 flex-col items-center text-[12px] transition ${
                    isSelectedTick
                      ? 'font-bold text-[#0E1A14]'
                      : 'font-medium text-[#4A5A52] hover:text-[#0E1A14]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mb-1 h-1.5 w-0.5 rounded-full ${
                      isSelectedTick ? 'bg-[#0E1A14]' : 'bg-[#B8C4BD]'
                    }`}
                  />
                  <span>{tick}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* − / Number / + Stepper */}
        <div className="inline-flex shrink-0 items-center self-start rounded-full border border-[#CFD9D3] bg-white p-1 shadow-2xs sm:self-center">
          <button
            type="button"
            aria-label="Decrease trip days"
            disabled={days <= 1}
            onPointerDown={() => startHold(-1)}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setDaysValue(days - 1);
              }
            }}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#0E1A14] transition hover:bg-[#F6F7F2] disabled:cursor-not-allowed disabled:opacity-35 sm:min-h-[36px] sm:min-w-[36px]"
          >
            <Minus className="h-4 w-4" />
          </button>

          <input
            type="number"
            min={1}
            max={30}
            aria-label="Type trip days"
            value={draftInput}
            onChange={(e) => {
              const raw = e.target.value;
              setDraftInput(raw);
              const parsed = Number(raw);
              if (raw !== '' && !Number.isNaN(parsed)) {
                setDaysValue(parsed);
              }
            }}
            onBlur={() => setDraftInput(String(days))}
            className="w-12 bg-transparent text-center text-[15px] font-semibold text-[#0E1A14] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />

          <button
            type="button"
            aria-label="Increase trip days"
            disabled={days >= 30}
            onPointerDown={() => startHold(1)}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setDaysValue(days + 1);
              }
            }}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#0E1A14] transition hover:bg-[#F6F7F2] disabled:cursor-not-allowed disabled:opacity-35 sm:min-h-[36px] sm:min-w-[36px]"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Quick-Pick Chips */}
      <div className="flex flex-wrap gap-2">
        {DURATION_QUICK_PICKS.map((pick) => {
          const selected = days === pick.days;
          return (
            <button
              key={pick.days}
              type="button"
              onClick={() => setDaysValue(pick.days)}
              style={selected ? activeGradientStyle : undefined}
              className={`dtb-spring rounded-full border px-3.5 py-1.5 text-[13px] font-semibold ${
                selected
                  ? 'scale-[1.03] border-transparent text-white shadow-xs'
                  : 'border-[#CFD9D3] bg-white text-[#0E1A14] hover:-translate-y-0.5 hover:border-[#0F9D8A]'
              }`}
            >
              {pick.label}
            </button>
          );
        })}
      </div>

      {/* Nights Rule Switches & Collapsed Customise Nights */}
      <div className="rounded-2xl border border-[#DCE4DF] bg-white/80 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setNightsMode(nightsMode === 'same_day' ? 'overnight' : 'same_day')
              }
              className={`rounded-full border px-3 py-1 text-[12px] font-semibold transition ${
                nightsMode === 'same_day' && preferences.customNights == null
                  ? 'border-[#0F9D8A] bg-[#DDF5F0] text-[#047857]'
                  : 'border-[#CFD9D3] bg-white text-[#0E1A14] hover:border-[#0F9D8A]'
              }`}
            >
              {nightsMode === 'same_day'
                ? 'Return same day ✓'
                : 'Overnight stays'}
            </button>

            <button
              type="button"
              onClick={() =>
                setNightsMode(
                  nightsMode === 'ends_with_night'
                    ? 'overnight'
                    : 'ends_with_night'
                )
              }
              className={`rounded-full border px-3 py-1 text-[12px] font-semibold transition ${
                nightsMode === 'ends_with_night' &&
                preferences.customNights == null
                  ? 'border-[#0F9D8A] bg-[#DDF5F0] text-[#047857]'
                  : 'border-[#CFD9D3] bg-white text-[#0E1A14] hover:border-[#0F9D8A]'
              }`}
            >
              Ends with a night (days = nights)
            </button>
          </div>

          <button
            type="button"
            aria-expanded={showCustomNights}
            onClick={() => setShowCustomNights((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#047857] hover:underline"
          >
            Customise nights
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                showCustomNights ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        <p className="mt-1.5 text-[12px] text-[#4A5A52]">
          {getRuleCaption(preferences)}
        </p>

        {showCustomNights && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6ECE8] pt-3">
            <span className="text-[12px] font-medium text-[#4A5A52]">
              Ground nights (0 to {days})
            </span>

            <div className="flex items-center gap-2">
              <div className="inline-flex items-center rounded-full border border-[#CFD9D3] bg-white p-0.5">
                <button
                  type="button"
                  aria-label="Decrease custom nights"
                  disabled={nights <= 0}
                  onClick={() => setCustomNights(nights - 1)}
                  className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full text-[#0E1A14] hover:bg-[#F6F7F2] disabled:opacity-35"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[68px] text-center text-[13px] font-semibold text-[#0E1A14]">
                  {formatNights(nights)}
                </span>
                <button
                  type="button"
                  aria-label="Increase custom nights"
                  disabled={nights >= days}
                  onClick={() => setCustomNights(nights + 1)}
                  className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full text-[#0E1A14] hover:bg-[#F6F7F2] disabled:opacity-35"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {typeof preferences.customNights === 'number' && (
                <button
                  type="button"
                  onClick={() => setCustomNights(null)}
                  className="rounded-full bg-[#F6F7F2] px-2.5 py-1 text-[11px] font-semibold text-[#4A5A52] hover:text-[#0E1A14]"
                >
                  Reset rule
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
