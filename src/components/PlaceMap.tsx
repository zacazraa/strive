import { useMemo } from "react";
import { geoDistance, geoInterpolate, geoOrthographic, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";

const SIZE = 320;
const topology = world as unknown as Topology<{ countries: GeometryCollection }>;
const land = feature(topology, topology.objects.countries) as GeoJSON.FeatureCollection;

type Point = { lat: number; lon: number };

/** A small locator: where the place is and, when the airport is known, the
    line of the journey. Drawn here so no map service sees the visitor. */
export function PlaceMap({ place, origin, label }: { place: Point; origin: Point | null; label: string }) {
  const drawing = useMemo(() => {
    const to: [number, number] = [place.lon, place.lat];
    const from: [number, number] | null = origin ? [origin.lon, origin.lat] : null;
    const angle = from ? geoDistance(from, to) : 0;
    // Both ends fit on one face of the globe up to about a third of the way round.
    const showRoute = !!from && angle < 2.2;
    const centre = showRoute && from ? geoInterpolate(from, to)(0.5) : to;
    // Short trips zoom in so the two points do not sit on top of each other.
    const zoom = showRoute ? Math.min(4, Math.max(1, 0.9 / Math.max(Math.sin(angle / 2), 0.2))) : 1.6;
    const projection = geoOrthographic()
      .translate([SIZE / 2, SIZE / 2])
      .scale((SIZE / 2 - 6) * zoom)
      .clipAngle(90)
      .precision(0.3)
      .rotate([-centre[0], -centre[1], 0]);
    const path = geoPath(projection);
    return {
      globe: path({ type: "Sphere" }) ?? "",
      countries: land.features.map((item) => path(item) ?? ""),
      route: showRoute && from ? path({ type: "LineString", coordinates: [from, to] }) ?? "" : "",
      placeAt: projection(to),
      originAt: showRoute && from ? projection(from) : null,
    };
  }, [place.lat, place.lon, origin?.lat, origin?.lon]);

  return (
    <svg className="place-map" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={label}>
      <path className="place-map-sea" d={drawing.globe} />
      <g className="place-map-land">{drawing.countries.map((d, index) => d && <path key={index} d={d} />)}</g>
      {drawing.route && <path className="place-map-route" d={drawing.route} />}
      {drawing.originAt && <circle className="place-map-origin" cx={drawing.originAt[0]} cy={drawing.originAt[1]} r="4" />}
      {drawing.placeAt && <>
        <circle className="place-map-halo" cx={drawing.placeAt[0]} cy={drawing.placeAt[1]} r="11" />
        <circle className="place-map-dot" cx={drawing.placeAt[0]} cy={drawing.placeAt[1]} r="5" />
      </>}
    </svg>
  );
}
