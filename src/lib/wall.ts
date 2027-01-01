// The layout of the photo wall: hung like a gallery wall, with large and small photos side by side at different heights,
// each one uncropped. It is worked out when the page is built, and again in the browser each time a word is picked.
// Every length is in hundredths of the wall's width, so one layout holds for all windows of a kind and nothing has to be measured.
import { round } from './numbers';

const windows = {
  /**
   * height: how tall a row should be. most: how tall a photo may get when there are too few to fill the row.
   * gap: between photos side by side. drop: from a photo to the one below it, with room for its label.
   * least: photos narrower than this are avoided. sizes: how the heights in a row of one, two, ... photos compare.
   */
  wide: { height: 34, most: 50, gap: 4, drop: 7.7, least: 15, sizes: [[[1]], [[1, 0.62], [1, 0.78]], [[1, 0.6, 0.78]], [[1, 0.6, 0.85, 0.7]]] },
  middle: { height: 46, most: 66, gap: 4, drop: 10.2, least: 22, sizes: [[[1]], [[1, 0.62], [1, 0.78]], [[1, 0.6, 0.78]]] },
  phone: { height: 78, most: 116, gap: 5.5, drop: 19.5, least: 36, sizes: [[[1]], [[1, 0.66], [1, 0.8]]] },
};
type Window = keyof typeof windows;
interface Spot {
  x: number;
  y: number;
  w: number;
}

const total = (list: number[]) => list.reduce((sum, n) => sum + n, 0);
const orders = (list: number[]): number[][] =>
  list.length < 2 ? [list] : list.flatMap((n, i) => orders(list.filter((_, j) => j !== i)).map((rest) => [n, ...rest]));

/** Break the photos into rows that come as close as possible to the wanted height, the last row included. */
function rows(ratios: number[], { height, gap, sizes }: (typeof windows)[Window]) {
  const best = [{ cost: 0, from: 0 }];
  for (let end = 1; end <= ratios.length; end++) {
    best[end] = { cost: Infinity, from: end - 1 };
    for (let n = 1; n <= Math.min(end, sizes.length); n++) {
      const full = (100 - gap * (n - 1)) / (total(ratios.slice(end - n, end)) * (total(sizes[n - 1][0]) / n));
      // rather too tall than too low, so that a small selection is not one row of small photos
      const cost = best[end - n].cost + Math.log(full / height) ** 2 * (full < height ? 2 : 1) + (n === 1 ? 0.12 : 0);
      if (cost < best[end].cost) best[end] = { cost, from: end - n };
    }
  }
  const list: number[][] = [];
  for (let end = ratios.length; end > 0; end = best[end].from) list.unshift(ratios.slice(best[end].from, end));
  return list;
}

/** Hang the rows one after the other. Each photo moves up as far as the ones above it allow, so the rows interlock. */
function layout(ratios: number[], window: (typeof windows)[Window]) {
  const { most, gap, drop, least, sizes } = window;
  const spots: Spot[] = [];
  /** The lower edge of what hangs already, in pieces from left to right. */
  let edge = [{ from: 0, to: 100, y: -drop }];
  let last = '';
  rows(ratios, window).forEach((row, r) => {
    let best = { cost: Infinity, spots: [] as (Spot & { bottom: number })[], size: '' };
    for (const size of sizes[row.length - 1].flatMap(orders)) {
      const room = 100 - gap * (row.length - 1);
      const height = Math.min(room / total(row.map((ratio, i) => ratio * size[i])), most);
      // photos that don't fill the row hang on the left and on the right in turn
      let x = r % 2 ? room - total(row.map((ratio, i) => ratio * size[i] * height)) : 0;
      let empty = 0;
      const hung = row.map((ratio, i) => {
        const w = ratio * size[i] * height;
        const above = edge.filter(({ from, to }) => from < x + w - 0.01 && to > x + 0.01);
        const y = Math.max(...above.map((piece) => piece.y));
        for (const piece of above) empty += (Math.min(piece.to, x + w) - Math.max(piece.from, x)) * (y - piece.y);
        const spot = { x, y: y + drop, w, bottom: y + drop + w / ratio };
        x += w + gap;
        return spot;
      });
      const widths = hung.map(({ w }) => w);
      const bottoms = hung.map(({ bottom }) => bottom);
      const alike = row.length > 1 ? Math.max(0, 0.75 - Math.log(Math.max(...widths) / Math.min(...widths))) : 0;
      const cost =
        empty + // holes
        9 * (Math.max(...bottoms) - Math.min(...bottoms)) + // holes for the next row
        500 * alike + // similar widths side by side look like a grid
        60 * Math.max(0, least - Math.min(...widths)) +
        (size.join() === last ? 150 : 0); // the same pattern twice in a row
      if (cost < best.cost) best = { cost, spots: hung, size: size.join() };
    }
    last = best.size;
    spots.push(...best.spots.map(({ x, y, w }) => ({ x: round(x, 3), y: round(y, 3), w: round(w, 3) })));

    const pieces = best.spots.map(({ x, w, bottom }) => ({ from: Math.max(0, x - gap / 2), to: Math.min(100, x + w + gap / 2), y: bottom }));
    const cuts = [...new Set([...edge, ...pieces].flatMap(({ from, to }) => [from, to]))].sort((a, b) => a - b);
    edge = cuts.slice(1).map((to, i) => {
      const middle = (cuts[i] + to) / 2;
      return { from: cuts[i], to, y: [...pieces, ...edge].find((piece) => piece.from <= middle && piece.to >= middle)!.y };
    });
  });
  return { spots, height: round(Math.max(0, ...edge.map(({ y }) => y)) + drop, 3) };
}

/** Where each photo goes, as CSS variables for every kind of window, with the "sizes" text that belongs to it. */
export function wall(ratios: number[]) {
  const layouts = Object.entries(windows).map(([name, w]) => [name as Window, layout(ratios, w)] as const);
  return {
    height: Object.fromEntries(layouts.map(([name, l]) => [`--${name}-h`, l.height])),
    photos: ratios.map((_, i) => {
      const spot = Object.fromEntries(layouts.map(([name, l]) => [name, l.spots[i]])) as Record<Window, Spot>;
      const vw = (w: number, of: number) => `${round((w * of) / 100, 3)}vw`;
      return {
        place: Object.fromEntries(Object.entries(spot).flatMap(([name, { x, y, w }]) => [[`--${name}-x`, x], [`--${name}-y`, y], [`--${name}-w`, w]])),
        sizes: `(max-width: 760px) ${vw(spot.phone.w, 90)}, (max-width: 900px) ${vw(spot.middle.w, 90)}, min(${vw(spot.wide.w, 90)}, ${Math.round(spot.wide.w * 14.76)}px)`,
      };
    }),
  };
}
