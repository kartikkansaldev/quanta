import { Wallet, CheckCircle2, AlertTriangle } from 'lucide-react';
import { formatINR } from '../lib/currency';
import type { CostBreakdown as CostBreakdownType, OriginCity, TripLength } from '../types';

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
    { label: `Food & dining (${tripLength} days)`, value: `${formatINR(cost.food)} / person` },
    { label: 'Planned activities', value: `${formatINR(cost.activities)} / person` },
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
      <div className="rounded-xl bg-[#FAF6F0] p-3">
        <div className="mb-1 flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-800">
            {personName} ({formatINR(personTotal)} / {formatINR(budget)})
          </span>
          <span
            className={`inline-flex shrink-0 items-center gap-1 font-semibold ${
              fits ? 'text-emerald-700' : 'text-rose-600'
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
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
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
    <section className="rounded-2xl border border-amber-200/80 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-[#EA580C]">
            <Wallet className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Cost Estimate — {destinationName}
            </h3>
            <p className="text-xs text-slate-500">
              {tripLength}-day trip breakdown (INR)
            </p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500">Group Total (2 people)</div>
          <div className="text-base font-extrabold text-slate-900">
            {formatINR(cost.totalGroup)}
          </div>
        </div>
      </div>

      <div className="mb-4 space-y-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between border-b border-slate-100 pb-1.5 text-xs"
          >
            <span className="text-slate-600">{row.label}</span>
            <span className="font-semibold text-slate-900">{row.value}</span>
          </div>
        ))}
        <div className="flex items-center justify-between pt-1 text-sm font-bold text-[#0E7490]">
          <span>Avg. estimated total per person</span>
          <span>{formatINR(cost.totalPerPerson)}</span>
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {renderBudgetMeter(
          nameA,
          cost.totalPerPersonA,
          budgetA,
          cost.fitsBudgetA,
          cost.percentOfBudgetA,
          'bg-[#0E7490]'
        )}
        {renderBudgetMeter(
          nameB,
          cost.totalPerPersonB,
          budgetB,
          cost.fitsBudgetB,
          cost.percentOfBudgetB,
          'bg-[#EA580C]'
        )}
      </div>
    </section>
  );
}
