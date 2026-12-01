import { AlertTriangle, CheckCircle2, Wallet } from 'lucide-react';
import { formatINR } from '../lib/currency';
import { formatDays, formatNights } from './TripDurationControl';
import type {
  CostBreakdown as CostBreakdownType,
  OriginCity,
  TripLength,
} from '../types';

interface CostBreakdownProps {
  destinationName: string;
  tripLength: TripLength;
  tripNights?: number;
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
  tripNights,
  cost,
  budgetA,
  budgetB,
  nameA,
  nameB,
  originA,
  originB,
}: CostBreakdownProps) {
  const days = cost.tripDays || tripLength;
  const nights =
    typeof tripNights === 'number'
      ? tripNights
      : cost.tripNights ?? Math.max(0, days - 1);
  const sameOrigin = originA === originB;
  const isMultiWeek = days > 7 && cost.weeklyBreakdown.length > 1;
  const overBudget = !cost.fitsBudgetA || !cost.fitsBudgetB;
  const fewerDaysTip = days > 6 ? 5 : Math.max(1, Math.floor(days / 2));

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
    {
      label: `Stay (${formatNights(nights)})`,
      value: `${formatINR(cost.stay)} / person`,
    },
    {
      label: `Food & local transport (${formatDays(days)})`,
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
      <div className="rounded-[20px] bg-[#F8F9FB] p-3.5">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-800">
            {personName} ({formatINR(personTotal)} / {formatINR(budget)})
          </span>
          <span
            className={`inline-flex shrink-0 items-center gap-1 font-semibold ${
              fits ? 'text-[#047857]' : 'text-[#C84333]'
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
              {formatDays(days)} · {formatNights(nights)} · Per day avg:{' '}
              <span className="font-semibold text-slate-700">
                {formatINR(cost.perDayAvg)}/person
              </span>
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

      {/* Per-Week View for trips > 7 days */}
      {isMultiWeek ? (
        <div className="mb-5 space-y-2.5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 text-xs">
            <span className="text-slate-600">
              {sameOrigin
                ? `Round-trip flights (${originA})`
                : `Flights (${originA} & ${originB} avg.)`}
            </span>
            <span className="font-semibold text-slate-900">
              {formatINR(cost.flights)} / person
            </span>
          </div>

          {cost.weeklyBreakdown.map((w) => (
            <div
              key={w.week}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F8F9FB] px-3.5 py-2.5 text-xs"
            >
              <div>
                <span className="font-semibold text-slate-900">
                  Week {w.week} (Days {w.startDay}–{w.endDay})
                </span>
                <span className="ml-2 text-slate-500">
                  {formatDays(w.daysCount)} · {formatNights(w.nightsCount)}
                </span>
              </div>
              <span className="font-semibold text-[#047857]">
                {formatINR(w.totalPerPerson)} / person
              </span>
            </div>
          ))}

          <div className="flex items-center justify-between pt-1 text-sm font-bold text-[#047857]">
            <span>Trip total per person ({formatDays(days)})</span>
            <span>{formatINR(cost.totalPerPerson)}</span>
          </div>
        </div>
      ) : (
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
      )}

      {overBudget && (
        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>
            Estimated cost exceeds at least one budget.{' '}
            <strong>
              Try {fewerDaysTip} fewer days or switch to a budget stay.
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
