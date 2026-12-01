import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  Building2,
  Check,
  CloudSun,
  Compass,
  Flame,
  Landmark,
  Moon,
  Mountain,
  PlaneTakeoff,
  Snowflake,
  Sparkles,
  Sun,
  Thermometer,
  Trees,
  Utensils,
  Wallet,
  Waves,
} from 'lucide-react';
import { ORIGIN_CITIES } from '../lib/cost';
import { formatINR } from '../lib/currency';
import { TripDurationControl } from './TripDurationControl';
import type {
  Climate,
  Dealbreaker,
  OriginCity,
  PersonRole,
  Preferences,
  RegionPreference,
  VibeTag,
} from '../types';

interface PreferencePanelProps {
  role: PersonRole;
  preferences: Preferences;
  onChange: (updated: Preferences) => void;
  sharedClimates?: Climate[];
  sharedVibes?: VibeTag[];
  sharedTripLength?: boolean;
}

const REGION_OPTIONS: Array<{ value: RegionPreference; label: string }> = [
  { value: 'india', label: 'India only' },
  { value: 'international', label: 'International' },
  { value: 'both', label: 'Both' },
];

const CLIMATE_OPTIONS: Array<{
  value: Climate;
  label: string;
  hint: string;
  icon: typeof Snowflake;
  gradient: string;
  iconTint: string;
}> = [
  {
    value: 'cold',
    label: 'Cold',
    hint: '< 10°C',
    icon: Snowflake,
    gradient: 'from-[#E8F4FF] via-[#F2F9FF] to-[#D4ECFF]',
    iconTint: 'text-[#1D6FA5]',
  },
  {
    value: 'mild',
    label: 'Mild',
    hint: '10–20°C',
    icon: CloudSun,
    gradient: 'from-[#E7F9F1] via-[#F3FCF8] to-[#CEEFE2]',
    iconTint: 'text-[#0F8A6C]',
  },
  {
    value: 'warm',
    label: 'Warm',
    hint: '20–28°C',
    icon: Sun,
    gradient: 'from-[#FFF6DD] via-[#FFFBF0] to-[#FDE7B2]',
    iconTint: 'text-[#B4690E]',
  },
  {
    value: 'hot',
    label: 'Hot',
    hint: '28°C+',
    icon: Flame,
    gradient: 'from-[#FFEBE2] via-[#FFF5F0] to-[#FFD1BE]',
    iconTint: 'text-[#C8432B]',
  },
];

const VIBE_OPTIONS: Array<{
  value: VibeTag;
  label: string;
  icon: typeof Mountain;
}> = [
  { value: 'mountains', label: 'Mountains', icon: Mountain },
  { value: 'beaches', label: 'Beaches', icon: Waves },
  { value: 'city', label: 'City', icon: Building2 },
  { value: 'culture', label: 'Culture', icon: Landmark },
  { value: 'food', label: 'Food', icon: Utensils },
  { value: 'adventure', label: 'Adventure', icon: Compass },
  { value: 'relaxation', label: 'Relaxation', icon: Sparkles },
  { value: 'nightlife', label: 'Nightlife', icon: Moon },
  { value: 'nature', label: 'Nature', icon: Trees },
];

const DEALBREAKER_OPTIONS: Array<{
  value: Dealbreaker;
  label: string;
  icon: typeof PlaneTakeoff;
}> = [
  { value: 'no_long_flights', label: 'No long flights (>6h)', icon: PlaneTakeoff },
  { value: 'no_extreme_heat', label: 'No extreme heat', icon: Flame },
  { value: 'no_extreme_cold', label: 'No extreme cold', icon: Snowflake },
];

const BUDGET_TICKS = [
  { label: '₹10k', value: 10000 },
  { label: '₹2.5L', value: 250000 },
  { label: '₹5L', value: 500000 },
  { label: '₹7.5L', value: 750000 },
  { label: '₹10L', value: 1000000 },
];

export function PreferencePanel({
  role,
  preferences,
  onChange,
  sharedClimates = [],
  sharedVibes = [],
  sharedTripLength = false,
}: PreferencePanelProps) {
  const isA = role === 'A';
  const cardRef = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true);
      },
      { threshold: 0.08 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const primaryHex = isA ? '#6D8528' : '#D64632';
  const deepHex = isA ? '#2F4A1E' : '#8E2A1C';
  const glowRgba = isA
    ? 'rgba(197, 219, 107, 0.55)'
    : 'rgba(255, 155, 133, 0.55)';

  const activeGradientStyle: CSSProperties = {
    background: isA
      ? 'linear-gradient(135deg, #627B24 0%, #2F4A1E 100%)'
      : 'linear-gradient(135deg, #E2523D 0%, #8E2A1C 100%)',
  };

  const budgetPct = Math.max(
    0,
    Math.min(100, ((preferences.budget - 10000) / (1000000 - 10000)) * 100)
  );
  const clampedTooltipPct = Math.max(10, Math.min(90, budgetPct));

  const regionIdx = Math.max(
    0,
    REGION_OPTIONS.findIndex((o) => o.value === preferences.regionPreference)
  );

  const initial = (preferences.name.trim()[0] || role).toUpperCase();

  const toggleClimate = (climate: Climate) => {
    const exists = preferences.climates.includes(climate);
    const next = exists
      ? preferences.climates.filter((c) => c !== climate)
      : [...preferences.climates, climate];
    onChange({ ...preferences, climates: next });
  };

  const toggleVibe = (vibe: VibeTag) => {
    const exists = preferences.vibes.includes(vibe);
    if (exists) {
      onChange({
        ...preferences,
        vibes: preferences.vibes.filter((v) => v !== vibe),
      });
      return;
    }
    if (preferences.vibes.length >= 3) return;
    onChange({ ...preferences, vibes: [...preferences.vibes, vibe] });
  };

  const toggleDealbreaker = (db: Dealbreaker) => {
    const exists = preferences.dealbreakers.includes(db);
    const next = exists
      ? preferences.dealbreakers.filter((d) => d !== db)
      : [...preferences.dealbreakers, db];
    onChange({ ...preferences, dealbreakers: next });
  };

  const updateWeight = (
    key: keyof Preferences['weights'],
    value: number
  ) => {
    onChange({
      ...preferences,
      weights: { ...preferences.weights, [key]: value },
    });
  };

  return (
    <section
      ref={cardRef}
      aria-label={`Traveller ${role} preferences`}
      className={`dtb-reveal dtb-spring overflow-hidden rounded-[30px] transition hover:-translate-y-1 ${
        isA ? 'dtb-glass-a' : 'dtb-glass-b'
      } ${visible ? 'is-visible' : ''}`}
    >
      {/* Gradient Header Strip */}
      <div
        className="relative px-8 pb-6 pt-7 sm:px-9"
        style={{
          background: isA
            ? 'linear-gradient(135deg, rgba(238,244,216,0.95) 0%, rgba(197,219,107,0.38) 100%)'
            : 'linear-gradient(135deg, rgba(255,230,223,0.95) 0%, rgba(255,155,133,0.38) 100%)',
        }}
      >
        <div
          className="absolute inset-x-0 top-0 h-1.5"
          style={activeGradientStyle}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-semibold text-white"
              style={{
                ...activeGradientStyle,
                boxShadow: `0 10px 26px -6px ${glowRgba}`,
              }}
            >
              {initial}
            </span>
            <div>
              <h3 className="text-[23px] font-semibold leading-tight text-[#0E1A14]">
                Traveller {role}
              </h3>
              <p className="mt-0.5 text-[15px] text-[#4A5A52]">
                {preferences.name.trim()
                  ? `${preferences.name.trim()}’s travel profile`
                  : 'Profile & must-haves'}
              </p>
            </div>
          </div>

          <span
            className="rounded-full border px-3.5 py-1.5 text-[13px] font-semibold"
            style={{
              backgroundColor: '#FFFFFF',
              borderColor: isA ? '#C5DB6B' : '#FF9B85',
              color: deepHex,
            }}
          >
            {preferences.vibes.length}/3 vibes
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="space-y-6 p-8 sm:p-9">
        {/* Name + Travelling from */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`name-${role}`}
              className="mb-2 block text-[13px] font-semibold text-[#0E1A14]"
            >
              Name (optional)
            </label>
            <input
              id={`name-${role}`}
              type="text"
              value={preferences.name}
              placeholder={isA ? 'e.g. Aman' : 'e.g. Priya'}
              onChange={(e) =>
                onChange({ ...preferences, name: e.target.value })
              }
              className="w-full rounded-[16px] border border-[#D4DDD7] bg-white px-4 py-3 text-[15px] text-[#0E1A14] placeholder-[#8A978F] outline-none transition focus:border-[#0F9D8A] focus:ring-4 focus:ring-[#0F9D8A]/15"
            />
          </div>

          <div>
            <label
              htmlFor={`origin-${role}`}
              className="mb-2 block text-[13px] font-semibold text-[#0E1A14]"
            >
              Travelling from
            </label>
            <select
              id={`origin-${role}`}
              value={preferences.originCity}
              onChange={(e) =>
                onChange({
                  ...preferences,
                  originCity: e.target.value as OriginCity,
                })
              }
              className="w-full rounded-[16px] border border-[#D4DDD7] bg-white px-4 py-3 text-[15px] text-[#0E1A14] outline-none transition focus:border-[#0F9D8A] focus:ring-4 focus:ring-[#0F9D8A]/15"
            >
              {ORIGIN_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Where to? — Segmented Control with Sliding Active Pill */}
        <div>
          <span className="mb-2 block text-[13px] font-semibold text-[#0E1A14]">
            Where to?
          </span>
          <div className="relative grid grid-cols-3 rounded-full border border-[#D4DDD7] bg-white p-1">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1 left-1 top-1 rounded-full transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                width: 'calc((100% - 8px) / 3)',
                transform: `translateX(${regionIdx * 100}%)`,
                ...activeGradientStyle,
              }}
            />
            {REGION_OPTIONS.map((opt) => {
              const selected = preferences.regionPreference === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    onChange({ ...preferences, regionPreference: opt.value })
                  }
                  className={`relative z-10 rounded-full px-3 py-2.5 text-[13px] font-semibold transition-colors ${
                    selected
                      ? 'text-white'
                      : 'text-[#0E1A14] hover:text-[#047857]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Climate — 4 Icon Cards with Temperature Gradient Tint */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#0E1A14]">
              Climate (multi-select)
            </span>
            {preferences.climates.length === 0 && (
              <span className="text-[13px] font-medium text-[#047857]">
                Any climate works
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {CLIMATE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const selected = preferences.climates.includes(opt.value);
              const isShared = sharedClimates.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleClimate(opt.value)}
                  className={`dtb-spring relative flex flex-col items-start rounded-[22px] border bg-gradient-to-br p-3.5 text-left ${
                    opt.gradient
                  } ${
                    selected
                      ? isA
                        ? 'scale-[1.02] border-[#4C641F] ring-2 ring-[#8FA83A]/35 shadow-sm'
                        : 'scale-[1.02] border-[#B23524] ring-2 ring-[#F2644E]/35 shadow-sm'
                      : 'border-[#D9E1DC] hover:-translate-y-0.5 hover:border-[#8FA83A]/60'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Icon className={`h-5 w-5 ${opt.iconTint}`} />
                    {selected && (
                      <span
                        className="flex h-5 w-5 items-center justify-center rounded-full text-white"
                        style={activeGradientStyle}
                      >
                        <Check className="h-3 w-3 stroke-[2.75]" />
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 text-[15px] font-semibold text-[#0E1A14]">
                    {opt.label}
                  </div>
                  <div className="text-[12px] font-medium text-[#4A5A52]">
                    {opt.hint}
                  </div>
                  {isShared && (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#DDF5F0] px-2 py-0.5 text-[11px] font-semibold text-[#047857]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#0F9D8A]" />
                      Shared
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Budget Slider — 10px Track, Ring Thumb, Floating Value Tooltip & Large Live Value */}
        <div>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <label
              htmlFor={`budget-${role}`}
              className="text-[13px] font-semibold text-[#0E1A14]"
            >
              Total trip budget (INR)
            </label>
            <span className="text-[30px] font-semibold leading-none tracking-tight text-[#0E1A14]">
              {formatINR(preferences.budget)}
            </span>
          </div>

          <div className="relative pt-9">
            {/* Floating Value Tooltip above thumb */}
            <div
              className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-full px-3 py-1 text-[12px] font-semibold text-white shadow-sm transition-all duration-150"
              style={{
                left: `${clampedTooltipPct}%`,
                ...activeGradientStyle,
              }}
            >
              {formatINR(preferences.budget)}
            </div>

            <input
              id={`budget-${role}`}
              type="range"
              min={10000}
              max={1000000}
              step={5000}
              value={preferences.budget}
              onChange={(e) =>
                onChange({ ...preferences, budget: Number(e.target.value) })
              }
              className="dtb-range w-full"
              style={
                {
                  '--slider-color': primaryHex,
                  '--slider-glow': glowRgba,
                  background: `linear-gradient(90deg, ${
                    isA ? '#8FA83A' : '#F2644E'
                  } 0%, ${deepHex} ${budgetPct}%, #E2E8E4 ${budgetPct}%)`,
                } as CSSProperties
              }
            />
          </div>

          <div className="mt-2 flex justify-between text-[12px] font-medium text-[#4A5A52]">
            {BUDGET_TICKS.map((tick) => (
              <span key={tick.value}>{tick.label}</span>
            ))}
          </div>
        </div>

        {/* Vibe Tags — Crisp White Unselected Chips, Gradient Selected, Shared Teal Pill & Max 3 Tooltip */}
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#0E1A14]">
              Vibe tags (pick up to 3)
            </span>
            <span className="text-[13px] font-medium text-[#4A5A52]">
              {preferences.vibes.length === 3
                ? '3 of 3 selected'
                : `${3 - preferences.vibes.length} remaining`}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {VIBE_OPTIONS.map((vibe) => {
              const Icon = vibe.icon;
              const selected = preferences.vibes.includes(vibe.value);
              const atLimit = !selected && preferences.vibes.length >= 3;
              const isShared = sharedVibes.includes(vibe.value);

              return (
                <div key={vibe.value} className="group/chip relative">
                  <button
                    type="button"
                    disabled={atLimit}
                    title={atLimit ? 'Max 3 vibes selected' : vibe.label}
                    onClick={() => toggleVibe(vibe.value)}
                    style={selected ? activeGradientStyle : undefined}
                    className={`dtb-spring inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[14px] font-medium ${
                      selected
                        ? 'scale-[1.02] border-transparent text-white shadow-sm'
                        : atLimit
                          ? 'cursor-not-allowed border-[#DCE3DF] bg-white/80 text-[#4A5A52] opacity-55'
                          : 'border-[#CFD9D3] bg-white text-[#0E1A14] hover:-translate-y-0.5 hover:border-[#0F9D8A]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{vibe.label}</span>
                    {selected && <Check className="h-3.5 w-3.5 stroke-[2.75]" />}
                    {isShared && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          selected
                            ? 'bg-white/25 text-white'
                            : 'bg-[#DDF5F0] text-[#047857]'
                        }`}
                      >
                        Shared
                      </span>
                    )}
                  </button>

                  {atLimit && (
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute -top-8 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#0E1A14] px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-md transition-opacity group-hover/chip:opacity-100 group-focus-within/chip:opacity-100"
                    >
                      Max 3
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Importance Sliders — Labelled Card with Mini Icon, Dot-Step 1..5 & Live Value Badge */}
        <div
          className="rounded-[24px] border p-5"
          style={{
            backgroundColor: isA
              ? 'rgba(238, 244, 216, 0.45)'
              : 'rgba(255, 230, 223, 0.45)',
            borderColor: isA ? '#DCEAA8' : '#FFC5B5',
          }}
        >
          <p className="mb-3.5 text-[13px] font-semibold text-[#0E1A14]">
            How much does each matter? (1–5)
          </p>

          <div className="space-y-4">
            {(
              [
                { key: 'climate', label: 'Climate', icon: Thermometer },
                { key: 'budget', label: 'Budget', icon: Wallet },
                { key: 'vibe', label: 'Vibes', icon: Sparkles },
              ] as const
            ).map(({ key, label, icon: RowIcon }) => {
              const current = preferences.weights[key];
              return (
                <div
                  key={key}
                  className="flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex w-28 items-center gap-2 text-[14px] font-medium text-[#0E1A14]">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#4A5A52] shadow-xs">
                      <RowIcon className="h-3.5 w-3.5" />
                    </span>
                    <span>{label}</span>
                  </div>

                  {/* Dot-step 1..5 control */}
                  <div
                    role="radiogroup"
                    aria-label={`${label} importance for Traveller ${role}`}
                    className="relative flex flex-1 items-center justify-between px-1"
                  >
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-3 top-1/2 h-1 -translate-y-1/2 rounded-full bg-[#DCE4DF]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute left-3 top-1/2 h-1 -translate-y-1/2 rounded-full transition-all duration-200"
                      style={{
                        width: `calc(${((current - 1) / 4) * 100}% - 12px)`,
                        ...activeGradientStyle,
                      }}
                    />

                    {[1, 2, 3, 4, 5].map((dotVal) => {
                      const active = dotVal <= current;
                      const isCurrent = dotVal === current;
                      return (
                        <button
                          key={dotVal}
                          type="button"
                          role="radio"
                          aria-checked={isCurrent}
                          aria-label={`${label} importance ${dotVal} of 5`}
                          onClick={() => updateWeight(key, dotVal)}
                          style={active ? activeGradientStyle : undefined}
                          className={`dtb-spring relative z-10 flex h-7 w-7 items-center justify-center rounded-full border text-[12px] font-semibold ${
                            isCurrent
                              ? 'scale-110 border-white text-white shadow-md'
                              : active
                                ? 'border-transparent text-white'
                                : 'border-[#CFD9D3] bg-white text-[#4A5A52] hover:border-[#0F9D8A]'
                          }`}
                        >
                          {dotVal}
                        </button>
                      );
                    })}
                  </div>

                  <span
                    className="min-w-[42px] rounded-full bg-white px-2.5 py-1 text-center text-[13px] font-semibold shadow-xs"
                    style={{ color: deepHex }}
                  >
                    {current}/5
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Trip Duration (1-30 days + nights) */}
        <TripDurationControl
          role={role}
          preferences={preferences}
          sharedTripLength={sharedTripLength}
          onChange={onChange}
        />

        {/* Dealbreakers — Toggle Switch Chips with Icons */}
        <div>
          <span className="mb-2 block text-[13px] font-semibold text-[#0E1A14]">
            Dealbreakers (optional)
          </span>
          <div className="flex flex-wrap gap-2.5">
            {DEALBREAKER_OPTIONS.map((db) => {
              const Icon = db.icon;
              const checked = preferences.dealbreakers.includes(db.value);
              return (
                <button
                  key={db.value}
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  onClick={() => toggleDealbreaker(db.value)}
                  className={`dtb-spring inline-flex items-center gap-2.5 rounded-full border px-4 py-2 text-[14px] font-medium ${
                    checked
                      ? 'border-[#B23524] bg-[#FFE6DF] text-[#8E2A1C]'
                      : 'border-[#CFD9D3] bg-white text-[#0E1A14] hover:border-[#0F9D8A]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{db.label}</span>
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                      checked ? 'bg-[#B23524]' : 'bg-[#D5DDD8]'
                    }`}
                  >
                    <span
                      className={`h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                        checked ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
