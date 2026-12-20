import { useEffect, useMemo, useRef, useState } from "react";
import { geoEquirectangular, geoGraticule, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { FeatureCollection, GeoJsonProperties, Geometry } from "geojson";
import worldData from "world-atlas/countries-110m.json";

export interface PortInfo {
  key: string;
  label: string;
  shortLabel: string;
  coords: [number, number]; // [lon, lat]
  region: "europe" | "middle_east" | "south_asia" | "se_asia" | "east_asia" | "americas";
}

const PORTS: Record<string, PortInfo> = {
  singapore: {
    key: "singapore",
    label: "Singapore, Singapore",
    shortLabel: "Singapore, SG",
    coords: [103.82, 1.35],
    region: "se_asia",
  },
  rotterdam: {
    key: "rotterdam",
    label: "Rotterdam, Netherlands",
    shortLabel: "Rotterdam, NL",
    coords: [4.48, 51.92],
    region: "europe",
  },
  hamburg: {
    key: "hamburg",
    label: "Hamburg, Germany",
    shortLabel: "Hamburg, DE",
    coords: [9.99, 53.55],
    region: "europe",
  },
  antwerp: {
    key: "antwerp",
    label: "Antwerp, Belgium",
    shortLabel: "Antwerp, BE",
    coords: [4.4, 51.22],
    region: "europe",
  },
  busan: {
    key: "busan",
    label: "Busan, South Korea",
    shortLabel: "Busan, KR",
    coords: [129.04, 35.1],
    region: "east_asia",
  },
  yokohama: {
    key: "yokohama",
    label: "Yokohama, Japan",
    shortLabel: "Yokohama, JP",
    coords: [139.64, 35.44],
    region: "east_asia",
  },
  shanghai: {
    key: "shanghai",
    label: "Shanghai, China",
    shortLabel: "Shanghai, CN",
    coords: [121.47, 31.23],
    region: "east_asia",
  },
  mumbai: {
    key: "mumbai",
    label: "Mumbai, India",
    shortLabel: "Mumbai, IN",
    coords: [72.88, 19.08],
    region: "south_asia",
  },
  dubai: {
    key: "dubai",
    label: "Dubai, UAE",
    shortLabel: "Dubai, AE",
    coords: [55.27, 25.2],
    region: "middle_east",
  },
  houston: {
    key: "houston",
    label: "Houston, USA",
    shortLabel: "Houston, US",
    coords: [-95.36, 29.76],
    region: "americas",
  },
};

export function resolvePortInfo(rawPort: string): PortInfo {
  const clean = rawPort.trim();
  const key = clean.split(",")[0]?.trim().toLowerCase() ?? "";
  if (PORTS[key]) return PORTS[key];
  return {
    key: key || "singapore",
    label: clean.includes(",") ? clean : `${clean}, International Port`,
    shortLabel: clean,
    coords: [103.82, 1.35],
    region: "se_asia",
  };
}

// Maritime sea-lane corridor backbone over navigable oceans & straits (never crossing land)
const MARITIME_NODES: Record<string, [number, number]> = {
  houston: [-94.8, 28.8],
  gulf_mexico: [-84.5, 24.4],
  florida_strait: [-79.2, 25.4],
  north_atlantic_w: [-54.0, 35.5],
  north_atlantic_e: [-16.0, 44.5],
  uk_sw: [-6.5, 49.2],
  english_channel: [-2.5, 50.0],
  dover_strait: [1.6, 51.1],
  north_sea: [3.2, 52.1],
  rotterdam: [4.1, 52.0],
  antwerp: [3.6, 51.5],
  hamburg: [8.4, 54.0],
  biscay: [-9.2, 43.8],
  st_vincent: [-9.6, 36.7],
  gibraltar_west: [-6.8, 35.85],
  gibraltar: [-5.4, 35.95],
  alboran: [2.0, 36.8],
  sicily_strait: [11.6, 37.3],
  east_med: [23.5, 34.2],
  suez_north: [32.35, 31.3],
  suez_south: [32.65, 29.8],
  red_sea: [38.5, 20.5],
  bab_el_mandeb: [43.35, 12.6],
  gulf_aden: [50.5, 12.3],
  hormuz: [56.5, 26.2],
  dubai: [55.2, 25.3],
  arabian_sea: [62.5, 16.5],
  mumbai: [72.6, 18.9],
  sri_lanka_s: [80.2, 5.2],
  bay_of_bengal: [88.5, 6.2],
  andaman: [95.5, 5.8],
  malacca: [100.3, 2.9],
  singapore: [103.82, 1.25],
  singapore_east: [105.2, 1.9],
  south_china_sea_s: [109.5, 8.2],
  south_china_sea_n: [116.5, 18.2],
  taiwan_strait: [120.5, 24.5],
  east_china_sea: [124.8, 29.2],
  shanghai: [122.2, 31.2],
  korea_strait: [128.5, 34.2],
  busan: [129.04, 35.1],
  yokohama: [139.75, 35.35],
};

const MARITIME_EDGES: Array<[string, string]> = [
  ["houston", "gulf_mexico"],
  ["gulf_mexico", "florida_strait"],
  ["florida_strait", "north_atlantic_w"],
  ["north_atlantic_w", "north_atlantic_e"],
  ["north_atlantic_e", "uk_sw"],
  ["north_atlantic_e", "biscay"],
  ["uk_sw", "english_channel"],
  ["uk_sw", "biscay"],
  ["english_channel", "dover_strait"],
  ["dover_strait", "north_sea"],
  ["north_sea", "rotterdam"],
  ["north_sea", "antwerp"],
  ["north_sea", "hamburg"],
  ["biscay", "st_vincent"],
  ["st_vincent", "gibraltar_west"],
  ["gibraltar_west", "gibraltar"],
  ["gibraltar", "alboran"],
  ["alboran", "sicily_strait"],
  ["sicily_strait", "east_med"],
  ["east_med", "suez_north"],
  ["suez_north", "suez_south"],
  ["suez_south", "red_sea"],
  ["red_sea", "bab_el_mandeb"],
  ["bab_el_mandeb", "gulf_aden"],
  ["gulf_aden", "arabian_sea"],
  ["arabian_sea", "hormuz"],
  ["hormuz", "dubai"],
  ["arabian_sea", "mumbai"],
  ["arabian_sea", "sri_lanka_s"],
  ["mumbai", "sri_lanka_s"],
  ["sri_lanka_s", "bay_of_bengal"],
  ["bay_of_bengal", "andaman"],
  ["andaman", "malacca"],
  ["malacca", "singapore"],
  ["singapore", "singapore_east"],
  ["singapore_east", "south_china_sea_s"],
  ["south_china_sea_s", "south_china_sea_n"],
  ["south_china_sea_n", "taiwan_strait"],
  ["taiwan_strait", "east_china_sea"],
  ["east_china_sea", "shanghai"],
  ["east_china_sea", "korea_strait"],
  ["shanghai", "korea_strait"],
  ["korea_strait", "busan"],
  ["korea_strait", "yokohama"],
  ["busan", "yokohama"],
];

function findMaritimeWaypoints(originKey: string, destKey: string): [number, number][] {
  const start = MARITIME_NODES[originKey] ? originKey : "rotterdam";
  const end = MARITIME_NODES[destKey] ? destKey : "singapore";
  if (start === end) return [MARITIME_NODES[start]!];

  const adj = new Map<string, Array<{ to: string; dist: number }>>();
  for (const [a, b] of MARITIME_EDGES) {
    const ca = MARITIME_NODES[a]!;
    const cb = MARITIME_NODES[b]!;
    const dist = Math.hypot(ca[0] - cb[0], ca[1] - cb[1]);
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push({ to: b, dist });
    adj.get(b)!.push({ to: a, dist });
  }

  const distMap = new Map<string, number>([[start, 0]]);
  const prevMap = new Map<string, string>();
  const unvisited = new Set<string>(Object.keys(MARITIME_NODES));

  while (unvisited.size > 0) {
    let curr: string | null = null;
    let best = Infinity;
    for (const node of unvisited) {
      const d = distMap.get(node) ?? Infinity;
      if (d < best) {
        best = d;
        curr = node;
      }
    }
    if (!curr || curr === end || best === Infinity) break;
    unvisited.delete(curr);

    for (const edge of adj.get(curr) ?? []) {
      if (!unvisited.has(edge.to)) continue;
      const alt = best + edge.dist;
      if (alt < (distMap.get(edge.to) ?? Infinity)) {
        distMap.set(edge.to, alt);
        prevMap.set(edge.to, curr);
      }
    }
  }

  const pathKeys: string[] = [];
  let step: string | undefined = end;
  while (step) {
    pathKeys.unshift(step);
    step = prevMap.get(step);
  }
  return pathKeys.map((k) => MARITIME_NODES[k]!);
}

const WIDTH = 900;
const HEIGHT = 480;

function catmullRomToSvgPath(points: Array<[number, number]>, tension = 0.28): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0]![0]} ${points[0]![1]}`;
  if (points.length === 2) {
    return `M ${points[0]![0]} ${points[0]![1]} L ${points[1]![0]} ${points[1]![1]}`;
  }

  let d = `M ${points[0]![0].toFixed(2)} ${points[0]![1].toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;

    const cp1x = p1[0] + ((p2[0] - p0[0]) / 6) * tension * 2;
    const cp1y = p1[1] + ((p2[1] - p0[1]) / 6) * tension * 2;
    const cp2x = p2[0] - ((p3[0] - p1[0]) / 6) * tension * 2;
    const cp2y = p2[1] - ((p3[1] - p1[1]) / 6) * tension * 2;

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return d;
}

export function MaritimeRouteMap({
  origin,
  destination,
  progress,
}: {
  origin: PortInfo;
  destination: PortInfo;
  progress: number;
}) {
  const routePathRef = useRef<SVGPathElement>(null);
  const [shipPos, setShipPos] = useState<{ x: number; y: number; angle: number } | null>(null);
  const animatedProgressRef = useRef(progress);

  const { countryPaths, graticulePath, routePathD, originPt, destPt } = useMemo(() => {
    const topo = worldData as unknown as Parameters<typeof feature>[0] & {
      objects: { countries: Parameters<typeof feature>[1] };
    };
    const geo = feature(topo, topo.objects.countries) as unknown as FeatureCollection<
      Geometry,
      GeoJsonProperties
    >;
    const filtered: FeatureCollection<Geometry, GeoJsonProperties> = {
      type: "FeatureCollection",
      features: geo.features.filter((f) => String(f.id) !== "010"), // Exclude Antarctica for flat maritime framing
    };

    const projection = geoEquirectangular().fitExtent(
      [
        [0, 12],
        [WIDTH, HEIGHT - 12],
      ],
      filtered,
    );
    const pathGen = geoPath(projection);

    const waypoints = findMaritimeWaypoints(origin.key, destination.key);
    const projectedWaypoints = waypoints
      .map((wp) => projection(wp))
      .filter((pt): pt is [number, number] => Boolean(pt));

    return {
      countryPaths: filtered.features.map((f, idx) => ({
        id: String(f.id ?? idx),
        d: pathGen(f) ?? "",
      })),
      graticulePath: pathGen(geoGraticule().step([15, 15])()) ?? "",
      routePathD: catmullRomToSvgPath(projectedWaypoints),
      originPt: projection(origin.coords) ?? [200, 150],
      destPt: projection(destination.coords) ?? [600, 220],
    };
  }, [origin, destination]);

  // Smoothly interpolate ship along the exact SVG maritime route path
  useEffect(() => {
    let rafId = 0;

    function tick() {
      const diff = progress - animatedProgressRef.current;
      if (Math.abs(diff) > 0.0015) {
        animatedProgressRef.current += diff * 0.14;
      } else {
        animatedProgressRef.current = progress;
      }

      const pathEl = routePathRef.current;
      if (pathEl) {
        const total = pathEl.getTotalLength();
        if (total > 0) {
          const clamped = Math.max(0, Math.min(1, animatedProgressRef.current));
          const len = total * clamped;
          const pt = pathEl.getPointAtLength(len);
          const ahead = pathEl.getPointAtLength(Math.min(total, len + 2));
          const behind = pathEl.getPointAtLength(Math.max(0, len - 2));
          const angle = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI;
          setShipPos({ x: pt.x, y: pt.y, angle });
        }
      }

      if (Math.abs(progress - animatedProgressRef.current) > 0.0015) {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [progress, routePathD]);

  const clampedPct = Math.round(Math.max(0, Math.min(1, progress)) * 100);

  return (
    <div className="relative rounded-xl border border-light-outline-variant bg-[#ebf5fc] overflow-hidden">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full h-auto block"
        role="img"
        aria-label={`Maritime route map from ${origin.label} to ${destination.label}`}
      >
        <defs>
          <linearGradient id="reoship-ocean" x1="0" y1="0" x2={WIDTH} y2={HEIGHT} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f0f7fd" />
            <stop offset="55%" stopColor="#e6f3fa" />
            <stop offset="100%" stopColor="#dff0f5" />
          </linearGradient>
          <linearGradient
            id="reoship-sea-route"
            x1={originPt[0]}
            y1={originPt[1]}
            x2={destPt[0]}
            y2={destPt[1]}
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--ocean)" />
            <stop offset="100%" stopColor="var(--aqua)" />
          </linearGradient>
        </defs>

        {/* Flat 2D ocean chart canvas */}
        <rect width={WIDTH} height={HEIGHT} fill="url(#reoship-ocean)" />

        {/* 15-degree Latitude/Longitude nautical chart graticule */}
        <path d={graticulePath} fill="none" stroke="rgba(18, 96, 166, 0.09)" strokeWidth="0.75" />

        {/* Natural Earth 110m countries */}
        <g fill="#ffffff" stroke="#b6cde4" strokeWidth="0.7" strokeLinejoin="round">
          {countryPaths.map((c) => (
            <path key={c.id} d={c.d} />
          ))}
        </g>

        {/* Base dashed sea corridor */}
        <path
          ref={routePathRef}
          d={routePathD}
          fill="none"
          stroke="rgba(15, 31, 51, 0.22)"
          strokeWidth="2.2"
          strokeDasharray="4 4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Animated travelled sea route */}
        <path
          d={routePathD}
          fill="none"
          stroke="url(#reoship-sea-route)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - clampedPct}
          style={{ transition: "stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        />

        {/* Origin port marker */}
        <g transform={`translate(${originPt[0]}, ${originPt[1]})`}>
          <circle r="6" fill="#ffffff" stroke="var(--ocean)" strokeWidth="2.5" />
          <rect
            x="-60"
            y="10"
            width="120"
            height="19"
            rx="9.5"
            fill="rgba(255,255,255,0.94)"
            stroke="rgba(18,96,166,0.22)"
            strokeWidth="0.8"
          />
          <text
            y="22.5"
            textAnchor="middle"
            className="fill-light-on-surface font-mono"
            fontSize="9.5"
            fontWeight="600"
          >
            {origin.label}
          </text>
        </g>

        {/* Destination port marker */}
        <g transform={`translate(${destPt[0]}, ${destPt[1]})`}>
          <circle r="6" fill="#ffffff" stroke="var(--aqua)" strokeWidth="2.5" />
          <rect
            x="-66"
            y="-29"
            width="132"
            height="19"
            rx="9.5"
            fill="rgba(255,255,255,0.94)"
            stroke="rgba(42,168,194,0.25)"
            strokeWidth="0.8"
          />
          <text
            y="-16.5"
            textAnchor="middle"
            className="fill-light-on-surface font-mono"
            fontSize="9.5"
            fontWeight="600"
          >
            {destination.label}
          </text>
        </g>

        {/* Animated vessel marker oriented along sea-lane heading */}
        {shipPos ? (
          <g transform={`translate(${shipPos.x}, ${shipPos.y})`}>
            <circle r="11" fill="var(--ocean)" opacity="0.18" />
            <circle r="8.5" fill="#0f4588" stroke="#ffffff" strokeWidth="2" />
            <g transform={`rotate(${shipPos.angle})`}>
              <path d="M -4 -3 L 5 0 L -4 3 L -2.2 0 Z" fill="#ffffff" />
            </g>
          </g>
        ) : null}
      </svg>
    </div>
  );
}
