import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Compass, MapPin, SlidersHorizontal } from 'lucide-react';
import { EDITORIAL_PILL_PHOTOS } from '../data/destinationMedia';
import type { WizardStep } from '../types';

interface HowItWorksSectionProps {
  onJumpToStep: (step: WizardStep) => void;
}

const PROCESS_STEPS = [
  {
    num: '01',
    step: 'preferences' as WizardStep,
    title: 'Dual-style preferences',
    body: 'Traveller A (green) and Traveller B (coral) independently pick climates, INR budgets, up to 3 vibes, weights, and dealbreakers.',
    icon: SlidersHorizontal,
    accent: 'bg-[#047857]/10 text-[#047857]',
  },
  {
    num: '02',
    step: 'results' as WizardStep,
    title: 'Fairness-first blending',
    body: '30 India and international spots are scored in real time using Average Happiness or No-One-Unhappy fairness balancing.',
    icon: Compass,
    accent: 'bg-[#0F9D8A]/12 text-[#0F9D8A]',
  },
  {
    num: '03',
    step: 'itinerary' as WizardStep,
    title: 'Balanced day plan',
    body: 'Auto-generated 3, 5, or 7-day itineraries enforce a strict 60% max activity cap per traveller with drag-and-drop editing.',
    icon: CalendarDays,
    accent: 'bg-[#D94E3F]/10 text-[#C84333]',
  },
  {
    num: '04',
    step: 'map_cost' as WizardStep,
    title: 'Pin map & INR split',
    body: 'Explore affinity pins coloured by A, B, and Both alongside origin-adjusted flights, stay, dining, and activity budgets.',
    icon: MapPin,
    accent: 'bg-slate-900/8 text-slate-900',
  },
];

export function HowItWorksSection({ onJumpToStep }: HowItWorksSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true);
      },
      { threshold: 0.12 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className={`dtb-reveal mx-auto max-w-6xl px-4 pb-16 pt-20 sm:px-6 sm:pt-24 ${
        visible ? 'is-visible' : ''
      }`}
    >
      {/* Top Pill Tag + Supporting Note */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs">
          <span className="h-2 w-2 rounded-full bg-[#A9BD58] ring-4 ring-[#A9BD58]/25" />
          How it works
        </div>
        <p className="max-w-xs text-xs font-light leading-relaxed text-slate-500">
          Built so neither traveller settles for a lukewarm compromise—every
          score, pin, and activity stays transparent.
        </p>
      </div>

      {/* Editorial Two-Tone Statement with Inline Pill Photography */}
      <div className="mt-10 max-w-4xl">
        <h2 className="text-[clamp(2rem,5vw,3.9rem)] font-extralight leading-[1.12] tracking-[-0.03em] text-slate-900">
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-2">
            <span>Less</span>
            <span className="inline-block h-[0.95em] w-[2.1em] overflow-hidden rounded-full border border-slate-200 align-middle shadow-sm">
              <img
                src={EDITORIAL_PILL_PHOTOS.mountains}
                alt="Misty alpine mountain ridge"
                className="dtb-duotone-card h-full w-full object-cover"
              />
            </span>
            <span>debating</span>
          </span>
          <span className="block pl-6 text-slate-400 sm:pl-20">
            before you book,
          </span>
          <span className="mt-1 inline-flex flex-wrap items-center gap-x-3 gap-y-2">
            <span>more</span>
            <span className="inline-block h-[0.95em] w-[2.1em] overflow-hidden rounded-full border border-slate-200 align-middle shadow-sm">
              <img
                src={EDITORIAL_PILL_PHOTOS.coast}
                alt="Golden coastal shoreline"
                className="dtb-duotone-card h-full w-full object-cover"
              />
            </span>
            <span>harmony</span>
          </span>
          <span className="block pl-10 text-slate-400 sm:pl-36">
            on the trip.
          </span>
        </h2>
      </div>

      {/* 4 Minimal Rounded Process Cards */}
      <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PROCESS_STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => onJumpToStep(item.step)}
              className="group flex flex-col justify-between rounded-[28px] border border-slate-200/80 bg-white p-6 text-left shadow-[0_10px_30px_-15px_rgba(15,23,42,0.08)] transition duration-300 hover:-translate-y-1 hover:border-[#0F9D8A]/45 hover:shadow-[0_18px_40px_-15px_rgba(15,157,138,0.18)]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-light tracking-widest text-slate-400">
                    {item.num}
                  </span>
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full ${item.accent}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <h3 className="mt-6 text-lg font-medium tracking-tight text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs font-light leading-relaxed text-slate-600">
                  {item.body}
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#047857] group-hover:underline">
                Open step {item.num} →
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
