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
import { GripVertical, RotateCcw, Scale } from 'lucide-react';
import { formatINR } from '../lib/currency';
import { calculateItineraryBalance } from '../lib/itinerary';
import type { ActivityAttribution, ItineraryDay, ItineraryItem } from '../types';

interface ItineraryBoardProps {
  itinerary: ItineraryDay[];
  nameA: string;
  nameB: string;
  onChange: (updated: ItineraryDay[]) => void;
  onRegenerate: () => void;
}

function getBadgeInfo(
  attribution: ActivityAttribution,
  nameA: string,
  nameB: string
): { label: string; classes: string } {
  if (attribution === 'A') {
    return {
      label: `${nameA}'s pick`,
      classes: 'bg-cyan-100 text-[#0E7490]',
    };
  }
  if (attribution === 'B') {
    return {
      label: `${nameB}'s pick`,
      classes: 'bg-orange-100 text-[#EA580C]',
    };
  }
  return {
    label: 'Shared pick',
    classes: 'bg-emerald-100 text-emerald-800',
  };
}

function SortableActivityCard({
  item,
  nameA,
  nameB,
}: {
  item: ItineraryItem;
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

  const badge = getBadgeInfo(item.attribution, nameA, nameB);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-start gap-2.5 rounded-xl border bg-white p-3 shadow-xs transition ${
        isDragging
          ? 'border-[#0E7490] opacity-40'
          : 'border-slate-200 hover:border-amber-300'
      }`}
    >
      <button
        type="button"
        aria-label={`Drag ${item.name}`}
        {...attributes}
        {...listeners}
        className="mt-0.5 cursor-grab touch-none rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing"
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.classes}`}
          >
            {badge.label}
          </span>
          <span className="text-[11px] font-semibold text-slate-500">
            {item.cost === 0 ? 'Free' : formatINR(item.cost)}
          </span>
        </div>
        <p className="mt-1 text-xs font-semibold text-slate-900">{item.name}</p>
        <p className="mt-0.5 text-[11px] capitalize text-slate-500">
          Vibe: {item.vibe}
        </p>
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

  return (
    <div
      ref={setNodeRef}
      className={`flex flex-col rounded-2xl border p-3.5 transition ${
        isOver
          ? 'border-[#0E7490] bg-cyan-50/40'
          : 'border-amber-200/80 bg-[#FAF6F0]/70'
      }`}
    >
      <div className="mb-3 flex items-center justify-between">
        <h4 className="text-sm font-bold text-slate-900">Day {day.day}</h4>
        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-500">
          {day.items.length} {day.items.length === 1 ? 'activity' : 'activities'}
        </span>
      </div>

      <SortableContext
        id={containerId}
        items={day.items.map((i) => i.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex min-h-[110px] flex-1 flex-col gap-2">
          {day.items.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/60 p-3 text-center text-xs text-slate-400">
              Drop an activity here
            </div>
          ) : (
            day.items.map((item) => (
              <SortableActivityCard
                key={item.id}
                item={item}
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
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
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

    if (activeDayIdx === -1 || overDayIdx === -1 || activeDayIdx === overDayIdx) {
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
    <div className="space-y-4">
      {/* Balance summary bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Scale className="h-4 w-4" />
          </span>
          <div>
            <div className="text-xs font-bold text-slate-900">
              Activity Mix Balance (max 60% per person)
            </div>
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-[#0E7490]">
                {nameA}: {balance.percentA}%
              </span>{' '}
              •{' '}
              <span className="font-semibold text-[#EA580C]">
                {nameB}: {balance.percentB}%
              </span>{' '}
              •{' '}
              <span className="font-semibold text-emerald-700">
                Shared: {balance.percentShared}%
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onRegenerate}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#FAF6F0] px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-amber-100"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Day Plan
        </button>
      </div>

      {/* Drag and drop grid */}
      <p className="text-xs text-slate-500">
        Drag activities by the grip handle to reorder within a day or move them across days.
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
            <div className="rounded-xl border border-[#0E7490] bg-white p-3 shadow-lg">
              <p className="text-xs font-semibold text-slate-900">
                {activeItem.name}
              </p>
              <p className="text-[11px] capitalize text-slate-500">
                {activeItem.vibe}
              </p>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
