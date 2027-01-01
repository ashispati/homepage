/**
 * The journey on the About page: the line goes from place to place as the page is scrolled, and back again.
 * On larger screens the maps go by like the rest of the page, and only the texts stay in view beside them. On phones
 * each map, with its texts below it, stays in view for its own part of the line.
 * Without this script, or with reduced motion, everything is simply there.
 */
import { clamp } from '../lib/numbers';
import { all, calm, phone } from './page';

// phones: the line sets off this many pixels before a map comes to a stop, and has arrived this many before it moves on
const LEAD = 90;
const REST = 110;

interface Line {
  path: SVGPathElement;
  from: number;
  lasts: number;
  length: number;
  /** the space between the dots of a dotted line */
  gap?: number;
  way?: string;
}
interface Part {
  map: HTMLElement;
  /** when this map's part begins, and how long it is, in the time of the drawing */
  starts: number;
  ends: number;
  lines: Line[];
  stops: { place: HTMLElement; time: number; y: number }[];
  texts: { item: HTMLElement; time: number }[];
  list: HTMLElement;
  dot: HTMLElement;
  scale: number;
}
interface Ride {
  parts: Part[];
  now: number;
  wanted: () => number;
}

export function journey(root: HTMLElement) {
  if (calm.matches) return;
  const column = root.querySelector<HTMLElement>('.texts')!;
  const sections = all('section', root);
  const width = root.querySelector('svg')!.viewBox.baseVal.width;

  const parts = sections.map((section): Part => {
    const map = section.querySelector<HTMLElement>('.map')!;
    const time = (e: Element) => Number((e as HTMLElement).dataset.time);
    return {
      map,
      starts: 0,
      ends: Number(map.dataset.ends),
      lines: [...map.querySelectorAll<SVGPathElement>('.leg, .jump')]
        .map((path) => ({ path, from: time(path), lasts: Number(path.dataset.lasts), length: path.getTotalLength(), way: path.dataset.way }))
        .sort((a, b) => a.from - b.from),
      stops: all('.place', map).map((place) => ({ place, time: time(place), y: parseFloat(place.style.top) / 100 })),
      texts: [...section.querySelectorAll('li')].map((item) => ({ item, time: time(item) })),
      list: section.querySelector('ol')!,
      dot: map.querySelector<HTMLElement>('.dot')!,
      scale: 1,
    };
  });
  let rides: Ride[] = [];

  const draw = ({ parts, now }: Ride) => {
    const way = phone.matches ? 'across' : 'down';
    parts.forEach((p, i) => {
      const t = now - p.starts;
      const lines = p.lines.filter((l) => !l.way || l.way === way);
      lines.forEach(({ path, from, lasts, length, gap }) => {
        const done = clamp((t - from) / lasts);
        // a dotted line gets as many dots as fit so far, and then a space for the rest of it
        if (gap) {
          path.style.strokeDasharray = `${`0.1 ${gap} `.repeat(Math.floor((done * length) / (gap + 0.1)))}0 ${length + gap}`;
          path.style.visibility = done ? '' : 'hidden'; // or its first dot would already be there
        } else path.style.strokeDashoffset = String(1 - done);
      });
      p.stops.forEach(({ place, time }) => place.classList.toggle('reached', t >= time - 0.01));
      p.texts.forEach(({ item, time }) => item.classList.toggle('reached', t >= time - 0.01));
      // the dot at the end of the line; where one map follows the other, it goes from one to the other
      const on = (i === 0 || t > 0) && (i === parts.length - 1 || t < p.ends);
      p.dot.classList.toggle('on', on);
      if (!on) return;
      const line = lines.find((l) => t < l.from + l.lasts) ?? lines[lines.length - 1];
      const { x, y } = line.path.getPointAtLength(line.length * clamp((t - line.from) / line.lasts));
      p.dot.style.transform = `translate(${x * p.scale}px, ${y * p.scale}px)`;
    });
  };

  /**
   * Larger screens: how far along the line should be for where the page is now. The dot is in the lower part of the
   * window at the first place, in the middle when it leaves the first map and stays about there while the page goes on to
   * the second, and has arrived before that one goes out of view.
   */
  const passing = ([a, b]: Part[], length: number) => {
    const top = a.map.getBoundingClientRect().top;
    const below = b.map.getBoundingClientRect().top - top;
    const [height, last] = [a.map.offsetHeight, a.stops[a.stops.length - 1]];
    const arrives = below + b.stops[0].y * height - innerHeight * 0.64;
    // the last place is further up the map, and has to be still in view when the line gets there
    const high = below + b.stops[b.stops.length - 1].y * height - innerHeight * 0.16;
    const marks = [
      { time: 0, at: a.stops[0].y * height - innerHeight * 0.75 },
      { time: last.time, at: last.y * height - innerHeight * 0.5 },
      { time: b.starts + b.stops[0].time, at: arrives },
      { time: length, at: Math.max(arrives + 70, Math.min(arrives + Math.max(140, innerHeight * 0.2), high)) },
    ];
    // all of it has to happen between the top and the end of the page
    const [first, end] = [marks[0].at, marks[marks.length - 1].at];
    const from = Math.max(first, -top - scrollY);
    const to = Math.min(end, document.documentElement.scrollHeight - innerHeight - top - scrollY);
    const at = first + ((-top - from) / (to - from)) * (end - first);
    const next = marks.findIndex((m) => at < m.at);
    if (next === 0) return 0;
    if (next < 0) return length;
    const [m, n] = [marks[next - 1], marks[next]];
    return m.time + ((at - m.at) / (n.at - m.at)) * (n.time - m.time);
  };

  /** Phones: the same for one map, which is held still by `pin`. */
  const held = (box: HTMLElement, pin: HTMLElement, { map, ends }: Part) => {
    const travel = box.offsetHeight - pin.offsetHeight;
    if (travel > REST) return ends * clamp((parseFloat(getComputedStyle(pin).top) - box.getBoundingClientRect().top + LEAD) / (travel - REST + LEAD));
    // no room to hold it still: the line is drawn while the map goes up the screen
    const { top, height } = map.getBoundingClientRect();
    return ends * clamp((innerHeight * 0.75 - top) / (innerHeight * 0.25 + height * 0.5));
  };

  let running = false;
  let before = 0;
  const step = (at: number) => {
    const ease = 1 - Math.exp(-Math.min(50, at - before) / 90); // a mouse wheel scrolls in jumps; the line doesn't
    before = at;
    running = false;
    const goals = rides.map((ride) => ride.wanted());
    rides.forEach((ride, i) => {
      const to = goals[i];
      if (ride.now === to) return;
      ride.now = Math.abs(to - ride.now) < 0.004 ? to : ride.now + (to - ride.now) * ease;
      draw(ride);
      running = true;
    });
    if (running) requestAnimationFrame(step);
  };
  const go = () => {
    if (running) return;
    running = true;
    before = performance.now();
    requestAnimationFrame(step);
  };

  const measure = () => {
    const split = phone.matches;
    parts.forEach((p) => {
      if (split && p.list.parentElement === column) p.map.after(p.list);
      if (!split && p.list.parentElement !== column) column.append(p.list);
      p.scale = p.map.offsetWidth / width;
      p.lines.forEach((l) => {
        if (!l.way) return;
        l.path.style.strokeDasharray = '';
        l.gap = parseFloat(getComputedStyle(l.path).strokeDasharray.split(/[ ,]+/)[1]);
      });
    });
    parts[1].starts = split ? 0 : parts[0].ends;
    if (split) {
      rides = parts.map((p, i) => {
        const [box, pin] = [sections[i], sections[i].querySelector<HTMLElement>('.pin')!];
        const map = p.map.offsetHeight;
        pin.style.setProperty('--height', `${pin.offsetHeight}px`);
        pin.style.setProperty('--map', `${map}px`);
        // the map and most of the texts have to fit, or it isn't worth holding them still
        box.classList.toggle('loose', innerHeight < Math.max(map + 110, pin.offsetHeight * 0.75));
        return { parts: [p], now: 0, wanted: () => held(box, pin, p) };
      });
    } else {
      column.style.setProperty('--height', `${column.offsetHeight}px`);
      const length = parts[0].ends + parts[1].ends;
      rides = [{ parts, now: 0, wanted: () => passing(parts, length) }];
    }
    rides.forEach((ride) => {
      ride.now = ride.wanted();
      draw(ride);
    });
  };

  root.classList.add('live');
  measure();
  addEventListener('scroll', go, { passive: true });
  new ResizeObserver(measure).observe(root);
  addEventListener('resize', measure);
}
