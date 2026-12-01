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

function createPinIcon(rank: number, isChosen: boolean): L.DivIcon {
  const bg = isChosen ? '#EA580C' : '#0E7490';
  const size = isChosen ? 38 : 30;
  const ring = isChosen
    ? 'box-shadow: 0 0 0 5px rgba(234,88,12,0.28), 0 6px 14px rgba(15,23,42,0.3);'
    : 'box-shadow: 0 4px 10px rgba(15,23,42,0.25);';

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
      font-weight:800;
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
      <div className="flex h-[340px] items-center justify-center rounded-2xl border border-dashed border-amber-300 bg-white/70 text-sm text-slate-500">
        No destinations to display on the map.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-amber-200/80 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-amber-100 bg-[#FAF6F0]/70 px-4 py-2.5 text-xs">
        <span className="font-semibold text-slate-700">
          Interactive Blend Map (Top {destinations.length})
        </span>
        <div className="flex items-center gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#EA580C]" />
            Chosen
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0E7490]" />
            Top match
          </span>
        </div>
      </div>

      <div className="h-[340px] w-full sm:h-[380px]">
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
            return (
              <Marker
                key={item.destination.id}
                position={[item.destination.lat, item.destination.lng]}
                icon={createPinIcon(idx + 1, isChosen)}
                eventHandlers={{
                  click: () => onSelectDestination(item.destination.id),
                }}
              >
                <Popup>
                  <div className="min-w-[200px] space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        #{idx + 1} {item.destination.name}, {item.destination.country}
                      </span>
                      <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        {item.destination.region === 'india'
                          ? 'Domestic'
                          : 'International'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[#0E7490]">
                      <span>{nameA}</span>
                      <span className="font-bold">{item.scoreA}% happy</span>
                    </div>
                    <div className="flex items-center justify-between text-[#EA580C]">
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
