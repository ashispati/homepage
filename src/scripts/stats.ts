import { all, calm, onFilter } from './page';

/** The Stats page: more about what is pointed at is beside or below the title of its figure, the lines draw themselves once, and the filters pick a part. */
export function stats(main: HTMLElement) {
  // ---- pointing
  all('figure').forEach((figure) => {
    const line = figure.querySelector<HTMLElement>('.note')!;
    let on: Element | null = null;
    const explain = (next: Element | null) => {
      if (next === on) return;
      // the figure doesn't move when the text gets shorter
      if (!on) line.style.minHeight = `${line.offsetHeight}px`;
      if (!next) line.style.minHeight = '';
      on?.classList.remove('on');
      next?.classList.add('on');
      on = next;
      line.textContent = (next as HTMLElement | SVGElement | null)?.dataset.note ?? '';
    };
    const under = (e: PointerEvent) => {
      const at = e.target as Element;
      const small = at.closest('.peaks li, .swarm svg, .wall');
      if (!small) return at.closest('[data-note]');
      // lines, dots and holds are small, so the closest one will do, and for a mountain the closest of its own
      let [best, reach]: [Element | null, number] = [null, small.matches('li') ? Infinity : 12];
      small.querySelectorAll('[data-note]').forEach((mark) => {
        const box = mark.getBoundingClientRect();
        const [x, y] = [Math.abs(box.left + box.width / 2 - e.clientX), Math.abs(box.top + box.height / 2 - e.clientY)];
        const far = mark.matches('circle') ? Math.hypot(x, y) - box.width / 2 : Math.hypot(Math.max(0, x - box.width / 2), Math.max(0, y - box.height / 2));
        if (far < reach) [best, reach] = [mark, far];
      });
      return best;
    };
    figure.addEventListener('pointermove', (e) => explain(under(e)));
    figure.addEventListener('pointerdown', (e) => explain(under(e)));
    figure.addEventListener('pointerleave', (e) => e.pointerType === 'touch' || explain(null));
  });

  // ---- the climbs draw themselves when they come into view, once
  if (!calm.matches) {
    const peaks = main.querySelector('.peaks')!;
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        peaks.classList.remove('waiting');
        seen.disconnect();
      },
      { threshold: 0.35 },
    );
    peaks.classList.add('waiting');
    seen.observe(peaks);
  }

  // ---- filters, the same as on the timeline and the map
  const bar = document.querySelector<HTMLElement>('.bar')!;
  onFilter((kind) => {
    all('[data-kinds]').forEach((part) => (part.hidden = !!kind && !part.dataset.kinds!.split(' ').includes(kind)));
    all('[data-kind]').forEach((mark) => mark.classList.toggle('faded', !!kind && mark.dataset.kind !== kind));
    const sums = all('[data-sum]');
    const own = sums.some((s) => s.dataset.sum === kind) ? kind : '';
    sums.forEach((s) => (s.hidden = s.dataset.sum !== own));
    // start at the top of what is left, if the page was scrolled
    const above = main.getBoundingClientRect().top - bar.offsetHeight;
    if (above < 0) scrollBy(0, above);
  });
}
