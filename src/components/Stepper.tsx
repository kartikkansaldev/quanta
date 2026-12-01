import { Compass, MapPin, CalendarDays } from 'lucide-react';
import type { WizardStep } from '../types';

interface StepperProps {
  currentStep: WizardStep;
  onStepChange: (step: WizardStep) => void;
  hasResults: boolean;
  hasChosenDestination: boolean;
}

const STEPS: Array<{
  id: WizardStep;
  label: string;
  subtitle: string;
  icon: typeof Compass;
}> = [
  {
    id: 'preferences',
    label: 'Preferences',
    subtitle: 'Set both styles',
    icon: Compass,
  },
  {
    id: 'results',
    label: 'Results',
    subtitle: 'Top blended spots',
    icon: MapPin,
  },
  {
    id: 'itinerary',
    label: 'Itinerary',
    subtitle: 'Balanced day plan',
    icon: CalendarDays,
  },
];

export function Stepper({
  currentStep,
  onStepChange,
  hasResults,
  hasChosenDestination,
}: StepperProps) {
  return (
    <nav
      aria-label="Trip planning steps"
      className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-white/90 p-2 shadow-sm backdrop-blur"
    >
      {STEPS.map((step, idx) => {
        const Icon = step.icon;
        const isActive = currentStep === step.id;
        const isDisabled =
          (step.id === 'results' && !hasResults) ||
          (step.id === 'itinerary' && !hasChosenDestination);

        return (
          <button
            key={step.id}
            type="button"
            disabled={isDisabled}
            onClick={() => onStepChange(step.id)}
            className={`group flex flex-1 items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-all ${
              isActive
                ? 'bg-[#0E7490] text-white shadow-sm'
                : isDisabled
                  ? 'cursor-not-allowed opacity-45'
                  : 'text-slate-700 hover:bg-[#FAF6F0]'
            }`}
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                isActive
                  ? 'bg-white/20 text-white'
                  : 'bg-amber-100 text-[#EA580C]'
              }`}
            >
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold sm:text-sm">
                <span className="hidden sm:inline">{idx + 1}.</span>
                <span className="truncate">{step.label}</span>
              </div>
              <p
                className={`hidden truncate text-[11px] sm:block ${
                  isActive ? 'text-cyan-100' : 'text-slate-500'
                }`}
              >
                {step.subtitle}
              </p>
            </div>
          </button>
        );
      })}
    </nav>
  );
}
