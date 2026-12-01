import { ORIGIN_CITIES } from '../lib/cost';
import { formatINR } from '../lib/currency';
import { extractVibesFromNote } from '../lib/noteToVibes';
import type {
  Climate,
  Dealbreaker,
  OriginCity,
  PersonRole,
  Preferences,
  RegionPreference,
  TripLength,
  VibeTag,
} from '../types';

interface PreferencePanelProps {
  role: PersonRole;
  preferences: Preferences;
  onChange: (updated: Preferences) => void;
  allowNoteInput?: boolean;
}

const REGION_OPTIONS: Array<{ value: RegionPreference; label: string }> = [
  { value: 'india', label: 'India only' },
  { value: 'international', label: 'International only' },
  { value: 'both', label: 'Both' },
];

const CLIMATE_OPTIONS: Array<{ value: Climate; label: string; hint: string }> = [
  { value: 'cold', label: 'Cold', hint: '< 10°C' },
  { value: 'mild', label: 'Mild', hint: '10–20°C' },
  { value: 'warm', label: 'Warm', hint: '20–28°C' },
  { value: 'hot', label: 'Hot', hint: '28°C+' },
];

const VIBE_OPTIONS: Array<{ value: VibeTag; label: string }> = [
  { value: 'mountains', label: 'Mountains' },
  { value: 'beaches', label: 'Beaches' },
  { value: 'city', label: 'City' },
  { value: 'culture', label: 'Culture' },
  { value: 'food', label: 'Food' },
  { value: 'adventure', label: 'Adventure' },
  { value: 'relaxation', label: 'Relaxation' },
  { value: 'nightlife', label: 'Nightlife' },
  { value: 'nature', label: 'Nature' },
];

const DEALBREAKER_OPTIONS: Array<{ value: Dealbreaker; label: string }> = [
  { value: 'no_long_flights', label: 'No long flights (>6h)' },
  { value: 'no_extreme_heat', label: 'No extreme heat' },
  { value: 'no_extreme_cold', label: 'No extreme cold' },
];

const TRIP_LENGTHS: TripLength[] = [3, 5, 7];

export function PreferencePanel({
  role,
  preferences,
  onChange,
  allowNoteInput = true,
}: PreferencePanelProps) {
  const detectedNoteVibes = extractVibesFromNote(preferences.note);
  const isA = role === 'A';
  const accentBadge = isA
    ? 'bg-[#0E7490] text-white'
    : 'bg-[#EA580C] text-white';
  const accentBorder = isA
    ? 'border-cyan-200/80 focus-within:border-[#0E7490]'
    : 'border-orange-200/80 focus-within:border-[#EA580C]';
  const activePill = isA
    ? 'border-[#0E7490] bg-cyan-50 text-[#0E7490]'
    : 'border-[#EA580C] bg-orange-50 text-[#EA580C]';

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
      aria-label={`Person ${role} preferences`}
      className={`rounded-2xl border bg-white p-5 shadow-sm transition-colors ${accentBorder}`}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl text-sm font-bold ${accentBadge}`}
          >
            {role}
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Person {role}
            </h2>
            <p className="text-xs text-slate-500">
              {preferences.name.trim()
                ? `${preferences.name.trim()}’s travel profile`
                : 'Optional name & must-haves'}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-[#FAF6F0] px-2.5 py-1 text-xs font-medium text-slate-600">
          {preferences.vibes.length}/3 vibes
        </span>
      </div>

      <div className="space-y-5">
        {/* Name + Travelling from */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`name-${role}`}
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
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
              className="w-full rounded-xl border border-slate-200 bg-[#FAF6F0]/60 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#0E7490] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor={`origin-${role}`}
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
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
              className="w-full rounded-xl border border-slate-200 bg-[#FAF6F0]/60 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#0E7490] focus:bg-white"
            >
              {ORIGIN_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Where to? */}
        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Where to?
          </span>
          <div className="grid grid-cols-3 gap-2">
            {REGION_OPTIONS.map((opt) => {
              const selected = preferences.regionPreference === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    onChange({ ...preferences, regionPreference: opt.value })
                  }
                  className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                    selected
                      ? activePill
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Climate multi-select */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Climate (multi-select)
            </span>
            {preferences.climates.length === 0 && (
              <span className="text-[11px] text-amber-700">
                Any climate works
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CLIMATE_OPTIONS.map((opt) => {
              const selected = preferences.climates.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleClimate(opt.value)}
                  className={`rounded-xl border px-2.5 py-2 text-center transition ${
                    selected
                      ? activePill
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[10px] opacity-75">{opt.hint}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Budget slider in INR */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor={`budget-${role}`}
              className="text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Total Trip Budget (INR)
            </label>
            <span className="rounded-lg bg-[#FAF6F0] px-2 py-0.5 text-sm font-bold text-slate-900">
              {formatINR(preferences.budget)}
            </span>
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
            className="h-2 w-full cursor-pointer accent-[#0E7490]"
          />
          <div className="mt-1 flex justify-between text-[11px] text-slate-400">
            <span>₹10,000</span>
            <span>₹5,00,000</span>
            <span>₹10,00,000</span>
          </div>
        </div>

        {/* Vibes up to 3 */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Vibe Tags (pick up to 3)
            </span>
            <span className="text-[11px] text-slate-500">
              {preferences.vibes.length === 3 ? 'Max 3 selected' : 'Choose favorites'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {VIBE_OPTIONS.map((vibe) => {
              const selected = preferences.vibes.includes(vibe.value);
              const disabled = !selected && preferences.vibes.length >= 3;
              return (
                <button
                  key={vibe.value}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleVibe(vibe.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    selected
                      ? activePill
                      : disabled
                        ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {vibe.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional preference note (auto-extracts extra vibe tags) */}
        {allowNoteInput && (
          <div>
            <label
              htmlFor={`note-${role}`}
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Style note (optional)
            </label>
            <input
              id={`note-${role}`}
              type="text"
              maxLength={140}
              value={preferences.note ?? ''}
              placeholder="e.g. quiet but good food"
              onChange={(e) =>
                onChange({ ...preferences, note: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 bg-[#FAF6F0]/60 px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-[#0E7490] focus:bg-white"
            />
            {detectedNoteVibes.length > 0 && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                <span>Detected vibes:</span>
                {detectedNoteVibes.map((v) => (
                  <span
                    key={v}
                    className="rounded-full bg-cyan-50 px-2 py-0.5 font-semibold capitalize text-[#0E7490]"
                  >
                    {v}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Priority Weights */}
        <div className="rounded-xl bg-[#FAF6F0]/80 p-3">
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
            How much does each matter? (1–5)
          </p>
          <div className="space-y-2.5">
            {(
              [
                ['climate', 'Climate'],
                ['budget', 'Budget'],
                ['vibe', 'Vibes'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex items-center gap-3">
                <label
                  htmlFor={`weight-${role}-${key}`}
                  className="w-16 text-xs font-medium text-slate-700"
                >
                  {label}
                </label>
                <input
                  id={`weight-${role}-${key}`}
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={preferences.weights[key]}
                  onChange={(e) => updateWeight(key, Number(e.target.value))}
                  className="h-1.5 flex-1 cursor-pointer accent-[#EA580C]"
                />
                <span className="w-6 text-right text-xs font-bold text-slate-800">
                  {preferences.weights[key]}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Trip length */}
        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Preferred Trip Length
          </span>
          <div className="grid grid-cols-3 gap-2">
            {TRIP_LENGTHS.map((len) => {
              const selected = preferences.tripLength === len;
              return (
                <button
                  key={len}
                  type="button"
                  onClick={() => onChange({ ...preferences, tripLength: len })}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    selected
                      ? activePill
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {len} Days
                </button>
              );
            })}
          </div>
        </div>

        {/* Dealbreakers */}
        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Dealbreakers (optional)
          </span>
          <div className="flex flex-wrap gap-2">
            {DEALBREAKER_OPTIONS.map((db) => {
              const checked = preferences.dealbreakers.includes(db.value);
              return (
                <label
                  key={db.value}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    checked
                      ? 'border-rose-300 bg-rose-50 text-rose-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleDealbreaker(db.value)}
                    className="h-3.5 w-3.5 rounded accent-rose-600"
                  />
                  {db.label}
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
