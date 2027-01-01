// The two word clouds of the Photography page, made from the tags and locations of the photos. Every word is a bubble
// with a slightly uneven shape of its own, and the bubbles lie close together, the largest near the middle.
import { chance, round } from './numbers';
import { capital } from './text';

/**
 * Three arrangements, for clouds of about this many pixels wide; each scales with the cloud.
 * type: the smallest and largest type size. high: the height of the smallest and largest bubble. They are flat, so that
 * the photos start high up on the page; the width follows from the word.
 */
const kinds = {
  wide: { width: 560, type: [12.5, 23], high: [30, 48] },
  middle: { width: 420, type: [12.5, 20], high: [33, 47] },
  narrow: { width: 335, type: [13, 20], high: [38, 50] },
};
type Kind = keyof typeof kinds;
/** Between two bubbles. */
const GAP = 6;
/** How many arrangements to try. */
const TRIES = 120;
/** How finely the outline of a bubble is measured: into this many directions. */
const TURNS = 96;
const COS = Array.from({ length: TURNS }, (_, i) => Math.cos((i / TURNS) * 2 * Math.PI));
const SIN = Array.from({ length: TURNS }, (_, i) => Math.sin((i / TURNS) * 2 * Math.PI));

interface Word {
  /** How the word is written in the address, as in /photography/#lakes+oregon */
  id: string;
  text: string;
  /** From 0, for the words with the fewest photos, to 1 for the word with the most. */
  size: number;
}

/** A slightly uneven outline, always the same for the same text, as a border-radius. A long one is round at its ends only. */
export const uneven = (text: string, long = 1) => radius(shape(text), long);

const id = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-');

/** "Crater Lake, Oregon" is in Oregon. */
const region = (location: string) => location.split(',').at(-1)!.trim().replace(/^the /i, '');

// How wide the letters of Alegreya Sans are, in hundredths of the type size
const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ -.';
const widths = [
  46, 51, 39, 52, 46, 30, 49, 52, 24, 27, 46, 25, 80, 52, 49, 51, 51, 32, 37, 32, 51, 42, 67, 44, 43, 41, 58, 54, 52, 65, 48, 43, 60, 68, 27, 31, 55, 42, 79, 68, 64, 52,
  64, 56, 47, 49, 63, 56, 89, 59, 53, 53, 23, 31, 23,
];
const width = (text: string) => [...text.normalize('NFD').replace(/\p{M}/gu, '')].reduce((sum, letter) => sum + (widths[letters.indexOf(letter)] ?? 55), 0) / 100;

const between = ([low, high]: number[], n: number) => low + n * (high - low);

/**
 * Where an outline touches its box: how far along the top, right, bottom and left side. Four quarter ellipses join
 * these points, which is what CSS draws for a border-radius with eight numbers. All at 0.5 is a plain ellipse.
 */
type Shape = [top: number, right: number, bottom: number, left: number];
const shape = (text: string): Shape => {
  // opposite sides lean away from each other, or it looks like a tilted egg
  const lean = (side: string) => 0.04 + 0.09 * chance(text + side);
  const [across, down] = [chance(`${text} across`) < 0.5 ? 1 : -1, chance(`${text} down`) < 0.5 ? 1 : -1];
  return [0.5 + across * lean('top'), 0.5 + down * lean('right'), 0.5 - across * lean('bottom'), 0.5 - down * lean('left')];
};
const radius = ([top, right, bottom, left]: Shape, long = 1) => {
  const css = (...sides: number[]) => sides.map((n) => `${Math.round(n * 100)}%`).join(' ');
  return `${css(top / long, (1 - top) / long, (1 - bottom) / long, bottom / long)} / ${css(left, right, 1 - right, 1 - left)}`;
};

interface Bubble {
  type: number;
  w: number;
  h: number;
  shape: Shape;
}
interface Spot {
  x: number;
  y: number;
}

/** Whether a point, measured from the middle of the bubble's box, is inside the bubble or closer to it than the gap. */
function inside({ w, h, shape }: Bubble, x: number, y: number) {
  const px = x / (w + 2 * GAP) + 0.5;
  const py = y / (h + 2 * GAP) + 0.5;
  if (px < 0 || px > 1 || py < 0 || py > 1) return false;
  const [top, right, bottom, left] = shape;
  return (
    corner((top - px) / top, (left - py) / left) &&
    corner((px - top) / (1 - top), (right - py) / right) &&
    corner((px - bottom) / (1 - bottom), (py - right) / (1 - right)) &&
    corner((bottom - px) / bottom, (py - left) / (1 - left))
  );
}
const corner = (dx: number, dy: number) => dx <= 0 || dy <= 0 || dx * dx + dy * dy < 1;

/** Points along the outline of a bubble, measured from the middle of its box. */
function outline({ w, h, shape: [top, right, bottom, left] }: Bubble) {
  return Array.from({ length: 40 }, (_, i) => {
    const turn = ((i + 0.5) / 40) * 2 * Math.PI;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const x = sin < 0 ? top : bottom;
    const y = cos < 0 ? left : right;
    return { x: (x + cos * (cos < 0 ? x : 1 - x) - 0.5) * w, y: (y + sin * (sin < 0 ? y : 1 - y) - 0.5) * h };
  });
}

/** How far apart the middles of two bubbles, given with their outlines, have to be for every direction from the first to the second. */
function distances(a: Bubble, b: Bubble, from: Spot[], to: Spot[]) {
  const touch = (dx: number, dy: number) => {
    for (const { x, y } of to) if (inside(a, x + dx, y + dy)) return true;
    for (const { x, y } of from) if (inside(b, x - dx, y - dy)) return true;
    return false;
  };
  const all = COS.map((cos, i) => {
    const sin = SIN[i];
    let [near, far] = [0, Math.hypot(a.w + b.w, a.h + b.h) / 2 + 2 * GAP];
    for (let step = 0; step < 9; step++) {
      const d = (near + far) / 2;
      if (touch(d * cos, d * sin)) near = d;
      else far = d;
    }
    return far;
  });
  return { all, least: Math.min(...all), most: Math.max(...all) };
}
type Apart = ReturnType<typeof distances>[][];

/** Whether bubble n, with its middle here, stays clear of these others. The one it touches goes first in the list, as it is likely to be in the way the next time too. */
function clear(apart: Apart, spots: Spot[], others: number[], n: number, { x, y }: Spot) {
  for (let k = 0; k < others.length; k++) {
    const p = others[k];
    const { all, least, most } = apart[p][n];
    const [dx, dy] = [x - spots[p].x, y - spots[p].y];
    const far = Math.sqrt(dx * dx + dy * dy);
    // most are so far or so close that the direction makes no difference, and working that out is slow
    if (far >= most) continue;
    if (far >= least - 0.4) {
      const turn = ((Math.atan2(dy, dx) / (2 * Math.PI) + 1) % 1) * TURNS;
      const [i, part] = [Math.floor(turn), turn % 1];
      if (far >= all[i % TURNS] * (1 - part) + all[(i + 1) % TURNS] * part - 0.4) continue;
    }
    [others[0], others[k]] = [p, others[0]];
    return false;
  }
  return true;
}

/** Lay the bubbles against each other in this order, each as near to the middle as it fits. The flatter, the less sideways counts as far. */
function pack(bubbles: Bubble[], apart: Apart, order: number[], across: number, flat: number) {
  const spots: Spot[] = [];
  const placed: number[] = [];
  for (const n of order) {
    const { w } = bubbles[n];
    let spot: Spot | undefined = placed.length ? undefined : { x: across / 2, y: 0 };
    let nearest = Infinity;
    const others = [...placed];
    for (const p of placed) {
      const { all } = apart[p][n];
      for (let i = 0; i < TURNS; i++) {
        const x = spots[p].x + all[i] * COS[i];
        const y = spots[p].y + all[i] * SIN[i];
        if (x < w / 2 || x > across - w / 2) continue;
        const far = ((x - across / 2) / flat) ** 2 + y ** 2;
        if (far < nearest && clear(apart, spots, others, n, { x, y })) [spot, nearest] = [{ x, y }, far];
      }
    }
    if (!spot) return;
    spots[n] = spot;
    placed.push(n);
  }
  const edge = (side: (b: Bubble, s: Spot) => number) => bubbles.map((b, n) => side(b, spots[n]));
  const left = Math.min(...edge(({ w }, { x }) => x - w / 2));
  const top = Math.min(...edge(({ h }, { y }) => y - h / 2));
  return {
    spots: spots.map(({ x, y }) => ({ x: x - left, y: y - top })),
    width: Math.max(...edge(({ w }, { x }) => x + w / 2)) - left,
    height: Math.max(...edge(({ h }, { y }) => y + h / 2)) - top,
  };
}

/** Even out the room between the bubbles: each one moves, bit by bit, to the middle of the room it has. The outermost stay. */
function settle(bubbles: Bubble[], apart: Apart, spots: Spot[], size: { x: number; y: number }) {
  const others = bubbles.map((_, n) => bubbles.flatMap((_, p) => (p === n ? [] : [p])));
  for (let round = 0; round < 40; round++) {
    bubbles.forEach(({ w, h }, n) => {
      for (const [axis, half] of [['x', w / 2], ['y', h / 2]] as const) {
        const at = spots[n][axis];
        const [low, high] = [half, size[axis] - half];
        if (at < low + 0.5 || at > high - 0.5) continue;
        const room = (by: number) => {
          let far = 0;
          while (far < 60 && at + by * (far + 1) >= low && at + by * (far + 1) <= high && clear(apart, spots, others[n], n, { ...spots[n], [axis]: at + by * (far + 1) })) far++;
          return far;
        };
        spots[n] = { ...spots[n], [axis]: at + (room(1) - room(-1)) / 4 };
      }
    });
  }
  return spots;
}

/** The widest empty place in a cloud: how far one can get from every bubble. */
function hole(bubbles: Bubble[], spots: Spot[], size: { x: number; y: number }) {
  let widest = 0;
  for (let x = 0; x <= size.x; x += 6) {
    for (let y = 0; y <= size.y; y += 6) {
      const near = bubbles.map(({ w, h }, n) => {
        const [dx, dy] = [x - spots[n].x, y - spots[n].y];
        return Math.hypot(dx, dy) * (1 - 1 / Math.max(1, Math.hypot(dx / (w / 2), dy / (h / 2))));
      });
      widest = Math.max(widest, Math.min(...near));
    }
  }
  return widest;
}

/** The arrangement that takes the least height, uses the whole width and has no holes. */
function arrange(words: Word[], { width: across, type, high }: (typeof kinds)[Kind]) {
  const bubbles = words.map(({ text, size }): Bubble => {
    const letter = between(type, size);
    // bubbles differ a little by chance, in height and in width
    const h = between(high, size) * (0.96 + 0.1 * chance(`${text} high`));
    // as wide as the word needs at that height, and never close to a circle
    const word = (width(text) * letter + 10) / Math.sqrt(0.9 - ((letter * 0.75 + 6) / h) ** 2);
    const w = Math.max(1.45 * h, word) * (1 + 0.12 * chance(`${text} wide`));
    return { type: letter, w, h, shape: shape(text) };
  });
  const outlines = bubbles.map(outline);
  const apart: Apart = bubbles.map(() => []);
  bubbles.forEach((a, n) =>
    bubbles.slice(0, n).forEach((b, p) => {
      const there = distances(a, b, outlines[n], outlines[p]);
      apart[n][p] = there;
      // and the other way around: the same, half a turn on
      apart[p][n] = { ...there, all: there.all.map((_, i) => there.all[(i + TURNS / 2) % TURNS]) };
    }),
  );
  // how well they fit depends on the order they are laid in, so try many: the largest first, more or less
  const clouds: NonNullable<ReturnType<typeof pack>>[] = [];
  const waste = (cloud: NonNullable<ReturnType<typeof pack>>) => cloud.height + (across - cloud.width) * 0.5;
  for (let i = 0; i < TRIES; i++) {
    const rank = bubbles.map(({ w, h }, n) => w * h * (1 + ((i % 8) / 8) * (chance(`${words[n].text} ${i}`) - 0.5)));
    const order = bubbles.map((_, n) => n).sort((a, b) => rank[b] - rank[a]);
    const cloud = pack(bubbles, apart, order, across, 1 + (i % 15) * 0.4);
    if (cloud) clouds.push(cloud);
  }
  const [{ height, spots }] = clouds
    .sort((a, b) => waste(a) - waste(b))
    .slice(0, 12)
    .map((cloud) => {
      const size = { x: across, y: cloud.height };
      const spots = settle(bubbles, apart, cloud.spots, size);
      return { height: cloud.height, spots, cost: waste(cloud) + 1.5 * hole(bubbles, spots, size) };
    })
    .sort((a, b) => a.cost - b.cost);
  const part = (n: number) => round((n / across) * 100);
  return {
    height: part(height),
    spots: bubbles.map(({ w, h, type }, n) => ({ x: part(spots[n].x - w / 2), y: part(spots[n].y - h / 2), w: part(w), h: part(h), type: part(type) })),
  };
}

/** The arrangements made so far: while the site is being worked on, the page is made again for every visit. */
const made = new Map<string, ReturnType<typeof arrange>>();
function arranged(words: Word[], kind: Kind) {
  const key = JSON.stringify([kind, words]);
  if (!made.has(key)) made.set(key, arrange(words, kinds[kind]));
  return made.get(key)!;
}

/** Every word with its shape and the CSS variables that put it in its place, in hundredths of the cloud's width, in reading order. */
function cloud(photos: string[][]) {
  const counts = new Map<string, number>();
  for (const text of photos.flat()) counts.set(text, (counts.get(text) ?? 0) + 1);
  const least = Math.min(...counts.values());
  const most = Math.max(least + 1, ...counts.values());
  const words: Word[] = [...counts]
    .sort(([a, m], [b, n]) => n - m || a.localeCompare(b))
    .map(([text, n]) => ({ id: id(text), text: capital(text), size: ((n - least) / (most - least)) ** 0.75 }));
  const layouts = (Object.keys(kinds) as Kind[]).map((kind) => [kind, arranged(words, kind)] as const);
  return {
    height: Object.fromEntries(layouts.map(([kind, { height }]) => [`--${kind}-height`, height])),
    words: words
      .map(({ id, text, size }, i) => ({
        id,
        text,
        /** One of the less common words, which are set in a light weight. */
        rare: size < 0.35,
        radius: radius(shape(text)),
        place: Object.fromEntries(layouts.flatMap(([kind, { spots }]) => Object.entries(spots[i]).map(([name, value]) => [`--${kind}-${name}`, value]))),
      }))
      .sort((a, b) => a.place['--wide-y'] - b.place['--wide-y'] || a.place['--wide-x'] - b.place['--wide-x']),
  };
}

/**
 * For each photo, the places it is found under: the state or country, and any place with a word of its own.
 * @param own the places with a word of their own
 */
export function placeWords(photos: { location?: string }[], own: string[]) {
  const ownIn = (location: string) => own.filter((place) => location.toLowerCase().includes(place.toLowerCase()));
  // a country with nothing outside those places would show the same photos twice
  const around = new Set(photos.flatMap(({ location }) => (location && !ownIn(location).length ? region(location) : [])));
  return photos.map(({ location }) => (location ? [...ownIn(location), ...[region(location)].filter((r) => around.has(r))] : []));
}

export function clouds(photos: { tags: string[]; location?: string }[], own: string[]) {
  const places = placeWords(photos, own);
  return {
    subjects: cloud(photos.map(({ tags }) => tags)),
    places: cloud(places),
    /** For each photo, the ids of the words that show it. */
    words: photos.map(({ tags }, i) => [...tags, ...places[i]].map(id)),
  };
}
