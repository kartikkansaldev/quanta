import {
  ArrowRight,
  Backpack,
  Calendar,
  Compass,
  Sparkles,
  Sun,
  Wallet,
} from 'lucide-react';
import { formatINR } from '../lib/currency';
import { calculateItineraryBalance } from '../lib/itinerary';
import type {
  Climate,
  Destination,
  ItineraryDay,
  Preferences,
  TripLength,
  VibeTag,
} from '../types';

interface ItineraryExtrasProps {
  destination: Destination;
  itinerary: ItineraryDay[];
  prefsA: Preferences;
  prefsB: Preferences;
  tripLength: TripLength;
  totalPerPersonCost: number;
  onContinueToMapCost: () => void;
}

function formatVibeList(vibes: VibeTag[]): string {
  if (vibes.length === 0) return 'scenic highlights';
  if (vibes.length === 1) return vibes[0];
  return `${vibes[0]} + ${vibes[1]}`;
}

function getPackingItems(climate: Climate, vibes: VibeTag[]): string[] {
  const items = new Set<string>();

  if (climate === 'cold') {
    items.add('Warm layers');
    items.add('Windproof jacket');
  } else if (climate === 'mild') {
    items.add('Light jacket');
    items.add('Breathable cottons');
  } else {
    items.add('Linen & light tees');
    items.add('SPF 50 sunscreen');
  }

  if (vibes.includes('mountains') || vibes.includes('adventure')) {
    items.add('Trekking shoes');
  }
  if (vibes.includes('beaches') || vibes.includes('relaxation')) {
    items.add('Swimwear & sandals');
  }
  if (vibes.includes('nature')) {
    items.add('Rain shell');
  }
  if (vibes.includes('culture') || vibes.includes('city')) {
    items.add('Walking sneakers');
  }
  if (vibes.includes('nightlife')) {
    items.add('Evening smart-casual');
  }
  items.add('Daypack');

  return Array.from(items).slice(0, 6);
}

export function ItineraryExtras({
  destination,
  itinerary,
  prefsA,
  prefsB,
  tripLength,
  totalPerPersonCost,
  onContinueToMapCost,
}: ItineraryExtrasProps) {
  const nameA = prefsA.name.trim() || 'Aman';
  const nameB = prefsB.name.trim() || 'Priya';
  const balance = calculateItineraryBalance(itinerary);

  const matchedA = destination.vibes.filter((v) => prefsA.vibes.includes(v));
  const matchedB = destination.vibes.filter((v) => prefsB.vibes.includes(v));
  const sharedVibes = destination.vibes.filter(
    (v) => prefsA.vibes.includes(v) && prefsB.vibes.includes(v)
  );
  const togetherVibes =
    sharedVibes.length > 0
      ? sharedVibes
      : destination.vibes.filter(
          (v) => !matchedA.includes(v) || !matchedB.includes(v)
        );

  const packingList = getPackingItems(destination.climate, destination.vibes);

  return (
    <div className="space-y-5 pb-14 lg:pb-0">
      {/* Why This Works + Pack for Both */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Why this works card */}
        <section className="dtb-glass-blend rounded-[28px] p-6 sm:p-7">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DDF5F0] text-[#047857]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h4 className="text-[18px] font-semibold text-[#0E1A14]">
                Why this works
              </h4>
              <p className="text-[13px] text-[#4A5A52]">
                How {destination.name} satisfies both travel styles
              </p>
            </div>
          </div>

          <ul className="space-y-3">
            <li className="flex items-center gap-3 rounded-2xl border border-[#EEF4D8] bg-white/85 px-4 py-3">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold text-white"
                style={{
                  background:
                    'linear-gradient(135deg, #627B24 0%, #2F4A1E 100%)',
                }}
              >
                {nameA[0].toUpperCase()}
              </span>
              <p className="text-[14px] text-[#0E1A14]">
                <span className="font-semibold capitalize">
                  {formatVibeList(matchedA)}
                </span>{' '}
                <span className="text-[#4A5A52]">for {nameA}</span>
              </p>
            </li>

            <li className="flex items-center gap-3 rounded-2xl border border-[#FFE6DF] bg-white/85 px-4 py-3">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold text-white"
                style={{
                  background:
                    'linear-gradient(135deg, #E2523D 0%, #8E2A1C 100%)',
                }}
              >
                {nameB[0].toUpperCase()}
              </span>
              <p className="text-[14px] text-[#0E1A14]">
                <span className="font-semibold capitalize">
                  {formatVibeList(matchedB)}
                </span>{' '}
                <span className="text-[#4A5A52]">for {nameB}</span>
              </p>
            </li>

            <li className="flex items-center gap-3 rounded-2xl border border-[#DDF5F0] bg-white/85 px-4 py-3">
              <div className="flex -space-x-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#627B24] text-[11px] font-semibold text-white">
                  {nameA[0].toUpperCase()}
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#D64632] text-[11px] font-semibold text-white">
                  {nameB[0].toUpperCase()}
                </span>
              </div>
              <p className="text-[14px] text-[#0E1A14]">
                <span className="font-semibold capitalize">
                  {formatVibeList(togetherVibes)}
                </span>{' '}
                <span className="text-[#4A5A52]">together</span>
              </p>
            </li>
          </ul>
        </section>

        {/* Pack for both + Best travel window */}
        <section className="dtb-glass-blend flex flex-col justify-between rounded-[28px] p-6 sm:p-7">
          <div>
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EEF4D8] text-[#2F4A1E]">
                <Backpack className="h-4 w-4" />
              </span>
              <div>
                <h4 className="text-[18px] font-semibold text-[#0E1A14]">
                  Pack for both
                </h4>
                <p className="text-[13px] text-[#4A5A52]">
                  Curated for {destination.climate} weather &amp; your planned
                  activities
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {packingList.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D4DDD7] bg-white px-3.5 py-2 text-[13px] font-medium text-[#0E1A14] shadow-2xs"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0F9D8A]" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DDF5F0] bg-white/85 px-4 py-3">
            <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#4A5A52]">
              <Sun className="h-4 w-4 text-[#B4690E]" />
              Best months to go
            </span>
            <span className="text-[14px] font-semibold text-[#0E1A14]">
              {destination.best_months.join(' · ')}
            </span>
          </div>
        </section>
      </div>

      {/* Trip Stats Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          {
            icon: Calendar,
            label: 'Total days',
            value: `${tripLength} Days`,
          },
          {
            icon: Compass,
            label: 'Activities',
            value: `${balance.total} stops`,
          },
          {
            icon: Sparkles,
            label: 'Shared moments',
            value: `${balance.countShared} picks`,
          },
          {
            icon: Wallet,
            label: 'Est. cost / person',
            value: formatINR(totalPerPersonCost),
          },
          {
            icon: Sun,
            label: 'Peak window',
            value: destination.best_months.slice(0, 3).join(', '),
          },
        ].map(({ icon: Icon, label, value }) => (
          <div
            key={label}
            className="rounded-[24px] border border-white/80 bg-white/75 px-4 py-3.5 shadow-2xs backdrop-blur-md"
          >
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#4A5A52]">
              <Icon className="h-3.5 w-3.5 text-[#0F9D8A]" />
              <span>{label}</span>
            </div>
            <div className="mt-1 text-[16px] font-semibold text-[#0E1A14]">
              {value}
            </div>
          </div>
        ))}
      </div>

      {/* Mobile Sticky Continue CTA */}
      <div className="fixed inset-x-3 bottom-3 z-40 lg:hidden">
        <button
          type="button"
          onClick={onContinueToMapCost}
          className="dtb-btn-shine flex w-full items-center justify-center gap-2 rounded-full bg-[#0E1A14] px-5 py-3.5 text-[14px] font-semibold text-white shadow-[0_16px_40px_-8px_rgba(15,157,138,0.55)]"
        >
          <span>Continue to Map &amp; Cost</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
