import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertTriangle,
  Building2,
  Check,
  ChevronDown,
  CloudSun,
  Coffee,
  Compass,
  Flame,
  GripVertical,
  Info,
  Landmark,
  Moon,
  Mountain,
  Plus,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Snowflake,
  Sparkles,
  Sun,
  Trash2,
  Trees,
  Utensils,
  Waves,
} from 'lucide-react';
import { formatINR } from '../lib/currency';
import { calculateItineraryBalance } from '../lib/itinerary';
import type {
  Activity,
  ActivityAttribution,
  Climate,
  Destination,
  ItineraryDay,
  ItineraryItem,
  Preferences,
  VibeTag,
} from '../types';

interface ItineraryBoardProps {
  itinerary: ItineraryDay[];
  nameA: string;
  nameB: string;
  destination?: Destination;
  prefsA?: Preferences;
  prefsB?: Preferences;
  tripNights?: number;
  onChange: (updated: ItineraryDay[]) => void;
  onRegenerate: () => void;
}

const VIBE_ICON: Record<VibeTag, typeof Trees> = {
  nature: Trees,
  food: Utensils,
  mountains: Mountain,
  adventure: Flame,
  culture: Landmark,
  relaxation: Sparkles,
  beaches: Waves,
  city: Building2,
  nightlife: Moon,
};

const VIBE_THEME_WORD: Record<VibeTag, string> = {
  nature: 'Forests & Waterfalls',
  food: 'Local Flavors',
  mountains: 'Peaks & Ridges',
  adventure: 'Active Thrills',
  culture: 'Heritage & Craft',
  relaxation: 'Slow Unwind',
  beaches: 'Coastal Breeze',
  city: 'Urban Strolls',
  nightlife: 'Evening Vibes',
};

const TIME_SLOTS = [
  {
    key: 'morning',
    label: 'Morning',
    time: '9:00 AM · 2 hrs',
    icon: Sun,
    iconColor: 'text-[#B4690E]',
  },
  {
    key: 'afternoon',
    label: 'Afternoon',
    time: '2:00 PM · 2.5 hrs',
    icon: CloudSun,
    iconColor: 'text-[#0F9D8A]',
  },
  {
    key: 'evening',
    label: 'Evening',
    time: '6:30 PM · 2 hrs',
    icon: Moon,
    iconColor: 'text-[#4A5A52]',
  },
] as const;

const WEEKDAYS = ['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];

function getDayTheme(items: ItineraryItem[]): string {
  if (items.length === 0) return 'Open Explorer Day';
  const uniqueVibes = Array.from(new Set(items.map((i) => i.vibe)));
  if (uniqueVibes.length === 1) {
    return VIBE_THEME_WORD[uniqueVibes[0]];
  }
  const first = uniqueVibes[0].charAt(0).toUpperCase() + uniqueVibes[0].slice(1);
  const second = uniqueVibes[1].charAt(0).toUpperCase() + uniqueVibes[1].slice(1);
  return `${first} & ${second}`;
}

function getClimateIcon(climate?: Climate) {
  if (climate === 'cold') return Snowflake;
  if (climate === 'mild') return CloudSun;
  return Sun;
}

function getDayCardTone(items: ItineraryItem[]): {
  bg: string;
  border: string;
  shadow: string;
} {
  let countA = 0;
  let countB = 0;
  let countShared = 0;
  for (const item of items) {
    if (item.attribution === 'A') countA += 1;
    else if (item.attribution === 'B') countB += 1;
    else countShared += 1;
  }

  if (countA > countB && countA >= countShared) {
    return {
      bg: 'linear-gradient(145deg, rgba(255,255,255,0.78) 0%, rgba(238,244,216,0.62) 100%)',
      border: '#DCEAA8',
      shadow: '0 20px 55px -24px rgba(143, 168, 58, 0.45)',
    };
  }
  if (countB > countA && countB >= countShared) {
    return {
      bg: 'linear-gradient(145deg, rgba(255,255,255,0.78) 0%, rgba(255,230,223,0.62) 100%)',
      border: '#FFC5B5',
      shadow: '0 20px 55px -24px rgba(242, 100, 78, 0.42)',
    };
  }
  return {
    bg: 'linear-gradient(145deg, rgba(255,255,255,0.78) 0%, rgba(221,245,240,0.62) 100%)',
    border: '#B3E8DE',
    shadow: '0 20px 55px -24px rgba(15, 157, 138, 0.36)',
  };
}

function getAttributionForActivity(
  activity: Activity,
  prefsA?: Preferences,
  prefsB?: Preferences
): ActivityAttribution {
  const matchA = prefsA ? prefsA.vibes.includes(activity.vibe) : false;
  const matchB = prefsB ? prefsB.vibes.includes(activity.vibe) : false;
  if (matchA && matchB) return 'shared';
  if (matchA) return 'A';
  if (matchB) return 'B';
  return 'shared';
}

interface SortableActivityCardProps {
  item: ItineraryItem;
  slotIndex: number;
  dayNumber: number;
  totalDays: number;
  nameA: string;
  nameB: string;
  canSwap: boolean;
  onMoveToDay: (itemId: string, targetDay: number) => void;
  onSwap: (item: ItineraryItem) => void;
  onRemove: (itemId: string) => void;
}

function SortableActivityCard({
  item,
  slotIndex,
  dayNumber,
  totalDays,
  nameA,
  nameB,
  canSwap,
  onMoveToDay,
  onSwap,
  onRemove,
}: SortableActivityCardProps) {
  const [showInfo, setShowInfo] = useState(false);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const slot = TIME_SLOTS[Math.min(slotIndex, TIME_SLOTS.length - 1)];
  const VibeIcon = VIBE_ICON[item.vibe] ?? Sparkles;

  const isA = item.attribution === 'A';
  const isB = item.attribution === 'B';

  const iconSquareStyle = isA
    ? 'bg-[#EEF4D8] text-[#2F4A1E]'
    : isB
      ? 'bg-[#FFE6DF] text-[#8E2A1C]'
      : 'bg-[#DDF5F0] text-[#047857]';

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`dtb-spring group/card relative overflow-hidden rounded-[22px] border border-white/90 bg-white/92 p-4 shadow-[0_10px_28px_-14px_rgba(14,26,20,0.14)] backdrop-blur-md hover:-translate-y-0.5 hover:shadow-[0_16px_36px_-14px_rgba(14,26,20,0.2)] ${
        isDragging ? 'opacity-35 ring-2 ring-[#0F9D8A]' : ''
      }`}
    >
      {/* Left Ownership Colour Bar */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1.5"
        style={{
          background: isA
            ? 'linear-gradient(180deg, #8FA83A 0%, #4C641F 100%)'
            : isB
              ? 'linear-gradient(180deg, #F2644E 0%, #B23524 100%)'
              : 'linear-gradient(180deg, #8FA83A 0%, #0F9D8A 50%, #F2644E 100%)',
        }}
      />

      <div className="flex items-start gap-3 pl-1.5">
        {/* Category Icon Square (rounded 16px) */}
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] ${iconSquareStyle}`}
        >
          <VibeIcon className="h-5 w-5" />
        </div>

        {/* Main Content */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[15.5px] font-semibold leading-snug text-[#0E1A14]">
                {item.name}
              </p>
              <p className="mt-0.5 text-[13px] font-medium text-[#4A5A52]">
                {slot.time}
              </p>
            </div>

            <span className="shrink-0 rounded-full bg-[#0E1A14] px-3 py-1 text-[12px] font-semibold text-white">
              {item.cost === 0 ? 'Free' : formatINR(item.cost)}
            </span>
          </div>

          {/* Ownership Badge + Vibe Chip */}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {isA && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF4D8] px-2.5 py-1 text-[12px] font-semibold text-[#2F4A1E]">
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#4C641F] text-[10px] font-bold text-white">
                  {nameA[0].toUpperCase()}
                </span>
                {nameA}&apos;s pick
              </span>
            )}

            {isB && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE6DF] px-2.5 py-1 text-[12px] font-semibold text-[#8E2A1C]">
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#B23524] text-[10px] font-bold text-white">
                  {nameB[0].toUpperCase()}
                </span>
                {nameB}&apos;s pick
              </span>
            )}

            {!isA && !isB && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DDF5F0] px-2.5 py-1 text-[12px] font-semibold text-[#047857]">
                <span className="flex -space-x-1.5">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full border border-white bg-[#4C641F] text-[9px] font-bold text-white">
                    {nameA[0].toUpperCase()}
                  </span>
                  <span className="flex h-4 w-4 items-center justify-center rounded-full border border-white bg-[#B23524] text-[9px] font-bold text-white">
                    {nameB[0].toUpperCase()}
                  </span>
                </span>
                Both
              </span>
            )}

            <span className="inline-flex items-center gap-1 rounded-full border border-[#DCE4DF] bg-white px-2.5 py-1 text-[12px] font-medium capitalize text-[#4A5A52]">
              <VibeIcon className="h-3 w-3 text-[#0F9D8A]" />
              {item.vibe}
            </span>
          </div>

          {/* Hover / Accessible Action Row + Move to Day Menu */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF1EE] pt-2.5 opacity-95 transition-opacity sm:opacity-75 sm:group-hover/card:opacity-100 sm:group-focus-within/card:opacity-100">
            <div className="flex flex-wrap items-center gap-1.5">
              {canSwap && (
                <button
                  type="button"
                  onClick={() => onSwap(item)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#F6F7F2] px-2.5 py-1 text-[12px] font-medium text-[#0E1A14] transition hover:bg-[#DDF5F0] hover:text-[#047857]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Swap
                </button>
              )}
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                className="inline-flex items-center gap-1 rounded-full bg-[#F6F7F2] px-2.5 py-1 text-[12px] font-medium text-[#4A5A52] transition hover:bg-[#FFE6DF] hover:text-[#8E2A1C]"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
              <button
                type="button"
                onClick={() => setShowInfo((prev) => !prev)}
                aria-expanded={showInfo}
                className="inline-flex items-center gap-1 rounded-full bg-[#F6F7F2] px-2.5 py-1 text-[12px] font-medium text-[#4A5A52] transition hover:bg-[#EEF4D8] hover:text-[#2F4A1E]"
              >
                <Info className="h-3 w-3" />
                Info
              </button>
            </div>

            {totalDays > 1 && (
              <label className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#4A5A52]">
                <span className="sr-only">Move {item.name} to day</span>
                <select
                  aria-label={`Move ${item.name} to day`}
                  value={dayNumber}
                  onChange={(e) =>
                    onMoveToDay(item.id, Number(e.target.value))
                  }
                  className="rounded-full border border-[#DCE4DF] bg-white px-2.5 py-1 text-[12px] font-medium text-[#0E1A14] outline-none focus:border-[#0F9D8A]"
                >
                  {Array.from({ length: totalDays }, (_, i) => i + 1).map(
                    (d) => (
                      <option key={d} value={d}>
                        {d === dayNumber ? `Day ${d} (here)` : `Move to Day ${d}`}
                      </option>
                    )
                  )}
                </select>
              </label>
            )}
          </div>

          {showInfo && (
            <p className="mt-2 rounded-xl bg-[#F6F7F2] px-3 py-2 text-[13px] text-[#4A5A52]">
              Matched via <strong className="capitalize">{item.vibe}</strong>{' '}
              vibe ({isA ? `${nameA}'s top style` : isB ? `${nameB}'s top style` : 'appeals to both'}). Drag by the handle or use the day menu to reschedule.
            </p>
          )}
        </div>

        {/* Larger Drag Handle */}
        <button
          type="button"
          aria-label={`Drag ${item.name}`}
          {...attributes}
          {...listeners}
          className="flex h-10 w-9 shrink-0 cursor-grab touch-none items-center justify-center rounded-2xl border border-transparent bg-[#F6F7F2] text-[#4A5A52] transition hover:border-[#0F9D8A]/40 hover:bg-[#DDF5F0] hover:text-[#047857] active:cursor-grabbing"
        >
          <GripVertical className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

interface DayTimelineCardProps {
  day: ItineraryDay;
  dayIndex: number;
  totalDays: number;
  climate?: Climate;
  nameA: string;
  nameB: string;
  unusedActivities: Activity[];
  isDragActive: boolean;
  onMoveToDay: (itemId: string, targetDay: number) => void;
  onSwapItem: (item: ItineraryItem) => void;
  onRemoveItem: (itemId: string) => void;
  onAddActivity: (dayNumber: number, activity: Activity) => void;
  onAddSharedSuggestion: (dayNumber: number) => void;
}

function DayTimelineCard({
  day,
  dayIndex,
  totalDays,
  climate,
  nameA,
  nameB,
  unusedActivities,
  isDragActive,
  onMoveToDay,
  onSwapItem,
  onRemoveItem,
  onAddActivity,
  onAddSharedSuggestion,
}: DayTimelineCardProps) {
  const [pickerSlot, setPickerSlot] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true);
      },
      { threshold: 0.08 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const containerId = `day-${day.day}`;
  const { setNodeRef, isOver } = useDroppable({ id: containerId });

  const tone = getDayCardTone(day.items);
  const dayTotal = day.items.reduce((sum, i) => sum + i.cost, 0);
  const dayTheme = getDayTheme(day.items);
  const weekday = WEEKDAYS[dayIndex % WEEKDAYS.length];
  const WeatherIcon = getClimateIcon(climate);
  const dayNumberStr = String(day.day).padStart(2, '0');

  return (
    <div
      ref={cardRef}
      className={`dtb-reveal relative flex gap-4 sm:gap-6 ${
        visible ? 'is-visible' : ''
      }`}
      style={{ transitionDelay: `${Math.min(dayIndex * 70, 280)}ms` }}
    >
      {/* Left Timeline Node & Dotted Route Line */}
      <div className="hidden flex-col items-center pt-5 sm:flex">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-white bg-[#0E1A14] text-[14px] font-semibold text-white shadow-[0_8px_20px_-4px_rgba(15,157,138,0.5)]"
        >
          {dayNumberStr}
        </div>
        {dayIndex < totalDays - 1 && (
          <div
            aria-hidden="true"
            className="mt-2 w-0.5 flex-1 border-l-2 border-dotted border-[#0F9D8A]/45"
          />
        )}
      </div>

      {/* Tinted Glass Day Card */}
      <div
        ref={setNodeRef}
        style={{
          background: tone.bg,
          borderColor: isOver ? '#0F9D8A' : tone.border,
          boxShadow: isOver
            ? '0 0 0 3px rgba(15, 157, 138, 0.25), 0 24px 55px -20px rgba(15, 157, 138, 0.4)'
            : tone.shadow,
        }}
        className={`flex-1 rounded-[28px] border p-5 backdrop-blur-xl transition-all sm:p-7 ${
          isDragActive && !isOver ? 'ring-1 ring-[#0F9D8A]/20' : ''
        }`}
      >
        {/* Day Mini-Header */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/60 pb-4">
          <div className="flex items-center gap-4">
            <span className="text-[48px] font-extralight leading-none tracking-tight text-[#0E1A14]">
              {dayNumberStr}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-[#4A5A52]">
                <span>
                  Day {day.day} · {weekday}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-0.5 text-[12px] font-medium text-[#0E1A14]">
                  <WeatherIcon className="h-3.5 w-3.5 text-[#0F9D8A]" />
                  <span className="capitalize">{climate ?? 'mild'}</span>
                </span>
              </div>
              <h4 className="mt-0.5 text-[18px] font-semibold text-[#0E1A14]">
                {dayTheme}
              </h4>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {day.items.length === 1 && unusedActivities.length > 0 && (
              <button
                type="button"
                onClick={() => onAddSharedSuggestion(day.day)}
                className="dtb-spring inline-flex items-center gap-1.5 rounded-full border border-[#0F9D8A]/35 bg-[#DDF5F0] px-3.5 py-1.5 text-[12px] font-semibold text-[#047857] hover:-translate-y-0.5 hover:bg-[#0F9D8A] hover:text-white"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Add a shared activity?
              </button>
            )}
            <span className="rounded-full bg-white/90 px-3.5 py-1.5 text-[13px] font-semibold text-[#0E1A14] shadow-2xs">
              Day total: {formatINR(dayTotal)}
            </span>
          </div>
        </div>

        {/* Rest / Free Day Card OR Morning / Afternoon / Evening Slots */}
        <SortableContext
          id={containerId}
          items={day.items.map((i) => i.id)}
          strategy={verticalListSortingStrategy}
        >
          {day.isRestDay && day.items.length === 0 ? (
            <div className="space-y-3">
              <div
                className={`flex flex-col items-start justify-between gap-3 rounded-[22px] border border-dashed px-5 py-5 sm:flex-row sm:items-center ${
                  isOver
                    ? 'border-[#0F9D8A] bg-[#DDF5F0]/65'
                    : 'border-[#B3E8DE] bg-white/75'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#DDF5F0] text-[#047857]">
                    <Coffee className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="text-[15.5px] font-semibold text-[#0E1A14]">
                      Rest / free day
                    </div>
                    <p className="text-[13px] text-[#4A5A52]">
                      Slow pace recovery day — cafe morning, local wander, or
                      drop an activity here anytime.
                    </p>
                  </div>
                </div>

                {unusedActivities.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setPickerSlot(pickerSlot === 'rest' ? null : 'rest')
                    }
                    className="shrink-0 rounded-full border border-[#CFD9D3] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#0E1A14] hover:border-[#0F9D8A] hover:text-[#047857]"
                  >
                    + Add optional activity
                  </button>
                )}
              </div>

              {pickerSlot === 'rest' && unusedActivities.length > 0 && (
                <div className="rounded-[20px] border border-[#B3E8DE] bg-white p-3 shadow-md">
                  <div className="mb-2 flex items-center justify-between text-[12px] font-semibold text-[#0E1A14]">
                    <span>Add optional activity to Day {day.day}</span>
                    <button
                      type="button"
                      onClick={() => setPickerSlot(null)}
                      className="text-[#4A5A52] hover:text-[#0E1A14]"
                    >
                      Close
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {unusedActivities.map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => {
                          onAddActivity(day.day, act);
                          setPickerSlot(null);
                        }}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE4DF] bg-[#F6F7F2] px-3 py-2 text-left text-[13px] transition hover:border-[#0F9D8A] hover:bg-[#DDF5F0]/60"
                      >
                        <span className="truncate font-medium text-[#0E1A14]">
                          {act.name}
                        </span>
                        <span className="shrink-0 text-[12px] font-semibold text-[#047857]">
                          {formatINR(act.cost)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3.5">
              {TIME_SLOTS.map((slot, slotIdx) => {
              const item = day.items[slotIdx];
              const SlotIcon = slot.icon;

              if (item) {
                return (
                  <div key={item.id} className="space-y-1.5">
                    <div className="flex items-center gap-1.5 pl-1 text-[12px] font-semibold text-[#4A5A52]">
                      <SlotIcon className={`h-3.5 w-3.5 ${slot.iconColor}`} />
                      <span>{slot.label}</span>
                    </div>
                    <SortableActivityCard
                      item={item}
                      slotIndex={slotIdx}
                      dayNumber={day.day}
                      totalDays={totalDays}
                      nameA={nameA}
                      nameB={nameB}
                      canSwap={unusedActivities.length > 0}
                      onMoveToDay={onMoveToDay}
                      onSwap={onSwapItem}
                      onRemove={onRemoveItem}
                    />
                  </div>
                );
              }

              const isPickerOpen = pickerSlot === slot.key;

              return (
                <div key={slot.key} className="space-y-2">
                  <div className="flex items-center gap-1.5 pl-1 text-[12px] font-semibold text-[#4A5A52]">
                    <SlotIcon className={`h-3.5 w-3.5 ${slot.iconColor}`} />
                    <span>{slot.label}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setPickerSlot(isPickerOpen ? null : slot.key)
                    }
                    className={`flex w-full items-center justify-center gap-2 rounded-[20px] border-2 border-dashed px-4 py-3.5 text-[13px] font-semibold transition ${
                      isOver
                        ? 'border-[#0F9D8A] bg-[#DDF5F0]/60 text-[#047857]'
                        : 'border-[#C8D4CD] bg-white/50 text-[#4A5A52] hover:border-[#0F9D8A] hover:bg-white/85 hover:text-[#047857]'
                    }`}
                  >
                    <Plus className="h-4 w-4" />
                    <span>
                      {unusedActivities.length > 0
                        ? `+ Add ${slot.label.toLowerCase()} activity or drop here`
                        : 'Drop an activity here'}
                    </span>
                  </button>

                  {isPickerOpen && unusedActivities.length > 0 && (
                    <div className="rounded-[20px] border border-[#B3E8DE] bg-white p-3 shadow-md">
                      <div className="mb-2 flex items-center justify-between text-[12px] font-semibold text-[#0E1A14]">
                        <span>Pick an activity for Day {day.day}</span>
                        <button
                          type="button"
                          onClick={() => setPickerSlot(null)}
                          className="text-[#4A5A52] hover:text-[#0E1A14]"
                        >
                          Close
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {unusedActivities.map((act) => (
                          <button
                            key={act.id}
                            type="button"
                            onClick={() => {
                              onAddActivity(day.day, act);
                              setPickerSlot(null);
                            }}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE4DF] bg-[#F6F7F2] px-3 py-2 text-left text-[13px] transition hover:border-[#0F9D8A] hover:bg-[#DDF5F0]/60"
                          >
                            <span className="truncate font-medium text-[#0E1A14]">
                              {act.name}
                            </span>
                            <span className="shrink-0 text-[12px] font-semibold text-[#047857]">
                              {formatINR(act.cost)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Render any 4th+ items if a user drags extra items into a day */}
            {day.items.slice(TIME_SLOTS.length).map((extra, idx) => (
              <SortableActivityCard
                key={extra.id}
                item={extra}
                slotIndex={TIME_SLOTS.length + idx}
                dayNumber={day.day}
                totalDays={totalDays}
                nameA={nameA}
                nameB={nameB}
                canSwap={unusedActivities.length > 0}
                onMoveToDay={onMoveToDay}
                onSwap={onSwapItem}
                onRemove={onRemoveItem}
              />
            ))}
            </div>
          )}
        </SortableContext>
      </div>
    </div>
  );
}

function NightStayMarker({
  dayNumber,
  totalDays,
  placeName,
  nightlyCost,
}: {
  dayNumber: number;
  totalDays: number;
  placeName: string;
  nightlyCost: number;
}) {
  const stayLabel =
    totalDays > 14
      ? dayNumber <= Math.ceil(totalDays / 3)
        ? `${placeName} · Central Hub`
        : dayNumber <= Math.ceil((totalDays * 2) / 3)
          ? `${placeName} · Scenic Homestay`
          : `${placeName} · Slow Retreat`
      : `Stay in ${placeName}`;

  return (
    <div className="flex items-center gap-4 sm:gap-6">
      <div className="hidden w-11 shrink-0 justify-center sm:flex">
        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#B3E8DE] bg-[#0E1A14] text-[#7FD6C6] shadow-xs">
          <Moon className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#B3E8DE] bg-white/85 px-4 py-1.5 text-[12px] font-semibold text-[#047857] shadow-2xs backdrop-blur-sm">
        <Moon className="h-3.5 w-3.5 text-[#0F9D8A] sm:hidden" />
        <span>
          Night {dayNumber} · {stayLabel}
        </span>
        <span className="text-[#4A5A52]">· {formatINR(nightlyCost)}</span>
      </div>
    </div>
  );
}

export function ItineraryBoard({
  itinerary,
  nameA,
  nameB,
  destination,
  prefsA,
  prefsB,
  tripNights,
  onChange,
  onRegenerate,
}: ItineraryBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [collapsedWeeks, setCollapsedWeeks] = useState<Record<number, boolean>>({});

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const balance = calculateItineraryBalance(itinerary);

  const unusedActivities = useMemo(() => {
    if (!destination) return [];
    const usedIds = new Set(
      itinerary.flatMap((d) => d.items.map((i) => i.activityId))
    );
    return destination.activities.filter((a) => !usedIds.has(a.id));
  }, [destination, itinerary]);

  const findContainer = (id: string): number => {
    if (id.startsWith('day-')) {
      const dayNum = Number(id.replace('day-', ''));
      return itinerary.findIndex((d) => d.day === dayNum);
    }
    return itinerary.findIndex((d) => d.items.some((item) => item.id === id));
  };

  const activeItem = activeId
    ? itinerary.flatMap((d) => d.items).find((i) => i.id === activeId) ?? null
    : null;

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeStr = String(active.id);
    const overStr = String(over.id);

    const activeDayIdx = findContainer(activeStr);
    const overDayIdx = findContainer(overStr);

    if (
      activeDayIdx === -1 ||
      overDayIdx === -1 ||
      activeDayIdx === overDayIdx
    ) {
      return;
    }

    const next = itinerary.map((d) => ({ ...d, items: [...d.items] }));
    const activeItems = next[activeDayIdx].items;
    const overItems = next[overDayIdx].items;

    const activeIndex = activeItems.findIndex((i) => i.id === activeStr);
    if (activeIndex === -1) return;

    const [moved] = activeItems.splice(activeIndex, 1);

    const overIndex = overStr.startsWith('day-')
      ? overItems.length
      : overItems.findIndex((i) => i.id === overStr);

    const insertAt = overIndex >= 0 ? overIndex : overItems.length;
    overItems.splice(insertAt, 0, moved);

    onChange(next);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;

    const activeStr = String(active.id);
    const overStr = String(over.id);

    const activeDayIdx = findContainer(activeStr);
    const overDayIdx = findContainer(overStr);

    if (activeDayIdx === -1 || overDayIdx === -1) return;

    if (activeDayIdx === overDayIdx) {
      const dayItems = itinerary[activeDayIdx].items;
      const oldIndex = dayItems.findIndex((i) => i.id === activeStr);
      const newIndex = dayItems.findIndex((i) => i.id === overStr);

      if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
        const next = itinerary.map((d, idx) =>
          idx === activeDayIdx
            ? { ...d, items: arrayMove(d.items, oldIndex, newIndex) }
            : d
        );
        onChange(next);
      }
    }
  };

  const handleMoveToDay = (itemId: string, targetDay: number) => {
    const sourceIdx = findContainer(itemId);
    const targetIdx = itinerary.findIndex((d) => d.day === targetDay);
    if (sourceIdx === -1 || targetIdx === -1 || sourceIdx === targetIdx) return;

    const next = itinerary.map((d) => ({ ...d, items: [...d.items] }));
    const itemIdx = next[sourceIdx].items.findIndex((i) => i.id === itemId);
    if (itemIdx === -1) return;

    const [moved] = next[sourceIdx].items.splice(itemIdx, 1);
    next[targetIdx].items.push(moved);
    onChange(next);
  };

  const handleRemoveItem = (itemId: string) => {
    const next = itinerary.map((d) => ({
      ...d,
      items: d.items.filter((i) => i.id !== itemId),
    }));
    onChange(next);
  };

  const handleAddActivityToDay = (dayNumber: number, activity: Activity) => {
    const attribution = getAttributionForActivity(activity, prefsA, prefsB);
    const newItem: ItineraryItem = {
      id: `${activity.id}-${Date.now()}`,
      activityId: activity.id,
      name: activity.name,
      vibe: activity.vibe,
      cost: activity.cost,
      attribution,
    };
    const next = itinerary.map((d) =>
      d.day === dayNumber ? { ...d, items: [...d.items, newItem] } : d
    );
    onChange(next);
  };

  const handleAddSharedSuggestion = (dayNumber: number) => {
    if (unusedActivities.length === 0) return;
    const sharedCandidate =
      unusedActivities.find(
        (a) => getAttributionForActivity(a, prefsA, prefsB) === 'shared'
      ) ?? unusedActivities[0];
    handleAddActivityToDay(dayNumber, sharedCandidate);
  };

  const handleSwapItem = (targetItem: ItineraryItem) => {
    if (unusedActivities.length === 0) return;
    const replacement =
      unusedActivities.find(
        (a) =>
          getAttributionForActivity(a, prefsA, prefsB) ===
          targetItem.attribution
      ) ?? unusedActivities[0];

    const newItem: ItineraryItem = {
      id: `${replacement.id}-${Date.now()}`,
      activityId: replacement.id,
      name: replacement.name,
      vibe: replacement.vibe,
      cost: replacement.cost,
      attribution: getAttributionForActivity(replacement, prefsA, prefsB),
    };

    const next = itinerary.map((d) => ({
      ...d,
      items: d.items.map((i) => (i.id === targetItem.id ? newItem : i)),
    }));
    onChange(next);
  };

  const handleShuffleForFairness = () => {
    // Spread activities evenly across days & rebalance toward A/B parity using unused activities if lopsided
    const allItems = itinerary.flatMap((d) => [...d.items]);
    if (allItems.length === 0) return;

    const currentBalance = calculateItineraryBalance(itinerary);
    if (
      !currentBalance.isBalanced &&
      unusedActivities.length > 0 &&
      destination
    ) {
      const overRole =
        currentBalance.countA > currentBalance.countB ? 'A' : 'B';
      const underRole = overRole === 'A' ? 'B' : 'A';
      const swapCandidate =
        unusedActivities.find(
          (a) => getAttributionForActivity(a, prefsA, prefsB) === underRole
        ) ??
        unusedActivities.find(
          (a) => getAttributionForActivity(a, prefsA, prefsB) === 'shared'
        );
      const replaceIdx = allItems.findIndex((i) => i.attribution === overRole);
      if (swapCandidate && replaceIdx !== -1) {
        allItems[replaceIdx] = {
          id: `${swapCandidate.id}-${Date.now()}`,
          activityId: swapCandidate.id,
          name: swapCandidate.name,
          vibe: swapCandidate.vibe,
          cost: swapCandidate.cost,
          attribution: getAttributionForActivity(swapCandidate, prefsA, prefsB),
        };
      }
    }

    // Round-robin distribute across days while alternating A / shared / B order
    const sorted = [
      ...allItems.filter((i) => i.attribution === 'A'),
      ...allItems.filter((i) => i.attribution === 'shared'),
      ...allItems.filter((i) => i.attribution === 'B'),
    ];
    const nextDays: ItineraryDay[] = itinerary.map((d) => ({
      day: d.day,
      items: [],
    }));
    sorted.forEach((item, idx) => {
      nextDays[idx % nextDays.length].items.push(item);
    });

    onChange(nextDays);
    setCelebrateKey((k) => k + 1);
  };

  const leaningName =
    balance.countA > balance.countB ? nameA : nameB;

  const resolvedNights =
    typeof tripNights === 'number'
      ? tripNights
      : Math.max(0, itinerary.length - 1);
  const nightlyStayCost = destination
    ? Math.round(destination.avg_daily_cost * 0.65)
    : 2500;
  const dailyFoodCost = destination
    ? Math.round(destination.avg_daily_cost * 0.35)
    : 1200;
  const placeName = destination?.name ?? 'Destination';
  const isMultiWeek = itinerary.length > 7;
  const isBaseAndExplore = itinerary.length > 14;

  const weekGroups = useMemo(() => {
    const groups: Array<{
      week: number;
      startDay: number;
      endDay: number;
      days: ItineraryDay[];
      activityCount: number;
      weekBalance: ReturnType<typeof calculateItineraryBalance>;
      weekCost: number;
    }> = [];

    for (let i = 0; i < itinerary.length; i += 7) {
      const slice = itinerary.slice(i, i + 7);
      const weekNum = Math.floor(i / 7) + 1;
      const startDay = slice[0].day;
      const endDay = slice[slice.length - 1].day;
      const activityCost = slice.reduce(
        (sum, d) => sum + d.items.reduce((s, item) => s + item.cost, 0),
        0
      );
      const nightsInWeek = Math.max(
        0,
        Math.min(slice.length, resolvedNights - i)
      );
      const weekCost =
        activityCost +
        nightsInWeek * nightlyStayCost +
        slice.length * dailyFoodCost;
      const weekBalance = calculateItineraryBalance(slice);
      groups.push({
        week: weekNum,
        startDay,
        endDay,
        days: slice,
        activityCount: weekBalance.total,
        weekBalance,
        weekCost,
      });
    }
    return groups;
  }, [itinerary, resolvedNights, nightlyStayCost, dailyFoodCost]);

  const toggleWeek = (weekNum: number) => {
    setCollapsedWeeks((prev) => ({ ...prev, [weekNum]: !prev[weekNum] }));
  };

  const renderDayList = (daysToRender: ItineraryDay[]) => (
    <div className="space-y-4">
      {daysToRender.map((day, idx) => {
        const showNightMarker = day.day <= resolvedNights;
        return (
          <div key={day.day} className="space-y-4">
            <DayTimelineCard
              day={day}
              dayIndex={day.day - 1}
              totalDays={itinerary.length}
              climate={destination?.climate}
              nameA={nameA}
              nameB={nameB}
              unusedActivities={unusedActivities}
              isDragActive={activeId !== null}
              onMoveToDay={handleMoveToDay}
              onSwapItem={handleSwapItem}
              onRemoveItem={handleRemoveItem}
              onAddActivity={handleAddActivityToDay}
              onAddSharedSuggestion={handleAddSharedSuggestion}
            />
            {showNightMarker && (
              <NightStayMarker
                dayNumber={day.day}
                totalDays={itinerary.length}
                placeName={placeName}
                nightlyCost={nightlyStayCost}
              />
            )}
            {idx === daysToRender.length - 1 && !showNightMarker && null}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Visual Activity Mix Balance Card */}
      <div className="dtb-glass-blend rounded-[28px] p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h4 className="text-[18px] font-semibold text-[#0E1A14]">
                Activity Mix Balance
              </h4>

              {balance.isBalanced ? (
                <span
                  key={celebrateKey}
                  className="dtb-balance-pulse dtb-confetti-pop inline-flex items-center gap-1.5 rounded-full bg-[#DDF5F0] px-3 py-1 text-[12px] font-semibold text-[#047857]"
                >
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  Fair mix · Looks great! ✦
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[12px] font-semibold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Leaning towards {leaningName}
                </span>
              )}
            </div>
            <p className="text-[13px] text-[#4A5A52]">
              Capped at 60% max per traveller so neither person dominates the
              day plan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="group/shuffle relative">
              <button
                type="button"
                onClick={handleShuffleForFairness}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#B3E8DE] bg-[#EFFCF9] px-4 py-2 text-[13px] font-semibold text-[#047857] transition hover:bg-[#0F9D8A] hover:text-white"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Shuffle for fairness
              </button>
              <span
                role="tooltip"
                className="pointer-events-none absolute -top-10 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#0E1A14] px-3 py-1 text-[11px] font-medium text-white opacity-0 shadow-md transition-opacity group-hover/shuffle:opacity-100 group-focus-within/shuffle:opacity-100"
              >
                Rebalances picks &amp; spreads stops across days
              </span>
            </div>

            <button
              type="button"
              onClick={onRegenerate}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#CFD9D3] bg-white px-4 py-2 text-[13px] font-semibold text-[#0E1A14] transition hover:bg-[#F6F7F2]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Day Plan
            </button>
          </div>
        </div>

        {/* Single Segmented Bar: Lime | Teal | Coral */}
        <div className="mt-5">
          <div className="flex h-4 w-full overflow-hidden rounded-full bg-[#E3EBE7] p-0.5 shadow-inner">
            {balance.percentA > 0 && (
              <div
                className="h-full rounded-l-full transition-all duration-500"
                style={{
                  width: `${balance.percentA}%`,
                  background: 'linear-gradient(90deg, #8FA83A 0%, #6D8528 100%)',
                }}
              />
            )}
            {balance.percentShared > 0 && (
              <div
                className="h-full transition-all duration-500"
                style={{
                  width: `${balance.percentShared}%`,
                  background: 'linear-gradient(90deg, #0F9D8A 0%, #047857 100%)',
                }}
              />
            )}
            {balance.percentB > 0 && (
              <div
                className="h-full rounded-r-full transition-all duration-500"
                style={{
                  width: `${balance.percentB}%`,
                  background: 'linear-gradient(90deg, #F2644E 0%, #D64632 100%)',
                }}
              />
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px] font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[#2F4A1E]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#8FA83A]" />
              {nameA}: {balance.percentA}%
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#047857]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0F9D8A]" />
              Both: {balance.percentShared}%
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#8E2A1C]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F2644E]" />
              {nameB}: {balance.percentB}%
            </span>
          </div>
        </div>
      </div>

      {/* Base-and-explore suggestion chip for trips > 14 days */}
      {isBaseAndExplore && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[#B3E8DE] bg-[#EFFCF9] px-5 py-3.5 text-[13px]">
          <div className="flex items-center gap-2.5">
            <Compass className="h-4 w-4 shrink-0 text-[#047857]" />
            <span className="font-semibold text-[#0E1A14]">
              Base-and-explore plan:
            </span>
            <span className="text-[#4A5A52]">
              3 relaxed bases (Days 1–{Math.ceil(itinerary.length / 3)}, Days{' '}
              {Math.ceil(itinerary.length / 3) + 1}–
              {Math.ceil((itinerary.length * 2) / 3)}, Days{' '}
              {Math.ceil((itinerary.length * 2) / 3) + 1}–{itinerary.length}) with
              rest days built in.
            </span>
          </div>
          <span className="rounded-full bg-[#047857] px-3 py-1 text-[11px] font-semibold text-white">
            3 bases · {itinerary.filter((d) => d.isRestDay).length} rest days
          </span>
        </div>
      )}

      {/* Drag & Drop Day Timeline (Week-grouped if > 7 days) */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        {isMultiWeek ? (
          <div className="space-y-6">
            {/* Week Quick Jump Bar */}
            <div className="flex flex-wrap items-center gap-2">
              {weekGroups.map((wg) => {
                const isCollapsed = Boolean(collapsedWeeks[wg.week]);
                return (
                  <button
                    key={wg.week}
                    type="button"
                    onClick={() => {
                      if (isCollapsed) toggleWeek(wg.week);
                      document
                        .getElementById(`dtb-week-${wg.week}`)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition ${
                      isCollapsed
                        ? 'border-[#CFD9D3] bg-white text-[#4A5A52] hover:border-[#0F9D8A]'
                        : 'border-[#0F9D8A] bg-[#0E1A14] text-white'
                    }`}
                  >
                    Week {wg.week} (D{wg.startDay}–{wg.endDay})
                  </button>
                );
              })}
            </div>

            {weekGroups.map((wg) => {
              const isCollapsed = Boolean(collapsedWeeks[wg.week]);
              return (
                <div
                  key={wg.week}
                  id={`dtb-week-${wg.week}`}
                  className="space-y-4"
                >
                  <button
                    type="button"
                    aria-expanded={!isCollapsed}
                    onClick={() => toggleWeek(wg.week)}
                    className="dtb-glass-blend flex w-full flex-wrap items-center justify-between gap-3 rounded-[24px] px-5 py-4 text-left transition hover:border-[#0F9D8A]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0E1A14] text-[13px] font-semibold text-white">
                        W{wg.week}
                      </span>
                      <div>
                        <div className="text-[16px] font-semibold text-[#0E1A14]">
                          Week {wg.week} · Days {wg.startDay}–{wg.endDay}
                        </div>
                        <div className="text-[12px] text-[#4A5A52]">
                          {wg.activityCount} activities · Est.{' '}
                          {formatINR(wg.weekCost)}/person
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#EEF4D8] px-2.5 py-1 text-[11px] font-semibold text-[#2F4A1E]">
                        {nameA}: {wg.weekBalance.countA}
                      </span>
                      <span className="rounded-full bg-[#DDF5F0] px-2.5 py-1 text-[11px] font-semibold text-[#047857]">
                        Both: {wg.weekBalance.countShared}
                      </span>
                      <span className="rounded-full bg-[#FFE6DF] px-2.5 py-1 text-[11px] font-semibold text-[#8E2A1C]">
                        {nameB}: {wg.weekBalance.countB}
                      </span>
                      <ChevronDown
                        className={`ml-1 h-4 w-4 text-[#0E1A14] transition-transform ${
                          isCollapsed ? '-rotate-90' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {!isCollapsed && renderDayList(wg.days)}
                </div>
              );
            })}
          </div>
        ) : (
          renderDayList(itinerary)
        )}

        <DragOverlay>
          {activeItem ? (
            <div className="rotate-2 scale-[1.03] rounded-[22px] border-2 border-[#0F9D8A] bg-white p-4 shadow-[0_24px_55px_-12px_rgba(14,26,20,0.35)]">
              <p className="text-[15.5px] font-semibold text-[#0E1A14]">
                {activeItem.name}
              </p>
              <p className="mt-0.5 text-[13px] capitalize text-[#4A5A52]">
                {activeItem.vibe} · {formatINR(activeItem.cost)}
              </p>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
