import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Compass,
  DollarSign,
  Heart,
  MapPin,
  Route,
  Sparkles,
} from 'lucide-react';
import {
  getDestinationMedia,
  HERO_CUTOUT_PHOTO,
} from '../data/destinationMedia';
import { formatINR } from '../lib/currency';
import type { ScoredDestination, WizardStep } from '../types';

type HeroTab = 'Destinations' | 'Itinerary' | 'Map' | 'Cost';

interface HeroShowcaseProps {
  topDestination: ScoredDestination | null;
  nameA: string;
  nameB: string;
  tripLength: number;
  onStartBlending: (step?: WizardStep) => void;
}

const HERO_TABS: HeroTab[] = ['Destinations', 'Itinerary', 'Map', 'Cost'];

export function HeroShowcase({
  topDestination,
  nameA,
  nameB,
  tripLength,
  onStartBlending,
}: HeroShowcaseProps) {
  const [scrollY, setScrollY] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<HeroTab>('Destinations');

  useEffect(() => {
    const timer = window.setTimeout(() => setMounted(true), 40);
    const onScroll = () => {
      setScrollY(Math.min(window.scrollY, 700));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const destName = topDestination?.destination.name ?? 'Rishikesh';
  const destCountry = topDestination?.destination.country ?? 'India';
  const destId = topDestination?.destination.id ?? 'rishikesh';
  const scoreA = topDestination?.scoreA ?? 91;
  const scoreB = topDestination?.scoreB ?? 93;
  const matchScore = topDestination?.finalScore ?? 92;
  const perPersonCost = topDestination?.costEstimate.totalPerPerson ?? 32500;
  const destMedia = getDestinationMedia(destId, destName);

  const parallaxProgress = Math.min(scrollY / 500, 1);

  const mapTabToWizardStep = (tab: HeroTab): WizardStep => {
    switch (tab) {
      case 'Destinations':
        return 'results';
      case 'Itinerary':
        return 'itinerary';
      case 'Map':
      case 'Cost':
        return 'map_cost';
    }
  };

  return (
    <section
      aria-label="Dream Trip Blender Hero"
      className="relative min-h-[760px] overflow-hidden bg-gradient-to-r from-[#A9BD58] via-[#3AA77D] to-[#047857] text-white sm:min-h-[840px] lg:min-h-[900px]"
    >
      {/* Atmospheric dual-tone ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 16% 24%, rgba(226, 240, 146, 0.34), transparent 46%), radial-gradient(circle at 86% 22%, rgba(15, 157, 138, 0.42), transparent 52%), linear-gradient(180deg, rgba(4, 30, 24, 0) 64%, rgba(4, 24, 20, 0.46) 100%)',
        }}
      />

      {/* SVG Definitions: Duotone + posterize filter & organic jagged mountain ridge clipPath */}
      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
        <defs>
          <filter id="dtb-hero-duotone" colorInterpolationFilters="sRGB">
            {/* Luminance grayscale */}
            <feColorMatrix
              type="matrix"
              values="
                0.299 0.587 0.114 0 0
                0.299 0.587 0.114 0 0
                0.299 0.587 0.114 0 0
                0     0     0     1 0"
              result="gray"
            />
            {/* Posterized contrast curve */}
            <feComponentTransfer in="gray" result="contrast">
              <feFuncR type="linear" slope="1.55" intercept="-0.22" />
              <feFuncG type="linear" slope="1.55" intercept="-0.22" />
              <feFuncB type="linear" slope="1.55" intercept="-0.22" />
            </feComponentTransfer>
            {/* Map darks (#0B1F19) to olive-teal highlights (#93B65B) */}
            <feComponentTransfer in="contrast">
              <feFuncR type="table" tableValues="0.04 0.14 0.44 0.64" />
              <feFuncG type="table" tableValues="0.11 0.25 0.58 0.76" />
              <feFuncB type="table" tableValues="0.09 0.20 0.36 0.46" />
            </feComponentTransfer>
          </filter>

          <clipPath id="dtb-mountain-cutout" clipPathUnits="objectBoundingBox">
            <path d="M0,1 L0,0.68 L0.05,0.64 L0.08,0.66 L0.12,0.52 L0.16,0.55 L0.21,0.34 L0.24,0.41 L0.27,0.30 L0.31,0.39 L0.35,0.22 L0.38,0.28 L0.42,0.12 L0.45,0.20 L0.48,0.03 L0.51,0.16 L0.54,0.10 L0.58,0.27 L0.61,0.21 L0.65,0.14 L0.69,0.28 L0.73,0.24 L0.77,0.38 L0.81,0.31 L0.85,0.44 L0.89,0.40 L0.93,0.49 L0.97,0.43 L1,0.50 L1,1 Z" />
          </clipPath>
        </defs>
      </svg>

      {/* Top Editorial Navigation & Corner Tag */}
      <header className="relative z-40 mx-auto flex max-w-[1440px] items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
        <nav
          aria-label="Primary sections"
          className="flex flex-wrap items-center gap-1.5 sm:gap-2"
        >
          <a
            href="#how-it-works"
            className="rounded-full bg-black/15 px-3 py-1.5 text-xs font-medium text-white/95 backdrop-blur-md transition hover:bg-black/25"
          >
            How it works
          </a>
          <a
            href="#blender"
            className="rounded-full bg-black/15 px-3 py-1.5 text-xs font-medium text-white/95 backdrop-blur-md transition hover:bg-black/25"
          >
            The Blender
          </a>
          <a
            href="#map-cost"
            className="hidden rounded-full bg-black/15 px-3 py-1.5 text-xs font-medium text-white/95 backdrop-blur-md transition hover:bg-black/25 sm:inline-flex"
          >
            Map &amp; Cost
          </a>
          <a
            href="#saved-trips"
            className="hidden rounded-full bg-black/15 px-3 py-1.5 text-xs font-medium text-white/95 backdrop-blur-md transition hover:bg-black/25 sm:inline-flex"
          >
            Saved trips
          </a>
        </nav>

        <div className="flex items-center gap-3">
          <span className="text-xs font-light tracking-wide text-white/90 sm:text-sm">
            Web app · 2026
          </span>
        </div>
      </header>

      {/* Giant Ultra-Light Wordmark (sits BEHIND the mountain cut-out for depth) */}
      <div
        className="relative z-10 mx-auto max-w-[1440px] px-4 pt-6 sm:px-8 sm:pt-8"
        style={{
          transform: `translate3d(0, ${
            mounted ? scrollY * 0.16 : 26
          }px, 0)`,
          opacity: mounted ? Math.max(0.25, 1 - parallaxProgress * 0.65) : 0,
          transition: 'opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <h1 className="select-none text-center text-[clamp(3.3rem,10.5vw,9.2rem)] font-extralight leading-[0.88] tracking-[-0.045em] text-white drop-shadow-[0_4px_24px_rgba(4,34,26,0.12)]">
          Dream Trip
          <span className="block">Blender</span>
        </h1>
      </div>

      {/* Duotone Posterized Landscape Cut-out rising from bottom & overlapping wordmark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[66%] sm:h-[71%]"
        style={{
          transform: `translate3d(0, ${scrollY * 0.06}px, 0) scale(${
            1 + parallaxProgress * 0.025
          })`,
        }}
      >
        <div
          className="relative h-full w-full"
          style={{ clipPath: 'url(#dtb-mountain-cutout)' }}
        >
          <img
            src={HERO_CUTOUT_PHOTO}
            alt=""
            className="h-full w-full object-cover object-center"
            style={{ filter: 'url(#dtb-hero-duotone)' }}
          />
          {/* Left-to-right duotone color wash matching olive-lime -> teal background */}
          <div
            className="absolute inset-0 mix-blend-color"
            style={{
              background:
                'linear-gradient(90deg, rgba(169,189,88,0.88) 0%, rgba(15,157,138,0.75) 100%)',
            }}
          />
          {/* Subtle halftone & posterized grain texture */}
          <div className="dtb-halftone-grain absolute inset-0 opacity-55 mix-blend-overlay" />
          {/* Deep bottom vignette for phone contrast & corner legibility */}
          <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#061814]/80 via-[#061814]/35 to-transparent" />
        </div>
      </div>

      {/* Three Glassmorphic Phone Mockups at the Bottom of the Hero */}
      <div className="relative z-30 mx-auto mt-10 flex max-w-6xl items-end justify-center px-4 pb-0 pt-4 sm:mt-16 md:mt-20">
        {/* LEFT TILTED PHONE: Traveller Preferences */}
        <div
          className="hidden w-[250px] shrink-0 translate-y-12 overflow-hidden rounded-[36px] border-[5px] border-slate-900/90 bg-[#F8F9FB]/92 text-slate-900 shadow-[0_30px_70px_rgba(4,24,20,0.48)] lg:block xl:w-[272px]"
          style={{
            transform: `translate3d(${
              mounted ? -parallaxProgress * 18 : -40
            }px, 46px, 0) rotate(${-8 - parallaxProgress * 2}deg)`,
            opacity: mounted ? 1 : 0,
            transition:
              'transform 0.85s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.85s ease',
          }}
        >
          <div
            className="relative h-[430px] p-4"
            style={{
              background:
                'radial-gradient(circle at 80% 10%, rgba(169,189,88,0.34), transparent 52%), radial-gradient(circle at 15% 85%, rgba(15,157,138,0.22), transparent 55%), #F8F9FB',
            }}
          >
            {/* Status Bar */}
            <div className="mb-3 flex items-center justify-between px-1 text-[10px] font-semibold text-slate-800">
              <span>9:41</span>
              <span className="h-3.5 w-14 rounded-full bg-slate-900" />
              <span>5G</span>
            </div>

            <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Step 01 · Dual input
            </p>
            <h2 className="mt-0.5 text-lg font-light leading-tight text-slate-500">
              SET YOUR
              <span className="block font-medium text-slate-900">
                TRAVEL VIBES
              </span>
            </h2>

            {/* Traveller A Frosted Card */}
            <div className="dtb-glass mt-3 rounded-[24px] p-3 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#047857]">
                  <span className="h-2 w-2 rounded-full bg-[#047857]" />
                  {nameA} (Traveller A)
                </span>
                <span className="rounded-full bg-[#047857]/10 px-2 py-0.5 text-[10px] font-semibold text-[#047857]">
                  ₹65k
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {['Cold / Mild', 'Mountains', 'Adventure'].map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full bg-[#047857] px-2 py-0.5 text-[9px] font-medium text-white"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>

            {/* Traveller B Frosted Card */}
            <div className="dtb-glass mt-2.5 rounded-[24px] p-3 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#C84333]">
                  <span className="h-2 w-2 rounded-full bg-[#D94E3F]" />
                  {nameB} (Traveller B)
                </span>
                <span className="rounded-full bg-[#D94E3F]/10 px-2 py-0.5 text-[10px] font-semibold text-[#C84333]">
                  ₹65k
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {['Warm', 'Beaches', 'Food'].map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full bg-[#D94E3F] px-2 py-0.5 text-[9px] font-medium text-white"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>

            {/* Slider Pill */}
            <div className="dtb-glass mt-3 rounded-[22px] p-3">
              <div className="flex items-center justify-between text-[10px] text-slate-600">
                <span>Trip length</span>
                <span className="font-semibold text-slate-900">
                  {tripLength} Days
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200">
                <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#047857] to-[#0F9D8A]" />
              </div>
            </div>
          </div>
        </div>

        {/* CENTER UPRIGHT PHONE: Ranked Destinations + Interactive Pill Tabs */}
        <div
          className="relative z-10 w-[290px] shrink-0 overflow-hidden rounded-[40px] border-[6px] border-slate-950 bg-[#F8F9FB] text-slate-900 shadow-[0_36px_85px_rgba(4,24,20,0.56)] sm:w-[320px]"
          style={{
            transform: `translate3d(0, ${
              mounted ? 20 - parallaxProgress * 12 : 48
            }px, 0)`,
            opacity: mounted ? 1 : 0,
            transition:
              'transform 0.75s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.75s ease',
          }}
        >
          <div
            className="relative flex min-h-[485px] flex-col justify-between p-4 pb-6 sm:p-5"
            style={{
              background:
                'radial-gradient(circle at 82% 14%, rgba(169,189,88,0.44), transparent 50%), radial-gradient(circle at 18% 22%, rgba(15,157,138,0.22), transparent 48%), #F8F9FB',
            }}
          >
            <div>
              {/* iOS Status Bar */}
              <div className="mb-3 flex items-center justify-between px-1 text-[10px] font-semibold text-slate-800">
                <span>9:41</span>
                <span className="h-4 w-20 rounded-full bg-slate-950" />
                <span>5G</span>
              </div>

              {/* Greeting with dual avatars */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#047857] text-[10px] font-bold text-white">
                      {nameA[0]}
                    </span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#D94E3F] text-[10px] font-bold text-white">
                      {nameB[0]}
                    </span>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-500">
                      Blended session
                    </div>
                    <div className="text-[11px] font-semibold text-slate-900">
                      {nameA} &amp; {nameB}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onStartBlending(mapTabToWizardStep(activeTab))}
                  aria-label="Jump to interactive trip blender"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-slate-700 shadow-xs transition hover:bg-slate-900 hover:text-white"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Two-Tone Heading */}
              <h2 className="mt-3 text-[21px] font-light leading-[1.08] tracking-tight text-slate-500">
                DISCOVER YOUR
                <span className="block font-medium text-slate-950">
                  NEXT BLENDED TRIP
                </span>
              </h2>

              {/* Reference Pill Tabs: Destinations / Itinerary / Map / Cost */}
              <div
                role="tablist"
                aria-label="Preview app tabs"
                className="mt-3 flex items-center gap-1 overflow-x-auto pb-1"
              >
                {HERO_TABS.map((tab) => {
                  const selected = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveTab(tab)}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-medium transition ${
                        selected
                          ? 'bg-slate-950 text-white shadow-xs'
                          : 'bg-white/70 text-slate-600 hover:bg-white hover:text-slate-900'
                      }`}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>

              {/* Active Tab Preview Card */}
              {activeTab === 'Destinations' && (
                <div className="dtb-glass mt-2.5 rounded-[26px] p-2.5 shadow-sm">
                  <div className="flex items-center justify-between px-1 pb-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-900">
                        {destName}, {destCountry}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        ★ 4.9 · {matchScore}% blended match
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartBlending('results')}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-slate-800 shadow-xs transition hover:bg-[#0F9D8A] hover:text-white"
                      aria-label={`Explore ${destName}`}
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="relative h-40 overflow-hidden rounded-[20px]">
                    <img
                      src={destMedia.imageUrl}
                      alt={destMedia.alt}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />

                    {/* Floating Glass Chip */}
                    <div className="dtb-glass-dark absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-medium text-white">
                      <Sparkles className="h-2.5 w-2.5 text-[#D8EE85]" />
                      Best of Both Worlds
                    </div>
                    <span className="dtb-glass-dark absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full text-white">
                      <Heart className="h-3 w-3" />
                    </span>

                    {/* A / B / Blended Score Chips */}
                    <div className="absolute inset-x-2 bottom-2 grid grid-cols-3 gap-1.5">
                      <div className="dtb-glass-dark rounded-full px-2 py-1 text-center text-white">
                        <div className="text-[9px] text-emerald-200">
                          {nameA} (A)
                        </div>
                        <div className="text-[11px] font-semibold">
                          {scoreA}%
                        </div>
                      </div>
                      <div className="dtb-glass-dark rounded-full px-2 py-1 text-center text-white">
                        <div className="text-[9px] text-rose-200">
                          {nameB} (B)
                        </div>
                        <div className="text-[11px] font-semibold">
                          {scoreB}%
                        </div>
                      </div>
                      <div className="rounded-full bg-[#0F9D8A]/90 px-2 py-1 text-center text-white backdrop-blur-md">
                        <div className="text-[9px] text-teal-100">Blend</div>
                        <div className="text-[11px] font-semibold">
                          {matchScore}%
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'Itinerary' && (
                <div className="dtb-glass mt-2.5 space-y-2 rounded-[26px] p-3 shadow-sm">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-900">
                    <span>{tripLength}-Day Balanced Plan</span>
                    <span className="rounded-full bg-[#0F9D8A]/15 px-2 py-0.5 text-[9px] text-[#047857]">
                      ≤ 60% cap
                    </span>
                  </div>
                  {[
                    { day: 'Day 1', title: 'Sunrise ridge trek', tag: `${nameA} (A)`, color: 'bg-[#047857]' },
                    { day: 'Day 2', title: 'Riverside food & spa', tag: `${nameB} (B)`, color: 'bg-[#D94E3F]' },
                    { day: 'Day 3', title: 'Sunset kayak & market', tag: 'Both', color: 'bg-[#0F9D8A]' },
                  ].map((item) => (
                    <div
                      key={item.day}
                      className="flex items-center justify-between rounded-2xl bg-white/85 px-3 py-2"
                    >
                      <div>
                        <div className="text-[9px] text-slate-400">
                          {item.day}
                        </div>
                        <div className="text-[11px] font-medium text-slate-800">
                          {item.title}
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9px] font-semibold text-white ${item.color}`}
                      >
                        {item.tag}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'Map' && (
                <div className="dtb-glass mt-2.5 rounded-[26px] p-3 shadow-sm">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-900">
                    <span>Affinity Map Pins</span>
                    <span className="text-[9px] text-slate-500">Top 3</span>
                  </div>
                  <div className="relative mt-2 h-36 overflow-hidden rounded-[20px] bg-gradient-to-br from-emerald-50 via-teal-50 to-slate-100">
                    <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(#0F9D8A_1px,transparent_1px)] [background-size:14px_14px]" />
                    <span className="absolute left-7 top-8 inline-flex items-center gap-1 rounded-full bg-[#047857] px-2 py-1 text-[9px] font-semibold text-white shadow">
                      <MapPin className="h-2.5 w-2.5" /> A: Manali
                    </span>
                    <span className="absolute right-6 top-11 inline-flex items-center gap-1 rounded-full bg-[#D94E3F] px-2 py-1 text-[9px] font-semibold text-white shadow">
                      <MapPin className="h-2.5 w-2.5" /> B: Goa
                    </span>
                    <span className="absolute bottom-6 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-[#0F9D8A] px-2.5 py-1 text-[10px] font-semibold text-white shadow-md ring-4 ring-[#0F9D8A]/25">
                      <Sparkles className="h-2.5 w-2.5" /> Both: {destName}
                    </span>
                  </div>
                </div>
              )}

              {activeTab === 'Cost' && (
                <div className="dtb-glass mt-2.5 space-y-2 rounded-[26px] p-3.5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-900">
                      {destName} Estimate
                    </span>
                    <span className="text-xs font-bold text-[#047857]">
                      {formatINR(perPersonCost)}/p
                    </span>
                  </div>
                  <div className="space-y-1.5 text-[10px] text-slate-600">
                    <div className="flex justify-between rounded-xl bg-white/80 px-2.5 py-1.5">
                      <span>{nameA} budget fit</span>
                      <span className="font-semibold text-[#047857]">Within cap</span>
                    </div>
                    <div className="flex justify-between rounded-xl bg-white/80 px-2.5 py-1.5">
                      <span>{nameB} budget fit</span>
                      <span className="font-semibold text-[#C84333]">Within cap</span>
                    </div>
                    <div className="flex justify-between rounded-xl bg-white/80 px-2.5 py-1.5">
                      <span>Group total (2p)</span>
                      <span className="font-semibold text-slate-900">
                        {formatINR(perPersonCost * 2)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Floating Pill Nav inside Phone */}
            <div className="mt-3 flex items-center justify-center gap-2.5">
              {[
                { tab: 'Destinations' as HeroTab, icon: Compass },
                { tab: 'Itinerary' as HeroTab, icon: Route },
                { tab: 'Map' as HeroTab, icon: MapPin },
                { tab: 'Cost' as HeroTab, icon: DollarSign },
              ].map(({ tab, icon: Icon }) => {
                const isSelected = activeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    aria-label={`Preview ${tab}`}
                    className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                      isSelected
                        ? 'bg-slate-950 text-white shadow-sm'
                        : 'bg-white/85 text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT TILTED PHONE: Itinerary & Map with A / B / Both Pins */}
        <div
          className="hidden w-[250px] shrink-0 translate-y-12 overflow-hidden rounded-[36px] border-[5px] border-slate-900/90 bg-[#F8F9FB]/92 text-slate-900 shadow-[0_30px_70px_rgba(4,24,20,0.48)] lg:block xl:w-[272px]"
          style={{
            transform: `translate3d(${
              mounted ? parallaxProgress * 18 : 40
            }px, 46px, 0) rotate(${8 + parallaxProgress * 2}deg)`,
            opacity: mounted ? 1 : 0,
            transition:
              'transform 0.85s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.85s ease',
          }}
        >
          <div className="relative h-[430px] overflow-hidden bg-slate-900">
            <img
              src={EDITORIAL_LANDSCAPE_FALLBACK}
              alt="Scenic travel route map background"
              className="h-full w-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-slate-950/35 via-transparent to-slate-950/80" />

            {/* Top Glass Header */}
            <div className="absolute inset-x-3 top-4">
              <div className="mb-2 flex items-center justify-between px-1 text-[10px] font-semibold text-white">
                <span>9:41</span>
                <span className="h-3.5 w-14 rounded-full bg-slate-950" />
                <span>5G</span>
              </div>
              <div className="dtb-glass rounded-full px-3 py-1.5 text-center text-[11px] font-medium text-slate-900">
                Pin legend · A · B · Both
              </div>
            </div>

            {/* Coloured Map Pins: A (green), B (coral), Both (teal) */}
            <div className="absolute inset-0">
              <div className="absolute left-7 top-32 flex items-center gap-1 rounded-full bg-[#047857] px-2.5 py-1 text-[10px] font-semibold text-white shadow-lg ring-4 ring-[#047857]/30">
                <span className="h-1.5 w-1.5 rounded-full bg-white" />
                A · Trail
              </div>
              <div className="absolute right-6 top-48 flex items-center gap-1 rounded-full bg-[#D94E3F] px-2.5 py-1 text-[10px] font-semibold text-white shadow-lg ring-4 ring-[#D94E3F]/30">
                <span className="h-1.5 w-1.5 rounded-full bg-white" />
                B · Cove
              </div>
              <div className="absolute left-1/2 top-64 flex -translate-x-1/2 items-center gap-1 rounded-full bg-[#0F9D8A] px-3 py-1.5 text-[10px] font-semibold text-white shadow-lg ring-4 ring-[#0F9D8A]/35">
                <Sparkles className="h-3 w-3" />
                Both · {destName}
              </div>
            </div>

            {/* Bottom Frosted Summary */}
            <div className="dtb-glass absolute inset-x-3 bottom-10 rounded-[24px] p-3 text-slate-900">
              <div className="text-[10px] font-medium text-slate-500">
                Blended route
              </div>
              <div className="mt-0.5 flex items-baseline justify-between">
                <span className="text-sm font-semibold">{destName}</span>
                <span className="text-xs font-bold text-[#047857]">
                  {matchScore}% match
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Corner Editorial Micro-Copy */}
      <div className="relative z-40 mx-auto flex max-w-[1440px] flex-wrap items-end justify-between gap-4 px-5 pb-6 pt-3 sm:px-8 sm:pb-8">
        <div>
          <p className="text-sm font-light leading-snug text-white drop-shadow sm:text-base">
            Less compromise,
            <span className="block italic text-white/95">more wander.</span>
          </p>
        </div>

        <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-5">
          <button
            type="button"
            onClick={() => onStartBlending('preferences')}
            className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-950 shadow-lg transition hover:bg-[#D8EE85]"
          >
            Start Blending
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
          <p className="text-right text-xs font-light tracking-wide text-white/95 drop-shadow sm:text-sm">
            2 travellers · 1 trip · {matchScore}% match
          </p>
        </div>
      </div>
    </section>
  );
}

const EDITORIAL_LANDSCAPE_FALLBACK =
  'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80';
