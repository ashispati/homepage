// What the scripts of several pages need.
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** The width at which the styles change to one column. */
export const phone = matchMedia('(max-width: 760px)');
export const glide = (): ScrollBehavior => (calm.matches ? 'auto' : 'smooth');

export const all = <T extends HTMLElement = HTMLElement>(css: string, within: ParentNode = document) => [...within.querySelectorAll<T>(css)];

/** The filters in the bar of the three Outdoors pages. The kind is '' for all of them. */
export function onFilter(show: (kind: string) => void) {
  const buttons = all('[data-show]');
  buttons.forEach((button) =>
    button.addEventListener('click', () => {
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      show(button.dataset.show!);
    }),
  );
}

/** The arrows on a photo (Arrows.astro), and the arrow keys while the focus is within the second element. */
export function onStep(arrows: HTMLElement, within: HTMLElement, step: (by: number) => void) {
  all('[data-step]', arrows).forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.step))));
  within.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
  });
}
