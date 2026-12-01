import { ArrowUpRight, Compass } from 'lucide-react';

export function FooterSection() {
  return (
    <footer className="border-t border-slate-200/80 bg-white/80 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#0F9D8A]/10 px-3 py-1 text-xs font-medium text-[#047857]">
              <Compass className="h-3.5 w-3.5" />
              Dream Trip Blender · Web app 2026
            </div>
            <p className="mt-4 text-3xl font-extralight tracking-tight text-slate-900 sm:text-4xl">
              Less compromise,
              <span className="block italic text-slate-400">more wander.</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
            <a
              href="#how-it-works"
              className="rounded-full border border-slate-200 px-4 py-2 transition hover:border-slate-900 hover:text-slate-950"
            >
              How it works
            </a>
            <a
              href="#blender"
              className="rounded-full border border-slate-200 px-4 py-2 transition hover:border-slate-900 hover:text-slate-950"
            >
              Blender Wizard
            </a>
            <a
              href="#map-cost"
              className="rounded-full border border-slate-200 px-4 py-2 transition hover:border-slate-900 hover:text-slate-950"
            >
              Map &amp; Cost
            </a>
            <a
              href="#saved-trips"
              className="rounded-full border border-slate-200 px-4 py-2 transition hover:border-slate-900 hover:text-slate-950"
            >
              Saved Trips
            </a>
            <a
              href="#top"
              className="inline-flex items-center gap-1 rounded-full bg-slate-950 px-4 py-2 text-white transition hover:bg-[#0F9D8A]"
            >
              Back to top
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6 text-[11px] text-slate-500">
          <span>
            30 curated India &amp; international destinations · INR cost splits ·
            60% fairness balance
          </span>
          <span>
            Traveller A (<span className="font-semibold text-[#047857]">Green</span>) ·
            Traveller B (<span className="font-semibold text-[#C84333]">Coral</span>) ·
            Blended (<span className="font-semibold text-[#0F9D8A]">Teal</span>)
          </span>
        </div>
      </div>
    </footer>
  );
}
