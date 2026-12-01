import {
  CalendarDays,
  Check,
  Compass,
  MapPin,
  SlidersHorizontal,
} from 'lucide-react';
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
    icon: SlidersHorizontal,
  },
  {
    id: 'results',
    label: 'Destinations',
    subtitle: 'Ranked matches',
    icon: Compass,
  },
  {
    id: 'itinerary',
    label: 'Itinerary',
    subtitle: 'Balanced day plan',
    icon: CalendarDays,
  },
  {
    id: 'map_cost',
    label: 'Map & Cost',
    subtitle: 'Pins & INR split',
    icon: MapPin,
  },
];

export function Stepper({
  currentStep,
  onStepChange,
  hasResults,
  hasChosenDestination,
}: StepperProps) {
  const activeIdx = Math.max(
    0,
    STEPS.findIndex((s) => s.id === currentStep)
  );
  const progressPct = (activeIdx / (STEPS.length - 1)) * 100;

  return (
    <nav
      aria-label="Trip planning steps"
      className="relative rounded-[28px] border border-white/80 bg-white/75 p-2.5 shadow-[0_14px_40px_-18px_rgba(14,26,20,0.14)] backdrop-blur-xl sm:rounded-full"
    >
      {/* Gradient progress connector track behind pills (desktop) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-12 top-1/2 hidden h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-[#E3E9E5] sm:block"
      >
        <div
          className="h-full rounded-full transition-all duration-300 ease-out"
          style={{
            width: `${progressPct}%`,
            background:
              'linear-gradient(90deg, var(--a-500) 0%, var(--blend-500) 55%, var(--b-500) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          const isActive = currentStep === step.id;
          const isCompleted = idx < activeIdx;
          const isDisabled =
            (step.id === 'results' && !hasResults) ||
            ((step.id === 'itinerary' || step.id === 'map_cost') &&
              !hasChosenDestination);

          return (
            <button
              key={step.id}
              type="button"
              disabled={isDisabled}
              onClick={() => onStepChange(step.id)}
              className={`dtb-spring group flex items-center gap-3 rounded-full px-3.5 py-2.5 text-left ${
                isActive
                  ? 'bg-[#0E1A14] text-white shadow-[0_12px_28px_-8px_rgba(15,157,138,0.6),0_0_0_3px_rgba(15,157,138,0.16)]'
                  : isDisabled
                    ? 'cursor-not-allowed bg-white/60 opacity-45'
                    : isCompleted
                      ? 'border border-[#B3E8DE] bg-[#EFFCF9] text-[#0E1A14] hover:-translate-y-0.5'
                      : 'border border-[#DCE4DF] bg-white text-[#0E1A14] hover:-translate-y-0.5 hover:border-[#0F9D8A]/60'
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition ${
                  isActive
                    ? 'bg-gradient-to-br from-[#0F9D8A] to-[#047857] text-white shadow-[0_0_16px_rgba(15,157,138,0.55)]'
                    : isCompleted
                      ? 'bg-[#0F9D8A] text-white'
                      : 'bg-[#F0F4F1] text-[#0E1A14] group-hover:bg-[#DDF5F0] group-hover:text-[#047857]'
                }`}
              >
                {isCompleted ? (
                  <Check className="h-4 w-4 stroke-[2.5]" />
                ) : (
                  <Icon className="h-4 w-4" />
                )}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[13px] font-semibold">
                  <span
                    className={
                      isActive
                        ? 'text-[#7FD6C6]'
                        : isCompleted
                          ? 'text-[#047857]'
                          : 'text-[#4A5A52]'
                    }
                  >
                    {idx + 1}.
                  </span>
                  <span className="truncate">{step.label}</span>
                </div>
                <p
                  className={`hidden truncate text-[12px] sm:block ${
                    isActive ? 'text-[#B3C3BB]' : 'text-[#4A5A52]'
                  }`}
                >
                  {step.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
