import { CheckCircle2, FileText, Globe2, Home, Lightbulb, Plane, Scale, Sparkles, Sun } from 'lucide-react';
import { formatINR } from '../lib/currency';
import type { AiDestinationExplanation, ScoredDestination } from '../types';

interface DestinationCardProps {
  item: ScoredDestination;
  rank: number;
  nameA: string;
  nameB: string;
  isSelected: boolean;
  aiExplanation?: AiDestinationExplanation | null;
  onSelect: () => void;
  onPlanItinerary: () => void;
}

export function DestinationCard({
  item,
  rank,
  nameA,
  nameB,
  isSelected,
  aiExplanation,
  onSelect,
  onPlanItinerary,
}: DestinationCardProps) {
  const { destination, scoreA, scoreB, finalScore, fairness, explanation, costEstimate } =
    item;
  const isInternational = destination.region === 'international';

  return (
    <article
      onClick={onSelect}
      className={`group relative flex cursor-pointer flex-col justify-between rounded-2xl border p-5 transition-all ${
        isSelected
          ? 'border-[#EA580C] bg-white shadow-md ring-2 ring-[#EA580C]/20'
          : 'border-amber-200/80 bg-white/95 shadow-sm hover:border-[#0E7490]/50 hover:shadow'
      }`}
    >
      <div>
        {/* Header */}
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  isSelected
                    ? 'bg-[#EA580C] text-white'
                    : 'bg-[#0E7490]/10 text-[#0E7490]'
                }`}
              >
                #{rank}
              </span>
              <h3 className="text-base font-bold text-slate-900">
                {destination.name}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {destination.country} • Best: {destination.best_months.slice(0, 3).join(', ')}
            </p>
          </div>
          <div className="rounded-xl bg-[#FAF6F0] px-2.5 py-1 text-right">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Blend
            </div>
            <div className="text-base font-extrabold text-[#0E7490]">
              {finalScore}%
            </div>
          </div>
        </div>

        {/* Region, climate & vibe badges */}
        <div className="mb-3 flex flex-wrap gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              isInternational
                ? 'bg-indigo-50 text-indigo-700'
                : 'bg-emerald-50 text-emerald-700'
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
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium capitalize text-amber-800">
            <Sun className="h-3 w-3" />
            {destination.climate}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
            <Plane className="h-3 w-3" />
            {destination.flight_hours}h flight
          </span>
          {destination.vibes.slice(0, 3).map((v) => (
            <span
              key={v}
              className="rounded-full bg-cyan-50 px-2 py-0.5 text-[11px] font-medium capitalize text-[#0E7490]"
            >
              {v}
            </span>
          ))}
        </div>

        {/* Happiness bars */}
        <div className="mb-3 space-y-2 rounded-xl bg-[#FAF6F0]/80 p-3">
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold">
              <span className="text-[#0E7490]">{nameA}</span>
              <span>{scoreA}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-[#0E7490] transition-all"
                style={{ width: `${scoreA}%` }}
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold">
              <span className="text-[#EA580C]">{nameB}</span>
              <span>{scoreB}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-[#EA580C] transition-all"
                style={{ width: `${scoreB}%` }}
              />
            </div>
          </div>

          {/* Fairness meter */}
          <div className="pt-1">
            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1 font-medium">
                <Scale className="h-3 w-3 text-amber-600" />
                Fairness
              </span>
              <span className="font-bold text-slate-800">{fairness}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${fairness}%` }}
              />
            </div>
          </div>
        </div>

        {/* Explanation: always render template first; fade in AI explanation when available */}
        {aiExplanation ? (
          <div className="dtb-fade-in mb-3 space-y-2">
            <div className="rounded-xl border border-cyan-100 bg-cyan-50/50 p-2.5">
              <div className="mb-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#0E7490]">
                <Sparkles className="h-3 w-3" />
                Why this works for both
              </div>
              <p className="text-xs leading-relaxed text-slate-700">
                {aiExplanation.summary}
              </p>
            </div>
            {aiExplanation.compromiseTip && (
              <div className="flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 px-2.5 py-2 text-[11px] leading-snug text-amber-900">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EA580C]" />
                <span>
                  <strong className="font-semibold">Compromise tip:</strong>{' '}
                  {aiExplanation.compromiseTip}
                </span>
              </div>
            )}
          </div>
        ) : (
          <p className="mb-3 text-xs leading-relaxed text-slate-600">
            {explanation}
          </p>
        )}

        {/* Informational visa/passport note for international destinations */}
        {isInternational && destination.visa_note && (
          <div className="mb-4 flex items-start gap-1.5 rounded-xl border border-indigo-100 bg-indigo-50/70 px-2.5 py-2 text-[11px] leading-snug text-indigo-900">
            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
            <span>{destination.visa_note}</span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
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
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            isSelected
              ? 'bg-[#EA580C] text-white hover:bg-orange-700'
              : 'bg-[#0E7490] text-white hover:bg-cyan-800'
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
              Choose & Plan
            </>
          )}
        </button>
      </div>
    </article>
  );
}
