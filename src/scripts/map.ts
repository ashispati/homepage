import { drawings, placeIds, places, position, type DrawingId, type Place, type PlaceId, type Side } from '../data/places';
import { all, calm, glide, onFilter, phone } from './page';
import { photoStrip } from './photo-strip';

type Box = [number, number, number, number]; // left, top, right, bottom
interface View {
  scale: number;
  x: number;
  y: number;
  width: number; // the part of the map not covered by the photos
  height: number;
  drawing?: DrawingId;
  narrow: boolean;
}

const METRES = 214; // one map pixel here; at Red Rocks, further south, 247
const METRES_RED = 247;

export function map(main: HTMLElement) {
  const one = <T extends HTMLElement>(css: string) => document.querySelector<T>(css)!;
  const stage = one('.map');
  const panel = one('.panel');
  const back = one('.whole-map');
  const east = one('.edge.east');
  const bar = one('.bar');
  const scaleBar = one('.distance i');
  const scaleText = one('.distance span');
  const pins = all('.pin', main);
  const words = all('.word', main);
  const pickers = all('[data-place]', main); // pins and the names at the edge
  const pictures = new Map(all<HTMLImageElement>('[data-drawing]', main).map((i) => [i.dataset.drawing as DrawingId, i]));

  const idOf = (e: HTMLElement) => e.dataset.place as PlaceId;
  const wordAt = new Map(words.map((w) => [w, (JSON.parse(w.dataset.at!) as number[][])[0]]));

  const strips = new Map<PlaceId, ReturnType<typeof photoStrip>>();
  let place: PlaceId | '' = '';
  let camera: View | undefined;
  let run = 0; // the current movement; an older one stops when it changes
  let size = '';

  const boxOf = (ids: PlaceId[]): Box => {
    const x = ids.map((id) => position[id][0]);
    const y = ids.map((id) => position[id][1]);
    return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
  };
  const inDrawing = (d: DrawingId) => placeIds.filter((id) => places[id].drawing === d);
  const near = placeIds.filter((id) => id !== 'red'); // Red Rocks is far off the picture
  const cascades = near.filter((id) => id !== 'eagle');

  /** Where the camera should be: the whole map, or one group of places, centred in the space beside the photos. */
  const target = (): View => {
    const [w, height] = [stage.clientWidth, stage.clientHeight];
    const small = phone.matches;
    const width = place && !small ? w - panel.offsetWidth + 40 : w;
    const drawing = place ? places[place].drawing : undefined;
    let box: Box;
    let scale: number;
    let narrow = false;
    if (drawing) {
      box = boxOf(inDrawing(drawing));
      const closest = drawings[drawing].closest * (small ? 0.8 : w > 1700 ? 1.12 : 1);
      scale = Math.min(closest, (width - (small ? 200 : 260)) / Math.max(box[2] - box[0], 1), (height - 150) / Math.max(box[3] - box[1], 1));
    } else {
      const edge = small ? 84 : 130;
      const part = boxOf(cascades);
      box = boxOf(near);
      scale = Math.min((width - (small ? 44 : 120)) / (box[2] - box[0]), (height - edge) / (box[3] - box[1]));
      // narrow screens: frame the Cascades and point to Eagle Cap, so the places stay readable
      const larger = Math.min((width - 190) / (part[2] - part[0]), (height - edge) / (part[3] - part[1]));
      if (larger > scale * (small ? 1.05 : 1.2)) {
        scale = larger;
        box = part;
        narrow = true;
      }
    }
    const lift = drawing ? 0 : small ? -8 : -14;
    return {
      scale,
      x: width / 2 - (scale * (box[0] + box[2])) / 2,
      y: height / 2 - (scale * (box[1] + box[3])) / 2 + lift,
      width,
      height,
      drawing,
      narrow,
    };
  };

  const nudged = new Map<HTMLElement, [number, number]>(); // how far a mark stands from its exact place, in pixels
  const markAt = (v: View, p: HTMLElement): [number, number] => {
    const [x, y] = onScreen(v, ...position[idOf(p)]);
    const [dx, dy] = nudged.get(p) ?? [0, 0];
    return [x + dx, y + dy];
  };
  /** Marks that would cover each other move apart until they only just touch. The place in view stays where it is. Returns where each one is. */
  const spread = (v: View, shown: HTMLElement[]) => {
    const radius = (p: HTMLElement) => (idOf(p) === place ? 19 : v.drawing ? 14 : phone.matches ? 11 : 12);
    nudged.clear();
    const at = new Map(shown.map((p) => [p, markAt(v, p)]));
    for (let round = 0, moved = true; moved && round < 200; round++) {
      moved = false;
      shown.forEach((a, i) =>
        shown.slice(i + 1).forEach((b) => {
          const [p, q] = [at.get(a)!, at.get(b)!];
          const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
          const apart = Math.hypot(dx, dy) || 0.01;
          const short = radius(a) + radius(b) - apart;
          if (short < 0.1) return;
          moved = true;
          const share = idOf(a) === place ? 0 : idOf(b) === place ? 1 : 0.5; // how much of it a moves
          const [ux, uy] = [dx / apart || 1, dy / apart];
          at.set(a, [p[0] - ux * short * share, p[1] - uy * short * share]);
          at.set(b, [q[0] + ux * short * (1 - share), q[1] + uy * short * (1 - share)]);
        }),
      );
    }
    shown.forEach((p) => {
      const [x, y] = onScreen(v, ...position[idOf(p)]);
      const [dx, dy] = [at.get(p)![0] - x, at.get(p)![1] - y];
      nudged.set(p, [dx, dy]);
      p.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`;
    });
    return at;
  };

  const onScreen = (v: View, x: number, y: number): [number, number] => [x * v.scale + v.x, y * v.scale + v.y];

  const put = (v: View) => {
    camera = v;
    const set = (e: HTMLElement, x: number, y: number, more = '') => {
      const [sx, sy] = onScreen(v, x, y);
      e.style.transform = `translate(${sx.toFixed(2)}px, ${sy.toFixed(2)}px)${more}`;
    };
    pictures.forEach((img, id) => {
      if (img.hidden) return;
      const [l, t] = drawings[id].box;
      set(img, l, t, ` scale(${v.scale.toFixed(5)})`);
    });
    pins.forEach((p) => set(p, ...position[idOf(p)]));
    words.forEach((w) => {
      const [x, y, tilt] = wordAt.get(w)!;
      set(w, x, y, ` rotate(${tilt}deg)`);
    });
    const mile = (v.scale * 1609.34) / (place === 'red' ? METRES_RED : METRES);
    const n = [100, 50, 20, 10, 5, 2, 1].find((k) => k * mile < 170) ?? 1;
    scaleBar.style.width = `${(n * mile).toFixed(1)}px`;
    scaleText.textContent = n > 1 ? `${n} miles` : '1 mile';
  };

  const show = (id: DrawingId) => {
    const img = pictures.get(id)!;
    img.hidden = false;
    const reveal = () => {
      if ((place ? places[place].drawing : 'over') === id) pictures.forEach((i, k) => i.classList.toggle('shown', k === id));
    };
    if (img.complete && img.naturalWidth) requestAnimationFrame(reveal);
    else {
      img.loading = 'eager';
      img.addEventListener('load', reveal, { once: true });
    }
  };
  /** Put away the close-ups that aren't needed any more, but not the one on show while the next one is still on its way. */
  const settle = (v: View) =>
    pictures.forEach((img, id) => {
      if (id !== 'over' && id !== v.drawing && !img.classList.contains('shown')) img.hidden = true;
    });

  /** Names: the most important first, trying each side of the mark, and left out (until pointed at) if they would touch something. */
  const label = (v: View) => {
    const close = !!v.drawing;
    const shown = pins.filter((p) => !p.hidden && !p.classList.contains('outside'));
    const at = spread(v, shown);
    shown.sort((a, b) => Number(idOf(b) === place) - Number(idOf(a) === place) || placeIds.indexOf(idOf(a)) - placeIds.indexOf(idOf(b)));

    const touch = (a: Box, b: Box, slack: number) => a[0] < b[2] - slack && b[0] < a[2] - slack && a[1] < b[3] - slack && b[1] < a[3] - slack;
    const around = ([x, y]: [number, number], r: number): Box => [x - r, y - r, x + r, y + r];
    const frame = stage.getBoundingClientRect();
    const taken: Box[] = [...all(place ? '.distance' : '.hint, .distance, .edge', stage), ...(phone.matches ? [] : [back])]
      .filter((e) => e.getClientRects().length)
      .map((e) => {
        const r = e.getBoundingClientRect();
        return [r.left - frame.left, r.top - frame.top, r.right - frame.left, r.bottom - frame.top];
      });

    shown.forEach((p) => {
      const [x, y] = at.get(p)!;
      const on = idOf(p) === place;
      const name = p.querySelector<HTMLElement>(close ? '.near' : '.far')!;
      const w = name.offsetWidth;
      const gap = on ? 23 : close ? 18 : 16;
      const corner: Record<Side, [number, number]> = {
        right: [x + gap, y - 11],
        left: [x - gap - w, y - 11],
        above: [x - w / 2, y - (on ? 44 : 37)],
        below: [x - w / 2, y + (on ? 21 : 14)],
      };
      const wanted: Side = places[idOf(p)][close ? 'closeSide' : 'side'];
      const others = (['right', 'left', 'below', 'above'] as Side[]).filter((s) => s !== wanted);
      const tries: [Side, number][] = [wanted, ...others].map((s) => [s, 0]);
      tries.push(...(close ? [-9] : [-6, 6]).flatMap((up): [Side, number][] => [['left', up], ['right', up]])); // beside the mark, a little higher or lower
      const found = tries.find(([side, up]) => {
        const [l, t] = corner[side];
        const r: Box = [l, t + up, l + w, t + up + 22];
        if (r[0] < 6 || r[2] > v.width - 6 || r[1] < 0 || r[3] > v.height) return false;
        if (taken.some((b) => touch(r, b, 0))) return false;
        const hits = shown.some((o) => {
          if (o === p) return false;
          const half = idOf(o) === place ? 18 : close ? 15 : phone.matches ? 11 : 12;
          return touch(r, around(at.get(o)!, half), 1);
        });
        if (hits) return false;
        taken.push(r);
        return true;
      });
      const [side, up] = found ?? [x > v.width * 0.6 ? 'left' : 'right', 0];
      const [left, top] = corner[side];
      name.style.left = `${left - x}px`;
      // the line is a little taller than its letters, and looks right a pixel higher beside the mark
      name.style.top = `${top - y + up - (side === 'left' || side === 'right' ? 2 : 1)}px`;
      p.classList.toggle(close ? 'unnamed-close' : 'unnamed', !found);
    });

    if (close) return;
    words.forEach((word) => {
      const text = word.firstElementChild as HTMLElement;
      const [w, h] = [text.offsetWidth, text.offsetHeight];
      const found = (JSON.parse(word.dataset.at!) as number[][]).find(([px, py, tilt]) => {
        const a = (tilt * Math.PI) / 180;
        const [x, y] = onScreen(v, px, py);
        const halfW = (w * Math.abs(Math.cos(a)) + h * Math.abs(Math.sin(a))) / 2;
        const halfH = (w * Math.abs(Math.sin(a)) + h * Math.abs(Math.cos(a))) / 2;
        const r: Box = [x - halfW, y - halfH, x + halfW, y + halfH];
        if (r[0] < 4 || r[1] < 0 || r[2] > v.width - 4 || r[3] > v.height) return false;
        if (taken.some((b) => touch(r, b, 2)) || shown.some((o) => touch(r, around(at.get(o)!, 12), 1))) return false;
        taken.push(r);
        return true;
      });
      word.classList.toggle('crowded', !found);
      if (found) wordAt.set(word, found);
    });
  };

  const move = (jump = false) => {
    stage.classList.toggle('close', !!place);
    const to = target();
    const from = camera;
    const id = ++run;
    show(to.drawing ?? 'over');
    size = `${stage.clientWidth}x${stage.clientHeight}`;
    stage.classList.toggle('narrow', to.narrow);
    east.style.top = `${Math.max(4, onScreen(to, ...position.eagle)[1] - 12).toFixed(0)}px`;
    pins.forEach((p) => {
      const [x, y] = onScreen(to, ...position[idOf(p)]);
      const outside = x < 20 || y < (to.drawing ? 44 : 20) || x > to.width - 12 || y > to.height - 12;
      p.classList.toggle('outside', outside || (!to.drawing && !!(places[idOf(p)] as Place).closeOnly));
    });
    label(to);

    if (jump || calm.matches || !from) {
      stage.classList.remove('moving');
      put(to);
      settle(to);
      return;
    }
    // move and zoom around one fixed point, so the path is straight on the ground
    const ratio = to.scale / from.scale;
    const slide = Math.abs(Math.log(ratio)) < 0.25;
    let began = 0;
    stage.classList.add('moving');
    const step = (now: number) => {
      if (id !== run) return;
      began ||= now;
      const k = Math.min(1, (now - began) / 1150);
      if (k >= 1) {
        put(to);
        setTimeout(() => {
          if (id !== run) return;
          settle(to);
          stage.classList.remove('moving');
        }, 750);
        return;
      }
      const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      const scale = slide ? from.scale + (to.scale - from.scale) * e : from.scale * ratio ** e;
      const part = slide ? e : (scale - from.scale) / (to.scale - from.scale);
      put({ ...to, scale, x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part });
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const pick = (id: PlaceId | '', scroll = true) => {
    const before = place;
    place = id;
    pickers.forEach((b) => {
      b.classList.toggle('on', idOf(b) === id);
      b.setAttribute('aria-pressed', String(idOf(b) === id));
    });
    if (id) {
      all('[data-panel]', panel).forEach((s) => (s.hidden = s.dataset.panel !== id));
      strips.get(id)?.preload();
    }
    panel.classList.toggle('shown', !!id);
    back.hidden = !id;
    move();
    if (scroll && id) {
      const top = scrollY + main.getBoundingClientRect().top - (phone.matches ? 0 : bar.offsetHeight - 1);
      if (Math.abs(scrollY - top) > 4) scrollTo({ top: Math.max(0, top), behavior: glide() });
    }
    if (!id && before && document.activeElement === document.body) {
      pickers.find((b) => idOf(b) === before && !b.hidden && !b.classList.contains('outside'))?.focus({ preventScroll: true });
    }
  };

  // ---- pointing: the closest mark within reach, or a name
  const under = (e: MouseEvent) => {
    const on = e.target as HTMLElement;
    const edge = on.closest<HTMLElement>('.edge');
    if (edge) return edge;
    const name = on.closest<HTMLElement>('.pin > span');
    if (name && Number(getComputedStyle(name).opacity) > 0.5) return name.parentElement!;
    const frame = stage.getBoundingClientRect();
    let best: HTMLElement | undefined;
    let reach = 34;
    pins.forEach((p) => {
      if (p.hidden || p.classList.contains('outside')) return;
      const [x, y] = markAt(camera!, p);
      const d = Math.hypot(x - (e.clientX - frame.left), y - (e.clientY - frame.top));
      if (d < reach) [reach, best] = [d, p];
    });
    return best;
  };
  stage.addEventListener('click', (e) => {
    // a click with no position comes from the keyboard
    const b = e.detail === 0 ? (e.target as HTMLElement).closest<HTMLElement>('[data-place]') : under(e);
    if (b && idOf(b) !== place) pick(idOf(b));
  });
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const b = under(e);
    stage.classList.toggle('pointing', !!b);
    pins.forEach((p) => p.classList.toggle('hover', p === b));
  });
  stage.addEventListener('pointerleave', () => pins.forEach((p) => p.classList.remove('hover')));
  back.addEventListener('click', () => pick(''));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && place) pick('');
  });

  onFilter((kind) => {
    pickers.forEach((p) => (p.hidden = !!kind && p.dataset.kind !== kind));
    if (place && pickers.find((p) => idOf(p) === place)?.hidden) pick('', false);
    else label(target());
  });

  // ---- each place's photos, with the outing they belong to marked in the list
  all('[data-panel]', panel).forEach((section) => {
    const figure = section.querySelector<HTMLElement>('.strip');
    if (!figure) return;
    const outings = all('[data-first]', section);
    const strip = photoStrip(figure, (slide) =>
      outings.forEach((o) => {
        if (o.dataset.stop === slide.dataset.stop) o.setAttribute('aria-current', 'true');
        else o.removeAttribute('aria-current');
      }),
    );
    strips.set(section.dataset.panel as PlaceId, strip);
    outings.forEach((o) => o.addEventListener('click', () => strip.show(Number(o.dataset.first))));
  });

  new ResizeObserver(() => {
    if (size !== `${stage.clientWidth}x${stage.clientHeight}`) move(true);
  }).observe(stage);
  move(true);
  document.fonts.ready.then(() => label(target()));
}
