import { sketches, type Point } from '../data/journey';
import { clamp, round } from './numbers';

/** The size of each map, in the units of the drawing. */
export const WIDTH = 560;
export const HEIGHT = 400;

type XY = [number, number];
type MapId = keyof typeof sketches;
const rad = Math.PI / 180;

// India is near enough to the equator to be drawn flat. The United States needs a conic projection (Albers) to look right.
const flat = ([lat, lon]: Point): XY => [WIDTH / 2 + (lon - 81.5) * 15.6, HEIGHT / 2 - (lat - 18.4) * 16.6];
const [south, north, middle] = [29.5 * rad, 45.5 * rad, 37.6 * rad];
const n = (Math.sin(south) + Math.sin(north)) / 2;
const radius = (lat: number) => Math.sqrt(Math.cos(south) ** 2 + 2 * n * (Math.sin(south) - Math.sin(lat))) / n;
const conic = ([lat, lon]: Point): XY => {
  const r = radius(lat * rad);
  const turn = n * (lon + 96.5) * rad;
  return [WIDTH / 2 + 655 * r * Math.sin(turn), HEIGHT / 2 - 655 * (radius(middle) - r * Math.cos(turn))];
};
const project = { india: flat, america: conic };

const text = (...points: XY[]) => points.map((p) => p.map((v) => round(v, 1)).join(' ')).join(' ');

/** A smooth line through the points. */
function smooth(points: XY[], closed: boolean) {
  const at = (i: number) => (closed ? points[(i + points.length) % points.length] : points[clamp(i, 0, points.length - 1)]);
  let d = `M${text(points[0])}`;
  for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
    const [before, a, b, after] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${text([a[0] + (b[0] - before[0]) / 7, a[1] + (b[1] - before[1]) / 7], [b[0] - (after[0] - a[0]) / 7, b[1] - (after[1] - a[1]) / 7], b)}`;
  }
  return closed ? `${d}Z` : d;
}

/** One of the two maps, with the line through the given places in that order. Times say when the line gets where; one unit is a stretch of scrolling. */
export function atlas(id: MapId, names: string[]) {
  const sketch = sketches[id];
  const to = project[id];
  const outline = (lines: Point[][], closed: boolean) => lines.map((l) => smooth(l.map(to), closed));
  const stops = names.map((name) => {
    const place = sketch.places[name];
    if (!place) throw new Error(`"${name}" in about.yaml is not on the map "${id}". Add it to src/data/journey.ts.`);
    return { name, side: place.name, bend: place.bend ?? 0.16, at: to(place.at), time: 0 };
  });

  // The dotted line between the two maps. On phones it leaves one at the side and enters the other at the same height;
  // on larger screens the maps are one above the other, and it goes down from India into the United States.
  const low = HEIGHT - 8;
  const out = WIDTH + 38;
  const east = 480;
  const [first, last] = [stops[0].at, stops[stops.length - 1].at];
  const leaving = id === 'india';
  const ways = leaving
    ? {
        across: `M${text(last)}C${text([last[0] + 20, last[1] + 125], [WIDTH - 190, low], [out, low])}`,
        down: `M${text(last)}C${text([last[0] + 15, last[1] + 110], [east, HEIGHT - 110], [east, HEIGHT])}`,
      }
    : {
        across: `M${text([WIDTH - out, low])}C${text([190, low], [first[0] - 20, low + 6], first)}`,
        down: `M${text([east, 0])}C${text([east, 110], [first[0] + 30, first[1] - 90], first)}`,
      };
  const lasts = 1.1;

  let clock = leaving ? 0 : lasts;
  stops[0].time = clock;
  const legs = stops.slice(1).map((b, i) => {
    const a = stops[i];
    const [dx, dy] = [b.at[0] - a.at[0], b.at[1] - a.at[1]];
    const bow: XY = [a.at[0] + dx / 2 + dy * b.bend, a.at[1] + dy / 2 - dx * b.bend];
    const leg = { d: `M${text(a.at)}Q${text(bow, b.at)}`, time: round(clock, 1), lasts: round(Math.min(1.4, 0.5 + Math.hypot(dx, dy) / 300), 1) };
    clock += leg.lasts;
    b.time = round(clock, 1);
    return leg;
  });

  return {
    label: `${sketch.label}, with a line through ${names.join(', ')}`,
    land: outline(sketch.land, true),
    lakes: outline(sketch.lakes, true),
    rivers: outline(sketch.rivers, false),
    stops: stops.map(({ name, side, time, at: [x, y] }) => ({ name, side, time, left: `${round((x / WIDTH) * 100, 1)}%`, top: `${round((y / HEIGHT) * 100, 1)}%` })),
    legs,
    jump: { ...ways, time: leaving ? round(clock, 1) : 0, lasts },
    /** when the line leaves this map, or has arrived */
    ends: round(leaving ? clock + lasts : clock, 1),
  };
}
