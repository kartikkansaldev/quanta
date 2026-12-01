import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { formatINR } from '../lib/currency';
import type { ScoredDestination } from '../types';

interface ResultsMapProps {
  destinations: ScoredDestination[];
  chosenDestinationId: string | null;
  nameA: string;
  nameB: string;
  onSelectDestination: (destinationId: string) => void;
}

type PinAffinity = 'A' | 'B' | 'both';

function getPinAffinity(item: ScoredDestination): PinAffinity {
  const diff = item.scoreA - item.scoreB;
  if (Math.abs(diff) <= 7) return 'both';
  return diff > 0 ? 'A' : 'B';
}

function createPinIcon(
  rank: number,
  affinity: PinAffinity,
  isChosen: boolean
): L.DivIcon {
  const bg =
    affinity === 'A'
      ? '#047857'
      : affinity === 'B'
        ? '#D94E3F'
        : '#0F9D8A';
  const ringColor =
    affinity === 'A'
      ? 'rgba(4,120,87,0.28)'
      : affinity === 'B'
        ? 'rgba(217,78,63,0.28)'
        : 'rgba(15,157,138,0.3)';
  const size = isChosen ? 40 : 32;
  const ring = isChosen
    ? `box-shadow: 0 0 0 6px ${ringColor}, 0 8px 18px rgba(15,23,42,0.32);`
    : 'box-shadow: 0 4px 12px rgba(15,23,42,0.24);';

  return L.divIcon({
    className: 'dtb-pin-wrapper',
    html: `<div style="
      width:${size}px;
      height:${size}px;
      border-radius:9999px;
      background:${bg};
      color:#fff;
      border:2.5px solid #fff;
      display:flex;
      align-items:center;
      justify-content:center;
      font-weight:700;
      font-size:${isChosen ? 14 : 12}px;
      ${ring}
    ">${rank}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function MapBoundsController({
  points,
}: {
  points: Array<[number, number]>;
}) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 6, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 6, animate: true });
  }, [map, points]);

  return null;
}

export function ResultsMap({
  destinations,
  chosenDestinationId,
  nameA,
  nameB,
  onSelectDestination,
}: ResultsMapProps) {
  const points = useMemo<Array<[number, number]>>(
    () => destinations.map((d) => [d.destination.lat, d.destination.lng]),
    [destinations]
  );

  if (destinations.length === 0) {
    return (
      <div className="flex h-[360px] items-center justify-center rounded-[28px] border border-dashed border-slate-300 bg-white/80 text-sm text-slate-500">
        No destinations to display on the map.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_12px_34px_-16px_rgba(15,23,42,0.08)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#F8F9FB] px-5 py-3 text-xs">
        <span className="font-semibold text-slate-800">
          Interactive Blend Map (Top {destinations.length})
        </span>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#047857]" />
            {nameA} (A)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D94E3F]" />
            {nameB} (B)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0F9D8A]" />
            Both
          </span>
        </div>
      </div>

      <div className="h-[340px] w-full sm:h-[390px]">
        <MapContainer
          center={points[0]}
          zoom={4}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapBoundsController points={points} />

          {destinations.map((item, idx) => {
            const isChosen = item.destination.id === chosenDestinationId;
            const affinity = getPinAffinity(item);
            return (
              <Marker
                key={item.destination.id}
                position={[item.destination.lat, item.destination.lng]}
                icon={createPinIcon(idx + 1, affinity, isChosen)}
                eventHandlers={{
                  click: () => onSelectDestination(item.destination.id),
                }}
              >
                <Popup>
                  <div className="min-w-[210px] space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        #{idx + 1} {item.destination.name},{' '}
                        {item.destination.country}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                        {affinity === 'A'
                          ? `Favors ${nameA}`
                          : affinity === 'B'
                            ? `Favors ${nameB}`
                            : 'Both'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[#047857]">
                      <span>{nameA}</span>
                      <span className="font-bold">{item.scoreA}% happy</span>
                    </div>
                    <div className="flex items-center justify-between text-[#C84333]">
                      <span>{nameB}</span>
                      <span className="font-bold">{item.scoreB}% happy</span>
                    </div>
                    <div className="border-t border-slate-100 pt-1 text-slate-700">
                      Est. cost:{' '}
                      <span className="font-bold">
                        {formatINR(item.costEstimate.totalPerPerson)}/person
                      </span>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}
