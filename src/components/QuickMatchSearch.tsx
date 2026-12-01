import { Loader2, PlusCircle, RefreshCw, Shuffle, X } from 'lucide-react';
import { getMatchThreshold } from '../lib/matching';
import type { MatchMode } from '../types';

interface QuickMatchSearchProps {
  mode: MatchMode;
  elapsedSeconds: number;
  timedOut: boolean;
  onCancel: () => void;
  onRetry: () => void;
  onCreatePrivateRoom: () => void;
}

export function QuickMatchSearch({
  mode,
  elapsedSeconds,
  timedOut,
  onCancel,
  onRetry,
  onCreatePrivateRoom,
}: QuickMatchSearchProps) {
  const threshold = getMatchThreshold(elapsedSeconds);
  const progressPct = Math.min(100, Math.round((elapsedSeconds / 60) * 100));

  return (
    <section className="mx-auto max-w-lg rounded-2xl border border-amber-200/80 bg-white p-6 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-50 text-[#0E7490]">
        {timedOut ? (
          <Shuffle className="h-7 w-7 text-[#EA580C]" />
        ) : (
          <Loader2 className="h-7 w-7 animate-spin" />
        )}
      </div>

      <h2 className="text-lg font-extrabold text-slate-900">
        {timedOut ? 'No partner matched within 60 seconds' : 'Searching for a partner...'}
      </h2>

      <p className="mt-1 text-xs text-slate-600">
        Mode:{' '}
        <span className="font-semibold text-slate-800">
          {mode === 'similar'
            ? 'Match with similar tastes'
            : 'Match with opposite tastes'}
        </span>{' '}
        • Compatibility threshold:{' '}
        <span className="font-semibold text-[#0E7490]">
          {threshold === 0 ? 'Any compatible traveler' : `${threshold}%+`}
        </span>
      </p>

      {/* Progress bar toward 60s */}
      <div className="mt-4">
        <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-500">
          <span>Elapsed: {Math.min(elapsedSeconds, 60)}s</span>
          <span>60s window</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all ${
              timedOut ? 'bg-[#EA580C]' : 'bg-[#0E7490]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {!timedOut ? (
        <div className="mt-5 space-y-3">
          <p className="text-[11px] text-slate-500">
            Threshold lowers automatically every 15 seconds to help find a match.
          </p>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
            Cancel
          </button>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0E7490] px-4 py-2.5 text-xs font-bold text-white hover:bg-cyan-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry search
          </button>
          <button
            type="button"
            onClick={onCreatePrivateRoom}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#EA580C] px-4 py-2.5 text-xs font-bold text-white hover:bg-orange-700"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Create a private room
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
      )}
    </section>
  );
}
