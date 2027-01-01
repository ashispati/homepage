/**
 * The figure on the Research page goes from one area to the next as the page is scrolled, and back again.
 * On larger screens it is held still for that, together with its three texts. On phones everything below it is held too,
 * and moved up from here: as fast as the page would go, but with a stop for a while when a text is right below the figure.
 * Where the window is too low for that, or with reduced motion, an area is picked by pointing at it or tapping it.
 */
import { calm, phone } from './page';

export function tune(box: HTMLElement) {
  const held = box.querySelector<HTMLElement>('.held')!;
  const rest = box.querySelector<HTMLElement>('.rest')!;
  const figure = box.querySelector<HTMLElement>('.figure')!;
  const texts = box.querySelector<HTMLElement>('.ways')!;
  const sections = [...texts.querySelectorAll('section')];
  const buttons = sections.map((s) => s.querySelector('button')!);
  let now = 0;
  /** The area a click is on its way to. */
  let going: number | undefined;

  /** In pixels of scrolling since the figure came to a stop: where each area begins, and where a click on it goes to. */
  let begins = [0, 0, 0];
  let goesTo = [0, 0, 0];
  /** Phones: how far up each text has to go to be right below the figure, and how long it stays there. */
  let ups = [0, 0, 0];
  let stay = 0;

  const show = (i: number) => {
    if (i === now) return;
    now = i;
    delete box.dataset.first;
    box.dataset.way = buttons[i].dataset.to;
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
  };

  const still = () => !calm.matches && !box.classList.contains('loose');
  /** What is held still, and what it is held in. */
  const pinned = () => (phone.matches ? [box.querySelector<HTMLElement>('.all')!, box] : [held, held.parentElement!]);
  const scrolled = () => {
    const [pin, room] = pinned();
    return parseFloat(getComputedStyle(pin).top) - room.getBoundingClientRect().top;
  };

  const follow = () => {
    if (!still()) return;
    const at = scrolled();
    if (phone.matches) {
      const up = ups.reduce((sum, to, i) => (i ? sum + Math.min(to - ups[i - 1], Math.max(0, at - i * stay - ups[i - 1])) : 0), 0);
      texts.style.transform = `translateY(${-up}px)`;
      rest.style.transform = `translateY(${ups[2] - up}px)`;
    }
    const i = Math.max(0, begins.findLastIndex((b) => at >= b));
    if (i === going) going = undefined;
    if (going === undefined) show(i);
  };

  const pick = (i: number) => {
    show(i);
    if (!still()) return;
    going = i;
    scrollTo({ top: scrollY + goesTo[i] - scrolled(), behavior: 'smooth' });
  };

  const measure = () => {
    const tops = sections.map((s) => s.offsetTop - sections[0].offsetTop);
    const heights = sections.map((s) => s.offsetHeight);
    // on phones the figure and any one of the texts have to fit, on larger screens all of it
    const needed = phone.matches ? Math.max(...heights) + 40 : texts.offsetHeight + 24;
    box.classList.toggle('loose', innerHeight < figure.offsetHeight + needed);
    texts.style.transform = rest.style.transform = '';
    ups = phone.matches ? tops : [0, 0, 0];
    box.style.setProperty('--up', `${ups[2]}px`);
    box.style.setProperty('--height', `${held.offsetHeight}px`);
    const [pin, room] = pinned();
    const way = room.offsetHeight - pin.offsetHeight;
    stay = (way - ups[2]) / 3;
    begins = phone.matches ? [0, stay + ups[1] / 2, 2 * stay + (ups[1] + ups[2]) / 2] : [0, way * 0.3, way * 0.7];
    goesTo = phone.matches ? [0, 1.5 * stay + ups[1], 2.5 * stay + ups[2]] : [0, way * 0.5, way * 0.9];
    follow();
  };

  sections.forEach((section, i) => {
    section.addEventListener('click', () => pick(i));
    section.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && !still() && show(i));
  });
  // phones: the browser doesn't know about the stops when it scrolls to a link that was reached with the keyboard
  rest.addEventListener('focusin', (e) => {
    const link = e.target as HTMLElement;
    if (!phone.matches || !still() || !link.matches(':focus-visible')) return;
    requestAnimationFrame(() => {
      const { top, bottom } = link.getBoundingClientRect();
      if (top >= 0 && bottom <= innerHeight) return;
      scrollBy(0, Math.max(0, ups[2] + 3 * stay - scrolled()));
      follow();
      link.scrollIntoView({ block: 'nearest' });
    });
  });
  // whoever scrolls on their own isn't on the way to anything any more
  for (const event of ['wheel', 'touchstart']) addEventListener(event, () => (going = undefined), { passive: true });
  addEventListener('scroll', follow, { passive: true });
  addEventListener('resize', measure);
  calm.addEventListener('change', measure);
  const sizes = new ResizeObserver(measure);
  sizes.observe(figure);
  sizes.observe(texts);
  measure();
  box.classList.add('live');
}
