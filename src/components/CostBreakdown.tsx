import { AlertTriangle, CheckCircle2, Wallet } from 'lucide-react';
import { formatINR } from '../lib/currency';
import type {
  CostBreakdown as CostBreakdownType,
  OriginCity,
  TripLength,
} from '../types';

interface CostBreakdownProps {
  destinationName: string;
  tripLength: TripLength;
  cost: CostBreakdownType;
  budgetA: number;
  budgetB: number;
  nameA: string;
  nameB: string;
  originA: OriginCity;
  originB: OriginCity;
}

export function CostBreakdown({
  destinationName,
  tripLength,
  cost,
  budgetA,
  budgetB,
  nameA,
  nameB,
  originA,
  originB,
}: CostBreakdownProps) {
  const sameOrigin = originA === originB;
  const rows = [
    ...(sameOrigin
      ? [
          {
            label: `Round-trip flights (from ${originA})`,
            value: `${formatINR(cost.flights)} / person`,
          },
        ]
      : [
          {
            label: `${nameA}'s flight (from ${originA})`,
            value: formatINR(cost.flightsA),
          },
          {
            label: `${nameB}'s flight (from ${originB})`,
            value: formatINR(cost.flightsB),
          },
        ]),
    { label: `Stay (${tripLength} days)`, value: `${formatINR(cost.stay)} / person` },
    {
      label: `Food & dining (${tripLength} days)`,
      value: `${formatINR(cost.food)} / person`,
    },
    {
      label: 'Planned activities',
      value: `${formatINR(cost.activities)} / person`,
    },
  ];

  const renderBudgetMeter = (
    personName: string,
    personTotal: number,
    budget: number,
    fits: boolean,
    percent: number,
    barColor: string
  ) => {
    const clampedPct = Math.min(percent, 100);
    return (
      <div className="rounded-[22px] bg-[#F8F9FB] p-3.5">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-800">
            {personName} ({formatINR(personTotal)} / {formatINR(budget)})
          </span>
          <span
            className={`inline-flex shrink-0 items-center gap-1 font-semibold ${
              fits ? 'text-[#047857]' : 'text-rose-600'
            }`}
          >
            {fits ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Fits ({percent}%)
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5" />
                Over ({percent}%)
              </>
            )}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
          <div
            className={`h-full rounded-full transition-all ${
              fits ? barColor : 'bg-rose-500'
            }`}
            style={{ width: `${clampedPct}%` }}
          />
        </div>
      </div>
    );
  };

  return (
    <section className="rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-[0_12px_34px_-16px_rgba(15,23,42,0.08)]">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0F9D8A]/12 text-[#047857]">
            <Wallet className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Cost Estimate — {destinationName}
            </h3>
            <p className="text-xs font-light text-slate-500">
              {tripLength}-day trip breakdown (INR)
            </p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[11px] text-slate-500">
            Group Total (2 people)
          </div>
          <div className="text-lg font-bold text-slate-900">
            {formatINR(cost.totalGroup)}
          </div>
        </div>
      </div>

      <div className="mb-5 space-y-2.5">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between border-b border-slate-100 pb-2 text-xs"
          >
            <span className="text-slate-600">{row.label}</span>
            <span className="font-semibold text-slate-900">{row.value}</span>
          </div>
        ))}
        <div className="flex items-center justify-between pt-1 text-sm font-bold text-[#047857]">
          <span>Avg. estimated total per person</span>
          <span>{formatINR(cost.totalPerPerson)}</span>
        </div>
      </div>

      {(!cost.fitsBudgetA || !cost.fitsBudgetB) && (
        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>
            Estimated cost exceeds at least one budget.{' '}
            <strong>
              Try a shorter trip length or a lower-cost destination.
            </strong>
          </span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {renderBudgetMeter(
          nameA,
          cost.totalPerPersonA,
          budgetA,
          cost.fitsBudgetA,
          cost.percentOfBudgetA,
          'bg-[#047857]'
        )}
        {renderBudgetMeter(
          nameB,
          cost.totalPerPersonB,
          budgetB,
          cost.fitsBudgetB,
          cost.percentOfBudgetB,
          'bg-[#D94E3F]'
        )}
      </div>
    </section>
  );
}
