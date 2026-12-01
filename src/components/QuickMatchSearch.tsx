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
    <section className="dtb-glass-blend mx-auto max-w-lg rounded-[32px] p-7 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#DDF5F0] text-[#047857]">
        {timedOut ? (
          <Shuffle className="h-7 w-7 text-[#D64632]" />
        ) : (
          <Loader2 className="h-7 w-7 animate-spin" />
        )}
      </div>

      <h2 className="text-xl font-medium tracking-tight text-[#0E1A14]">
        {timedOut
          ? 'No partner matched within 60 seconds'
          : 'Searching for a partner...'}
      </h2>

      <p className="mt-1.5 text-xs text-[#4A5A52]">
        Mode:{' '}
        <span className="font-semibold text-[#0E1A14]">
          {mode === 'similar'
            ? 'Match with similar tastes'
            : 'Match with opposite tastes'}
        </span>{' '}
        · Compatibility threshold:{' '}
        <span className="font-semibold text-[#047857]">
          {threshold === 0 ? 'Any compatible traveller' : `${threshold}%+`}
        </span>
      </p>

      <div className="mt-5">
        <div className="mb-1.5 flex justify-between text-[11px] font-semibold text-[#4A5A52]">
          <span>Elapsed: {Math.min(elapsedSeconds, 60)}s</span>
          <span>60s window</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E3EBE7]">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${progressPct}%`,
              background: timedOut
                ? 'linear-gradient(90deg, #FA7C65 0%, #D64632 100%)'
                : 'linear-gradient(90deg, #8FA83A 0%, #0F9D8A 100%)',
            }}
          />
        </div>
      </div>

      {!timedOut ? (
        <div className="mt-6 space-y-3">
          <p className="text-[12px] text-[#4A5A52]">
            Threshold lowers automatically every 15 seconds to help find a match.
          </p>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#CFD9D3] bg-white px-5 py-2.5 text-xs font-semibold text-[#0E1A14] hover:border-[#0E1A14]"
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
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#047857] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0F9D8A]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry search
          </button>
          <button
            type="button"
            onClick={onCreatePrivateRoom}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#0E1A14] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0F9D8A]"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Create a private room
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#CFD9D3] bg-white px-5 py-2.5 text-xs font-semibold text-[#4A5A52] hover:text-[#0E1A14]"
          >
            Cancel
          </button>
        </div>
      )}
    </section>
  );
}
