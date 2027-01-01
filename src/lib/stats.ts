// What the figures on the Stats page show, worked out from outings.yaml and stats.yaml. Runs in the build only.
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { peaks as summits } from '../data/peaks';
import { places, type PlaceId } from '../data/places';
import { uneven } from './clouds';
import { chance, number, plural, round } from './numbers';
import { getTrips } from './trips';

type Outing = CollectionEntry<'outings'>['data'];
type Climb = Extract<Outing, { kind: 'alpine-snow' | 'alpine-rock' }>;

const METRE = 3.28084;
const nearest = (n: number, step: number) => Math.round(n / step) * step;

const outings = (await getCollection('outings')).map(({ id, data }) => ({ id, ...data }));
const trips = new Map((await getTrips()).map((t) => [t.id, t]));
const climbs = outings.filter((o): o is Climb & { id: string } => o.kind === 'alpine-snow' || o.kind === 'alpine-rock');
const crags = outings.filter((o) => o.kind === 'cragging-rock');

/** The numbers beside the alpine title, for both kinds together and each on its own. */
export const alpine = ([undefined, 'alpine-snow', 'alpine-rock'] as const).map((kind) => {
  const these = climbs.filter((c) => !kind || c.kind === kind);
  return {
    kind: kind ?? '',
    climbs: plural(these.length, 'climb'),
    summits: these.every((c) => c.summit) ? 'all' : these.filter((c) => c.summit).length,
    feet: number(these.reduce((sum, c) => sum + (c.feet ?? 0), 0)),
  };
});

/** ---- the mountains, each with a line for every climb with known feet, from where it began up to where it ended */
const LOW = 2400; // feet, at the bottom of the figure
const TOP = 14410; // and at its top
const level = (feet: number) => round(((feet - LOW) / (TOP - LOW)) * 100);

/**
 * The outline of a mountain in a drawing seven columns wide, with its summit in the middle. The real skyline is in the
 * three columns in the middle; beyond it nothing is known, so the ridges just run down to the ground.
 */
function outline(id: string, skyline: number[]) {
  const real = skyline.map((m, i) => [2 + (3 * i) / 46, m * METRE]);
  const down = (side: -1 | 1) => {
    const [x, feet] = real.at(side < 0 ? 0 : -1)!;
    return Array.from({ length: 12 }, (_, i) => {
      const t = (i + 1) / 6;
      return [x + side * t, feet - 3600 * t + 260 * (chance(`${id} ${side} ${i}`) - 0.5)];
    });
  };
  const points = [...down(-1).reverse(), ...real, ...down(1)];
  return `M${points.map(([x, feet]) => `${round((x / 7) * 100)} ${round(100 - level(Math.max(feet, 0)))}`).join('L')}V100H0Z`;
}

export const mountains = (Object.keys(summits) as PlaceId[])
  .filter((id) => climbs.some((c) => c.place === id))
  .map((id) => {
    const { feet: height, skyline } = summits[id]!;
    const these = climbs.filter((c) => c.place === id);
    // a climb that turned around began where the others did
    const lowest = Math.min(...these.filter((c) => c.summit && c.feet).map((c) => c.feet!));
    const known = these.filter((c) => c.feet && (c.summit || lowest < Infinity)).sort((a, b) => Number(a.summit) - Number(b.summit) || b.feet! - a.feet!);
    // without any, a summit still has its dot
    const shown = known.length ? known : these.filter((c) => c.summit).slice(0, 1);
    const full = known.filter((c) => c.summit);
    return {
      kind: these[0].kind,
      name: places[id].name,
      height,
      outline: outline(id, skyline),
      climbs: shown.map((c, i) => {
        const turned = known.length - full.length;
        // the number is above the line if it is the only one to the top, and otherwise to the left or right of it, the next one higher up
        const [nth, half] = [i - turned, Math.ceil(full.length / 2)];
        const side = !c.summit ? -1 : full.length < 2 ? 0 : nth < half ? -1 : 1;
        return {
          from: level(height - (c.feet ? (c.summit ? c.feet : lowest) : 0)),
          tall: round(((c.feet ?? 0) / (TOP - LOW)) * 100),
          feet: c.feet && number(c.feet),
          summit: c.summit,
          aside: i - (shown.length - 1) / 2,
          side,
          higher: side < 0 ? (c.summit ? half - 1 - nth : turned - 1 - i) : side ? nth - half : 0,
          note: `${c.route ? `${c.route}, ` : ''}${trips.get(c.id)!.when}${c.summit ? '' : ', turned around'}`,
        };
      }),
    };
  });

/**
 * ---- the wall: a hold for every route, in the row of its grade, with a part for every pitch.
 * Two things are told apart: who led (the colour) and how it went (the mark).
 */
export const marks = { onsight: 'Onsight', flash: 'Flash', redpoint: 'Redpoint', fell: 'Not finished' };
/** From 0 for the best. */
const rank = (pitch: { how: keyof typeof marks }) => Object.keys(marks).indexOf(pitch.how);
/** "5.10b" and "5.10-" are in the row of 5.10 */
const rowOf = (grade: string) => Number(grade.match(/^5\.(\d+)/)![1]);
const routes = crags.flatMap((c) =>
  c.log.map(({ grade, pitches: count, led, how }) => ({
    grade,
    row: rowOf(grade),
    place: c.place,
    pitches: Array.from({ length: count }, (_, i) => {
      const mine = led === true || !!led?.includes(i + 1);
      const went = typeof how === 'string' ? how : how[i];
      const who = mine ? 'led' : count > 1 ? 'followed' : 'followed or top rope';
      return { mine, how: went, note: `${grade} at ${places[c.place].name}${count > 1 ? `, pitch ${i + 1} of ${count}` : ''}: ${who}, ${marks[went].toLowerCase()}.` };
    }),
  })),
);
type Route = (typeof routes)[number];
const pitchesOf = (these: Route[]) => these.flatMap((r) => r.pitches);
const finished = (these: Route[]) => pitchesOf(these).filter((p) => p.how !== 'fell');
// those led first, then those led in part; the longer before the shorter, and the better before the worse
const part = ({ pitches }: Route) => pitches.filter((p) => p.mine).length / pitches.length;
const order = (a: Route, b: Route) =>
  Math.ceil(part(b)) - Math.ceil(part(a)) ||
  Math.floor(part(b)) - Math.floor(part(a)) ||
  b.pitches.length - a.pitches.length ||
  rank(a.pitches[0]) - rank(b.pitches[0]);
const rows = [...new Set(routes.map((r) => r.row))].sort((a, b) => b - a);
/** A pitch is as wide as a short hold is high, and a little less in a long hold. */
const wide = (pitches: number) => round(pitches === 1 ? 1 : 0.15 + 0.85 * pitches);
export const wall = rows.map((row) => {
  const these = routes.filter((r) => r.row === row).sort(order);
  const done = finished(these);
  return {
    grade: `5.${row}`,
    // in pitches, under the grade of their route
    climbed: done.length,
    led: done.filter((p) => p.mine).length,
    holds: these.map(({ pitches }, i) => {
      const by = (what: string) => chance(`${row} ${i} ${what}`);
      return {
        pitches,
        led: pitches.every((p) => p.mine),
        wide: wide(pitches.length),
        shape: uneven(`hold ${row} ${i}`, pitches.length),
        high: round(0.9 + 0.2 * by('high')),
        drop: round(by('drop') - 0.5),
        tilt: round((20 * (by('tilt') - 0.5)) / pitches.length),
      };
    }),
  };
});
/** How many holds wide the longest row is, with the gaps of a fifth between them. */
export const longest = round(Math.max(...wall.map(({ holds }) => holds.reduce((sum, h) => sum + h.wide + 0.2, 0))));
const gradeOf = (grade: string) => rowOf(grade) + ({ '-': -0.3, '+': 0.3 }[grade.at(-1)!] ?? 0);
// not those with swapped leads, where the hardest pitch may have been someone else's
const led = routes.filter((r) => r.pitches.every((p) => p.mine && p.how !== 'fell'));
export const cragging = {
  routes: plural(routes.length, 'route'),
  places: new Set(routes.map((r) => r.place)).size,
  climbed: finished(routes).length,
  led: finished(routes).filter((p) => p.mine).length,
  hardest: led.sort((a, b) => gradeOf(b.grade) - gradeOf(a.grade))[0].grade,
};

/** ---- running */
const { since, feet, weeks, runs } = (await getEntry('stats', 'stats'))!.data;
const counted = [...runs.trail, ...runs.other, ...runs.by_hand].map(([, miles]) => miles);
export const running = {
  since,
  runs: plural(counted.length, 'run'),
  miles: number(nearest(counted.reduce((sum, miles) => sum + miles, 0), 10)),
  feet: number(nearest(feet, 1000)),
};

/** Miles week by week, each year a ridge. Places are in hundredths of its width and height. */
const most = Math.max(...Object.values(weeks).flat());
const week = (date: string) => Math.min(51, Math.floor((Date.parse(date) - Date.parse(`${date.slice(0, 4)}-01-01`)) / (7 * 864e5)));
const across = (w: number) => round(((w + 0.5) / 52) * 100);
const up = (miles: number) => round((miles / most) * 100);
export const levels = [20, 40].filter((m) => m < most).map((miles) => ({ miles, up: up(miles) }));
export const ridges = Object.entries(weeks)
  .sort(([a], [b]) => Number(a) - Number(b))
  .map(([year, miles]) => {
    const races = outings
      .filter((o) => o.kind === 'race')
      .filter((o) => o.dates[0].startsWith(year))
      .map((o) => ({ name: trips.get(o.id)!.name, week: week(o.dates[0]), half: o.half_marathon }));
    return {
      year,
      miles: `${number(Math.round(miles.reduce((a, b) => a + b, 0)))} miles`,
      // from one edge to the other, though a week is in the middle of its space
      outline: `M0 ${round(100 - up(miles[0]))}L${miles.map((m, w) => `${across(w)} ${round(100 - up(m))}`).join('L')}L100 ${round(100 - up(miles.at(-1)!))}V100H0Z`,
      races: races.map(({ name, week, half }) => ({ name, what: half && 'half marathon', left: across(week), up: up(miles[week]) })),
      weeks: miles.map((m, w) => {
        const first = new Date(Date.UTC(Number(year), 0, 1 + 7 * w)).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
        const race = races.find((r) => r.week === w);
        const far = `${Math.round(m)}\u00a0miles`;
        return { up: up(m), note: race?.half ? `Half marathon in ${race.half}, ${Math.round(m)}-\u2060mile week` : `Week of ${first}, ${year}: ${m ? far : 'no runs'}` };
      }),
    };
  });

/** Every recorded run as a dot, at its pace, moved up or down until it touches no other. Made for two widths, in pixels. */
const all = [...runs.trail.map(([pace, miles]) => ({ pace, miles, trail: true })), ...runs.other.map(([pace, miles]) => ({ pace, miles, trail: false }))];
const pace = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const PACE = { from: 6.9 * 60, to: 16.8 * 60 };
function swarm(width: number, size: number) {
  const at = (s: number) => ((s - PACE.from) / (PACE.to - PACE.from)) * width;
  const dots: { x: number; y: number; r: number; trail: boolean; note: string }[] = [];
  for (const { pace: s, miles, trail } of [...all].sort((a, b) => b.miles - a.miles || a.pace - b.pace)) {
    const r = size * Math.sqrt(miles);
    const x = at(s);
    const near = dots.filter((d) => Math.abs(d.x - x) < d.r + r + 1);
    const free = (y: number) => near.every((d) => Math.hypot(d.x - x, d.y - y) >= d.r + r + 0.99);
    const options = [0, ...near.flatMap((d) => [1, -1].map((side) => d.y + side * Math.sqrt((d.r + r + 1) ** 2 - (d.x - x) ** 2)))];
    const y = options.sort((a, b) => Math.abs(a) - Math.abs(b) || a - b).find(free)!;
    dots.push({ x, y, r, trail, note: `${miles} miles at ${pace(s)} a mile` });
  }
  const top = Math.min(...dots.map((d) => d.y - d.r)) - 2;
  const high = Math.max(...dots.map((d) => d.y + d.r)) + 2 - top;
  return {
    width,
    height: Math.ceil(high),
    dots: dots.map((d) => ({ ...d, x: round(d.x), y: round(d.y - top), r: round(d.r) })),
    /** how wide the dots of the legend are, in hundredths of the figure's width */
    sizes: [3, 10, 20].map((miles) => ({ miles, wide: round(((2 * size * Math.sqrt(miles)) / width) * 100) })),
  };
}
export const swarms = [
  { size: 'on-larger', ...swarm(1155, 2.9) },
  { size: 'on-phones', ...swarm(335, 1.75) },
];
export const surfaces = [
  { trail: false, runs: plural(runs.other.length, 'road run') },
  { trail: true, runs: plural(runs.trail.length, 'trail run') },
];
export const minutes = Array.from({ length: 10 }, (_, i) => 7 + i).map((m) => ({ text: `${m}:00`, at: round(((m * 60 - PACE.from) / (PACE.to - PACE.from)) * 100), even: m % 2 === 0 }));
