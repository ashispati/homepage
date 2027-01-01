import { clamp } from '../lib/numbers';
import { all, calm, glide, onFilter, phone } from './page';
import { photoStrip } from './photo-strip';

/**
 * The Outdoors timeline: a dot goes down the line, from one outing to the next, as the page is scrolled.
 * On larger screens the photos of the outing it is at are shown beside the line. On phones an outing opens in place.
 */
export function timeline(main: HTMLElement) {
  const one = (css: string) => main.querySelector<HTMLElement>(css)!;
  const [list, photos, track, done, here] = ['.list', '.photos', '.track', '.done', '.here'].map(one);
  const trips = all('.trip');
  const sections = all('section', main);
  const shots = new Map(all('.shot').map((shot) => [shot.dataset.for, shot]));
  const yearButtons = all('[data-go]');
  const yearOf = (trip: HTMLElement) => trip.closest('section')!.dataset.year;
  const strips = new Map([...shots.values()].map((shot) => [shot, photoStrip(shot.querySelector<HTMLElement>('.strip')!)]));

  let shown = all('.shot.on')[0]; // the photos beside the line

  // ---- where the dot is: at one of these, or on its way to it
  let stops: { trip: HTMLElement; y: number }[] = []; // y is from the top of the list
  let from = 0; // the dot is at the first outing until the page is scrolled this far,
  let to = 1; // and at the last one from here on
  let now: HTMLElement | undefined;
  let room = 0; // added below a short list

  const length = () => stops[stops.length - 1].y - stops[0].y;
  const scrollFor = (y: number) => from + (length() ? (y - stops[0].y) / length() : 0) * (to - from);

  const measure = () => {
    const top = list.getBoundingClientRect().top;
    stops = trips
      .filter((t) => !t.hidden)
      .map((trip) => {
        const knot = trip.querySelector('.knot')!.getBoundingClientRect();
        return { trip, y: knot.top + knot.height / 2 - top };
      });
    const first = stops[0].y;
    track.style.top = done.style.top = `${first}px`;
    track.style.height = done.style.height = `${length()}px`;

    // enough scrolling for each outing: a short list on a tall window gets some room below it
    const least = (stops.length - 1) * 45;
    room = phone.matches ? 0 : Math.max(0, innerHeight + least - (document.body.offsetHeight - room));
    main.style.paddingBottom = room ? `${room}px` : '';
    const most = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const mainTop = main.getBoundingClientRect().top + scrollY;
    if (phone.matches) {
      from = 0;
      to = Math.min(most, Math.max(1, top + scrollY + first + length() - innerHeight * 0.6));
    } else {
      // while the photo beside the line is in view whole
      const stuck = parseFloat(getComputedStyle(photos).top);
      from = Math.min(most, Math.max(0, mainTop - stuck));
      const tall = shown.querySelector<HTMLElement>('.strip')!.offsetHeight + 30; // 30 for a credit
      to = Math.min(most, mainTop + main.offsetHeight - room - tall - stuck);
      // in a short list, the photo is not always in view whole
      if (to - from < least) from = Math.max(0, to - least);
      if (to - from < least) to = Math.min(most, from + least);
    }
    place();
  };

  const place = () => {
    const y = stops[0].y + length() * clamp((scrollY - from) / Math.max(1, to - from));
    // the outing this is in, which can be a tall one on phones, or the next one from just before it
    const at = stops.findLast((s) => s.y <= y + 36)!;
    here.style.transform = `translateY(${at.y}px)`;
    done.style.transform = `scaleY(${length() ? (at.y - stops[0].y) / length() : 0})`;
    if (at.trip === now) return;
    now = at.trip;
    trips.forEach((t) => t.classList.toggle('now', t === now));
    yearButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.go === yearOf(at.trip))));
    if (!phone.matches) showPhotos();
  };

  // ---- the photos beside the line. Only the ones on show are in the page's layout, or the browser would load them all.
  const load = (shot?: HTMLElement) => shot && (shot.querySelector('img')!.loading = 'eager');
  const showPhotos = () => {
    // an outing without photos keeps the ones before it
    const i = stops.findIndex((s) => s.trip === now);
    const near = [...stops.slice(0, i + 1).reverse(), ...stops.slice(i + 1)].find((s) => shots.has(s.trip.dataset.id));
    const next = near && shots.get(near.trip.dataset.id);
    stops.slice(i, i + 5).forEach((s) => load(shots.get(s.trip.dataset.id)));
    if (!next || next === shown) return;
    const old = shown;
    shown = next;
    load(next);
    next.hidden = false;
    next.getBoundingClientRect(); // so that it starts from see-through
    next.classList.add('on');
    old.classList.remove('on');
    setTimeout(() => {
      if (old.classList.contains('on')) return;
      strips.get(old)!.reset();
      old.hidden = true;
    }, calm.matches ? 0 : 450);
  };

  // ---- phones: open an outing, and close it
  const setOpen = (trip: HTMLElement, open: boolean) => {
    const shot = shots.get(trip.dataset.id)!;
    const inside = trip.querySelector<HTMLElement>('.inside')!;
    trip.classList.toggle('open', open);
    trip.querySelector('.pick')!.setAttribute('aria-expanded', String(open));
    if (open) {
      shot.hidden = false;
      load(shot);
      inside.firstElementChild!.append(shot);
      return;
    }
    if (trip.getBoundingClientRect().top < 52) trip.scrollIntoView({ behavior: 'instant' });
    setTimeout(() => trip.classList.contains('open') || putBack(shot), calm.matches ? 0 : 400);
  };
  const putBack = (shot: HTMLElement) => {
    photos.append(shot);
    strips.get(shot)!.reset();
    shot.hidden = shot !== shown;
  };

  trips.forEach((trip) => {
    trip.querySelector('.pick')?.addEventListener('click', () => {
      if (phone.matches) setOpen(trip, !trip.classList.contains('open'));
      else goTo(trip);
    });
  });
  const goTo = (trip: HTMLElement) => scrollTo({ top: scrollFor(stops.find((s) => s.trip === trip)!.y), behavior: glide() });

  // ---- filters and years
  onFilter((kind) => {
    trips.forEach((t) => (t.hidden = !!kind && t.dataset.kind !== kind));
    sections.forEach((s) => (s.hidden = all('.trip', s).every((t) => t.hidden)));
    yearButtons.forEach((b) => (b.hidden = sections.find((s) => s.dataset.year === b.dataset.go)!.hidden));
    now = undefined; // the dot may stay at the same outing, but the photos may be of one that is gone
    measure();
  });
  yearButtons.forEach((b) =>
    b.addEventListener('click', () => {
      const first = stops.find((s) => yearOf(s.trip) === b.dataset.go)!;
      if (first === stops[0]) scrollTo({ top: 0, behavior: glide() });
      else goTo(first.trip);
    }),
  );

  // ---- keep up with the window
  const change = () => {
    trips.filter((t) => t.classList.contains('open')).forEach((t) => {
      t.classList.remove('open');
      putBack(shots.get(t.dataset.id)!);
    });
    all('.pick').forEach((b) => (phone.matches ? b.setAttribute('aria-expanded', 'false') : b.removeAttribute('aria-expanded')));
    now = undefined;
    measure();
  };
  change();
  requestAnimationFrame(() => main.classList.toggle('gliding', !calm.matches));
  calm.addEventListener('change', () => main.classList.toggle('gliding', !calm.matches));
  phone.addEventListener('change', change);
  new ResizeObserver(measure).observe(list);
  addEventListener('resize', measure);
  addEventListener('scroll', place, { passive: true });
}
