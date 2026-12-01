import { useState } from 'react';
import { Flag, Heart, ShieldAlert, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import type { PersonRole, ReactionEntry, ReactionType } from '../types';

interface ReactionBarProps {
  targetId: string;
  destinationName: string;
  myRole: PersonRole;
  reactions: ReactionEntry[];
  nameA: string;
  nameB: string;
  onReact: (reaction: ReactionType) => void;
}

const REACTION_OPTIONS: Array<{
  value: ReactionType;
  label: string;
  icon: typeof ThumbsUp;
  activeClass: string;
}> = [
  {
    value: 'like',
    label: 'Like',
    icon: ThumbsUp,
    activeClass: 'border-[#0E7490] bg-cyan-50 text-[#0E7490]',
  },
  {
    value: 'love_it',
    label: 'Love it',
    icon: Heart,
    activeClass: 'border-[#EA580C] bg-orange-50 text-[#EA580C]',
  },
  {
    value: 'not_for_me',
    label: 'Not for me',
    icon: ThumbsDown,
    activeClass: 'border-rose-400 bg-rose-50 text-rose-700',
  },
];

function formatReactionLabel(reaction?: ReactionType): string {
  if (reaction === 'like') return '👍 Like';
  if (reaction === 'love_it') return '❤️ Love it';
  if (reaction === 'not_for_me') return '👎 Not for me';
  return 'No reaction yet';
}

export function ReactionBar({
  targetId,
  destinationName,
  myRole,
  reactions,
  nameA,
  nameB,
  onReact,
}: ReactionBarProps) {
  const partnerRole: PersonRole = myRole === 'A' ? 'B' : 'A';
  const myReaction = reactions.find(
    (r) => r.targetId === targetId && r.role === myRole
  )?.reaction;
  const partnerReaction = reactions.find(
    (r) => r.targetId === targetId && r.role === partnerRole
  )?.reaction;
  const partnerName = partnerRole === 'A' ? nameA : nameB;

  return (
    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
      <div>
        <div className="text-xs font-bold text-slate-900">
          Quick Reactions — {destinationName}
        </div>
        <p className="text-[11px] text-slate-500">
          {partnerName}:{' '}
          <span className="font-semibold text-slate-700">
            {formatReactionLabel(partnerReaction)}
          </span>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {REACTION_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = myReaction === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onReact(opt.value)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? opt.activeClass
                  : 'border-slate-200 bg-[#FAF6F0]/60 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface ReportModalProps {
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
  onLeaveAfterReport: () => Promise<void>;
}

const REPORT_REASONS = [
  'Inappropriate display name',
  'Spam or automated bot behavior',
  'Unwanted repeated resets',
  'Other safety concern',
];

export function ReportModal({
  onClose,
  onSubmit,
  onLeaveAfterReport,
}: ReportModalProps) {
  const [selectedReason, setSelectedReason] = useState(REPORT_REASONS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSend = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(selectedReason);
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Report traveler"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-5 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Flag className="h-4 w-4 text-rose-600" />
            Report Session
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="space-y-4 text-xs">
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>
                Report recorded. You can leave this trip immediately if you
                prefer.
              </span>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => void onLeaveAfterReport()}
                className="rounded-xl bg-rose-600 px-3.5 py-2 font-bold text-white hover:bg-rose-700"
              >
                Leave trip
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              Choose a reason to flag this room for review:
            </p>
            <div className="space-y-2">
              {REPORT_REASONS.map((reason) => (
                <label
                  key={reason}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    selectedReason === reason
                      ? 'border-rose-300 bg-rose-50 text-rose-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="report-reason"
                    checked={selectedReason === reason}
                    onChange={() => setSelectedReason(reason)}
                    className="accent-rose-600"
                  />
                  {reason}
                </label>
              ))}
            </div>

            {error && (
              <p className="text-xs font-semibold text-rose-600">{error}</p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSend()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
