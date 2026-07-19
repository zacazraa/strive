import { useEffect, useMemo, useRef, useState } from "react";
import { geoCircle, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import type { Airport } from "../engine/airports";
import { continentForLocation, continentForMapId, RANGE_KM } from "../engine/range";
import type { TravelRange } from "../types";

const SIZE = 640;
const EARTH_RADIUS_KM = 6371;
const RING_RADII = [RANGE_KM.nearby, RANGE_KM.regional] as const;

type WorldFeature = GeoJSON.Feature<GeoJSON.Geometry, { name?: string }>;

function shortestLongitude(from: number, to: number): number {
  let delta = to - from;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return from + delta;
}

export function DistanceGlobe({ airport, activeRange, onSelect }: {
  airport: Airport | null;
  activeRange: TravelRange | null;
  onSelect: (range: TravelRange) => void;
}) {
  const target = airport ? [-airport.lon, -airport.lat, 0] as [number, number, number] : [0, -18, 0] as [number, number, number];
  const [rotation, setRotation] = useState<[number, number, number]>(target);
  const rotationRef = useRef(rotation);
  const drag = useRef<{ x: number; y: number; rotation: [number, number, number] } | null>(null);
  rotationRef.current = rotation;

  useEffect(() => {
    const start = rotationRef.current;
    const longitudeTarget = shortestLongitude(start[0], target[0]);
    const began = performance.now();
    let frame = 0;
    const animate = (now: number) => {
      const raw = Math.min(1, (now - began) / 900);
      const eased = 1 - Math.pow(1 - raw, 3);
      setRotation([
        start[0] + (longitudeTarget - start[0]) * eased,
        start[1] + (target[1] - start[1]) * eased,
        0,
      ]);
      if (raw < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [airport?.iata]);

  const countries = useMemo(() => {
    const topology = world as unknown as Topology<{ countries: GeometryCollection }>;
    return (feature(topology, topology.objects.countries) as GeoJSON.FeatureCollection).features as WorldFeature[];
  }, []);

  const projection = useMemo(() => geoOrthographic()
    .translate([SIZE / 2, SIZE / 2])
    .scale(292)
    .clipAngle(90)
    .precision(.2)
    .rotate(rotation), [rotation]);
  const path = useMemo(() => geoPath(projection), [projection]);
  const originContinent = airport ? continentForLocation(airport.country, airport.lat, airport.lon) : null;
  const marker = airport ? projection([airport.lon, airport.lat]) : null;

  const ringPaths = airport ? RING_RADII.map((km) => {
    const degrees = km / EARTH_RADIUS_KM * (180 / Math.PI);
    return path(geoCircle().center([airport.lon, airport.lat]).radius(degrees)()) ?? "";
  }) : [];

  const beginDrag = (event: React.PointerEvent<SVGSVGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, rotation };
  };

  const moveDrag = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!drag.current) return;
    const dx = event.clientX - drag.current.x;
    const dy = event.clientY - drag.current.y;
    setRotation([
      drag.current.rotation[0] + dx * .28,
      Math.max(-88, Math.min(88, drag.current.rotation[1] - dy * .28)),
      0,
    ]);
  };

  return <div className="distance-globe-wrap">
    <svg className="distance-globe" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img"
      aria-label={airport ? `Distance map centered on ${airport.name}` : "World distance map"}
      onPointerDown={beginDrag} onPointerMove={moveDrag} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
      <circle className="globe-ocean" cx={SIZE / 2} cy={SIZE / 2} r="292" />
      <path className="globe-graticule" d={path(geoGraticule10()) ?? ""} />
      <g className={`globe-land ${activeRange === "worldwide" ? "is-worldwide" : ""}`}>
        {countries.map((country, index) => {
          const inContinent = activeRange === "continent" && continentForMapId(country.id) === originContinent;
          return <path key={String(country.id ?? index)} className={inContinent ? "is-continent" : ""} d={path(country) ?? ""} />;
        })}
      </g>
      {airport && <>
        <path className={`distance-ring distance-ring-regional ${activeRange === "regional" ? "is-active" : ""}`} d={ringPaths[1]} onClick={() => onSelect("regional")} />
        <path className={`distance-ring distance-ring-nearby ${activeRange === "nearby" ? "is-active" : ""}`} d={ringPaths[0]} onClick={() => onSelect("nearby")} />
        {marker && <g className="airport-marker" transform={`translate(${marker[0]} ${marker[1]})`}>
          <circle r="11" />
          <circle r="3.5" />
        </g>}
      </>}
      <circle className="globe-edge" cx={SIZE / 2} cy={SIZE / 2} r="292" />
    </svg>
    <p className="globe-drag-hint">Drag to rotate</p>
  </div>;
}
