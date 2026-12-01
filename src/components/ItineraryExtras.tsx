import {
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
  ItineraryDay,
  ScoredDestination,
  TripLength,
  VibeTag,
} from '../types';

interface ItineraryExtrasProps {
  activeDestination: ScoredDestination;
  itinerary: ItineraryDay[];
  tripLength: TripLength;
  nameA: string;
  nameB: string;
  totalPerPersonCost: number;
}

function formatVibeList(vibes: VibeTag[]): string {
  if (vibes.length === 0) return 'flexible exploring';
  return vibes.slice(0, 2).join(' & ');
}

function getPackingList(
  climate: ScoredDestination['destination']['climate'],
  vibes: VibeTag[]
): string[] {
  const items: string[] = [];
  if (climate === 'cold') {
    items.push('Insulated fleece jacket', 'Warm wool socks & beanie');
  } else if (climate === 'mild') {
    items.push('Light windbreaker layer', 'Breathable cotton tees');
  } else {
    items.push('Linen / airy outfits', 'SPF 50 sunscreen & shades');
  }

  if (vibes.includes('mountains') || vibes.includes('adventure')) {
    items.push('Grippy trail shoes');
  }
  if (vibes.includes('beaches')) {
    items.push('Quick-dry swimwear & towel');
  }
  if (vibes.includes('culture')) {
    items.push('Modest scarf / temple wear');
  }
  if (vibes.includes('food') || vibes.includes('city')) {
    items.push('Daypack & portable charger');
  }
  return Array.from(new Set(items)).slice(0, 6);
}

export function ItineraryExtras({
  activeDestination,
  itinerary,
  tripLength,
  nameA,
  nameB,
  totalPerPersonCost,
}: ItineraryExtrasProps) {
  const { destination, matchedVibesA, matchedVibesB } = activeDestination;
  const balance = calculateItineraryBalance(itinerary);
  const allVibes = Array.from(
    new Set(itinerary.flatMap((d) => d.items.map((i) => i.vibe)))
  );
  const togetherVibes = allVibes.filter(
    (v) => !matchedVibesA.includes(v) || !matchedVibesB.includes(v)
  );
  const packingList = getPackingList(destination.climate, allVibes);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="dtb-glass-blend rounded-[28px] p-6 sm:p-7">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DDF5F0] text-[#047857]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h4 className="text-[18px] font-semibold text-[#0E1A14]">
                Why this blend works for both
              </h4>
              <p className="text-[13px] text-[#4A5A52]">
                Every pick traces back to what each traveller asked for
              </p>
            </div>
          </div>

          <ul className="space-y-3">
            <li className="flex items-center gap-3 rounded-2xl border border-[#DCEAA8] bg-white/85 px-4 py-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#627B24] text-[13px] font-semibold text-white">
                {nameA[0].toUpperCase()}
              </span>
              <p className="text-[14px] text-[#0E1A14]">
                <span className="font-semibold capitalize">
                  {formatVibeList(matchedVibesA)}
                </span>{' '}
                <span className="text-[#4A5A52]">for {nameA}</span>
              </p>
            </li>

            <li className="flex items-center gap-3 rounded-2xl border border-[#FFC5B5] bg-white/85 px-4 py-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D64632] text-[13px] font-semibold text-white">
                {nameB[0].toUpperCase()}
              </span>
              <p className="text-[14px] text-[#0E1A14]">
                <span className="font-semibold capitalize">
                  {formatVibeList(matchedVibesB)}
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
    </div>
  );
}
