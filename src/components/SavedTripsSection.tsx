import { BookmarkCheck, CalendarDays, Sparkles, Trash2 } from 'lucide-react';
import { getDestinationMedia } from '../data/destinationMedia';
import { formatINR } from '../lib/currency';
import type { SavedTrip } from '../types';

interface SavedTripsSectionProps {
  savedTrips: SavedTrip[];
  activeDestinationId: string | null;
  onSaveCurrent: () => void;
  onLoadTrip: (trip: SavedTrip) => void;
  onDeleteTrip: (id: string) => void;
}

export function SavedTripsSection({
  savedTrips,
  activeDestinationId,
  onSaveCurrent,
  onLoadTrip,
  onDeleteTrip,
}: SavedTripsSectionProps) {
  return (
    <section
      id="saved-trips"
      className="mx-auto max-w-6xl px-4 pb-20 pt-14 sm:px-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs">
            <span className="h-2 w-2 rounded-full bg-[#0F9D8A] ring-4 ring-[#0F9D8A]/25" />
            Saved trips
          </div>
          <h2 className="mt-4 text-3xl font-extralight tracking-tight text-slate-900 sm:text-4xl">
            Shortlisted blends,
            <span className="block pl-6 text-slate-400 sm:pl-12">
              ready to revisit.
            </span>
          </h2>
        </div>

        <button
          type="button"
          onClick={onSaveCurrent}
          disabled={!activeDestinationId}
          className="inline-flex items-center gap-2 rounded-full bg-[#047857] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0F9D8A] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <BookmarkCheck className="h-4 w-4" />
          Save Current Blend
        </button>
      </div>

      {/* Cards Grid */}
      {savedTrips.length === 0 ? (
        <div className="mt-8 rounded-[28px] border border-dashed border-slate-300 bg-white/70 p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            No saved trips yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Click “Save Current Blend” above to bookmark a destination, balance,
            and itinerary locally.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {savedTrips.map((trip) => {
            const media = getDestinationMedia(
              trip.destinationId,
              trip.destinationName
            );
            return (
              <article
                key={trip.id}
                className="group flex flex-col justify-between overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_12px_32px_-16px_rgba(15,23,42,0.1)] transition hover:-translate-y-0.5 hover:shadow-[0_20px_42px_-16px_rgba(15,157,138,0.18)]"
              >
                <div>
                  <div className="relative h-44 overflow-hidden">
                    <img
                      src={media.imageUrl}
                      alt={media.alt}
                      className="dtb-duotone-card h-full w-full object-cover group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/15 to-transparent" />
                    <div className="dtb-glass-dark absolute left-3.5 top-3.5 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium text-white">
                      <Sparkles className="h-3 w-3 text-[#D8EE85]" />
                      {trip.finalScore}% match
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteTrip(trip.id)}
                      aria-label={`Remove saved trip ${trip.destinationName}`}
                      className="dtb-glass-dark absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full text-white/90 transition hover:bg-rose-600 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <div className="absolute inset-x-4 bottom-3 text-white">
                      <h3 className="text-lg font-semibold leading-tight">
                        {trip.destinationName}, {trip.country}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-white/80">
                        {trip.nameA} &amp; {trip.nameB} · Saved {trip.savedAt}
                      </p>
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-2xl bg-[#047857]/8 px-2 py-2">
                        <div className="text-[10px] font-medium text-[#047857]">
                          {trip.nameA}
                        </div>
                        <div className="text-sm font-bold text-[#047857]">
                          {trip.scoreA}%
                        </div>
                      </div>
                      <div className="rounded-2xl bg-[#D94E3F]/8 px-2 py-2">
                        <div className="text-[10px] font-medium text-[#C84333]">
                          {trip.nameB}
                        </div>
                        <div className="text-sm font-bold text-[#C84333]">
                          {trip.scoreB}%
                        </div>
                      </div>
                      <div className="rounded-2xl bg-[#0F9D8A]/10 px-2 py-2">
                        <div className="text-[10px] font-medium text-[#0F9D8A]">
                          Fairness
                        </div>
                        <div className="text-sm font-bold text-[#0F9D8A]">
                          {trip.fairness}%
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                        {trip.tripLength} Days
                      </span>
                      <span className="font-semibold text-slate-900">
                        {formatINR(trip.totalPerPerson)} / person
                      </span>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 px-5 py-3.5">
                  <button
                    type="button"
                    onClick={() => onLoadTrip(trip)}
                    className="w-full rounded-full bg-slate-950 py-2 text-xs font-semibold text-white transition hover:bg-[#0F9D8A]"
                  >
                    Load into Blender
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
