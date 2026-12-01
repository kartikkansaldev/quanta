import { useState } from 'react';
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
  Building2,
  Check,
  Compass,
  Flame,
  GripVertical,
  Landmark,
  Moon,
  Mountain,
  RotateCcw,
  Scale,
  Sparkles,
  Trees,
  Utensils,
  Waves,
} from 'lucide-react';
import { formatINR } from '../lib/currency';
import { calculateItineraryBalance } from '../lib/itinerary';
import type {
  ActivityAttribution,
  ItineraryDay,
  ItineraryItem,
  VibeTag,
} from '../types';

interface ItineraryBoardProps {
  itinerary: ItineraryDay[];
  nameA: string;
  nameB: string;
  onChange: (updated: ItineraryDay[]) => void;
  onRegenerate: () => void;
}

const VIBE_ICON: Record<VibeTag, typeof Trees> = {
  nature: Trees,
  food: Utensils,
  mountains: Mountain,
  adventure: Flame,
  culture: Landmark,
  city: Building2,
  beaches: Waves,
  relaxation: Sparkles,
  nightlife: Moon,
};

const TIME_SLOTS = ['09:00 AM', '01:30 PM', '06:00 PM'] as const;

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

function getBadgeInfo(
  attribution: ActivityAttribution,
  nameA: string,
  nameB: string
): { label: string; classes: string; initial: string; dotClass: string } {
  if (attribution === 'A') {
    return {
      label: `${nameA}'s pick`,
      classes: 'bg-[#EEF4D8] text-[#2F4A1E]',
      initial: (nameA.trim()[0] || 'A').toUpperCase(),
      dotClass: 'bg-[#4C641F] text-white',
    };
  }
  if (attribution === 'B') {
    return {
      label: `${nameB}'s pick`,
      classes: 'bg-[#FFE6DF] text-[#8E2A1C]',
      initial: (nameB.trim()[0] || 'B').toUpperCase(),
      dotClass: 'bg-[#B23524] text-white',
    };
  }
  return {
    label: 'Shared pick',
    classes: 'bg-[#DDF5F0] text-[#047857]',
    initial: '★',
    dotClass: 'bg-[#0F9D8A] text-white',
  };
}

function SortableActivityCard({
  item,
  slotIndex,
  nameA,
  nameB,
}: {
  item: ItineraryItem;
  slotIndex: number;
  nameA: string;
  nameB: string;
}) {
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

  const VibeIcon = VIBE_ICON[item.vibe] ?? Compass;
  const isA = item.attribution === 'A';
  const isB = item.attribution === 'B';
  const badge = getBadgeInfo(item.attribution, nameA, nameB);
  const timeLabel = TIME_SLOTS[Math.min(slotIndex, TIME_SLOTS.length - 1)];

  const iconSquareStyle = isA
    ? 'bg-[#EEF4D8] text-[#2F4A1E]'
    : isB
      ? 'bg-[#FFE6DF] text-[#8E2A1C]'
      : 'bg-[#DDF5F0] text-[#047857]';

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`dtb-spring relative overflow-hidden rounded-[22px] border border-white/90 bg-white/92 p-3.5 shadow-[0_10px_28px_-14px_rgba(14,26,20,0.14)] backdrop-blur-md hover:-translate-y-0.5 hover:shadow-[0_16px_36px_-14px_rgba(14,26,20,0.2)] ${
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

      <div className="flex items-start gap-2.5 pl-1.5">
        <button
          type="button"
          aria-label={`Drag ${item.name}`}
          {...attributes}
          {...listeners}
          className="mt-1 cursor-grab touch-none rounded-lg p-1 text-[#8A978F] hover:bg-[#F6F7F2] hover:text-[#0E1A14] active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] ${iconSquareStyle}`}
        >
          <VibeIcon className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[14px] font-semibold leading-snug text-[#0E1A14]">
              {item.name}
            </p>
            <span className="shrink-0 rounded-full bg-[#0E1A14] px-2.5 py-0.5 text-[11px] font-semibold text-white">
              {item.cost === 0 ? 'Free' : formatINR(item.cost)}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.classes}`}
            >
              <span
                className={`flex h-3.5 w-3.5 items-center justify-center rounded-full text-[9px] font-bold ${badge.dotClass}`}
              >
                {badge.initial}
              </span>
              {badge.label}
            </span>
            <span className="rounded-full bg-[#F8F9FB] px-2 py-0.5 text-[11px] font-medium capitalize text-[#4A5A52]">
              {item.vibe} · {timeLabel}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function DayColumn({
  day,
  nameA,
  nameB,
}: {
  day: ItineraryDay;
  nameA: string;
  nameB: string;
}) {
  const containerId = `day-${day.day}`;
  const { setNodeRef, isOver } = useDroppable({ id: containerId });
  const tone = getDayCardTone(day.items);

  return (
    <div
      ref={setNodeRef}
      style={{
        background: tone.bg,
        borderColor: isOver ? '#0F9D8A' : tone.border,
        boxShadow: tone.shadow,
      }}
      className={`flex flex-col rounded-[28px] border p-4 backdrop-blur-md transition ${
        isOver ? 'ring-2 ring-[#0F9D8A]/30' : ''
      }`}
    >
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0E1A14] text-xs font-semibold text-white">
            D{day.day}
          </span>
          <h4 className="text-[15px] font-semibold text-[#0E1A14]">
            Day {day.day}
          </h4>
        </div>
        <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-[#4A5A52] shadow-2xs">
          {day.items.length} {day.items.length === 1 ? 'stop' : 'stops'}
        </span>
      </div>

      <SortableContext
        id={containerId}
        items={day.items.map((i) => i.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex min-h-[120px] flex-1 flex-col gap-2.5">
          {day.items.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-[20px] border border-dashed border-[#CFD9D3] bg-white/60 p-4 text-center text-xs text-[#8A978F]">
              Drop an activity here
            </div>
          ) : (
            day.items.map((item, idx) => (
              <SortableActivityCard
                key={item.id}
                item={item}
                slotIndex={idx}
                nameA={nameA}
                nameB={nameB}
              />
            ))
          )}
        </div>
      </SortableContext>
    </div>
  );
}

export function ItineraryBoard({
  itinerary,
  nameA,
  nameB,
  onChange,
  onRegenerate,
}: ItineraryBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const balance = calculateItineraryBalance(itinerary);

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

  return (
    <div className="space-y-5">
      {/* Balance summary bar */}
      <div className="dtb-glass-blend flex flex-wrap items-center justify-between gap-4 rounded-[28px] p-5">
        <div className="flex items-center gap-3.5">
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-full ${
              balance.isBalanced
                ? 'dtb-balance-pulse bg-[#DDF5F0] text-[#047857]'
                : 'bg-[#FFE6DF] text-[#B23524]'
            }`}
          >
            {balance.isBalanced ? (
              <Check className="h-5 w-5 stroke-[2.5]" />
            ) : (
              <Scale className="h-5 w-5" />
            )}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-[#0E1A14]">
              <span>Activity Mix Balance (max 60% per person)</span>
              {balance.isBalanced && (
                <span className="rounded-full bg-[#047857] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  Fair Split ✓
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-[#EEF4D8] px-2.5 py-0.5 font-semibold text-[#2F4A1E]">
                {nameA}: {balance.percentA}%
              </span>
              <span className="rounded-full bg-[#DDF5F0] px-2.5 py-0.5 font-semibold text-[#047857]">
                Shared: {balance.percentShared}%
              </span>
              <span className="rounded-full bg-[#FFE6DF] px-2.5 py-0.5 font-semibold text-[#8E2A1C]">
                {nameB}: {balance.percentB}%
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onRegenerate}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#CFD9D3] bg-white px-4 py-2 text-xs font-semibold text-[#0E1A14] transition hover:border-[#0F9D8A] hover:text-[#047857]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Day Plan
        </button>
      </div>

      <p className="text-xs font-light text-[#4A5A52]">
        Drag activities by the grip handle to reorder within a day or move them
        across days — changes sync live across devices.
      </p>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {itinerary.map((day) => (
            <DayColumn key={day.day} day={day} nameA={nameA} nameB={nameB} />
          ))}
        </div>

        <DragOverlay>
          {activeItem ? (
            <div className="rotate-2 scale-[1.03] rounded-[22px] border-2 border-[#0F9D8A] bg-white p-4 shadow-[0_24px_55px_-12px_rgba(14,26,20,0.35)]">
              <p className="text-[15px] font-semibold text-[#0E1A14]">
                {activeItem.name}
              </p>
              <p className="mt-0.5 text-[12px] capitalize text-[#4A5A52]">
                {activeItem.vibe} ·{' '}
                {activeItem.cost === 0 ? 'Free' : formatINR(activeItem.cost)}
              </p>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
