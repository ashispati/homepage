import { clamp } from '../lib/numbers';
import { glide, onStep } from './page';

/**
 * Flip through one outing's photos in place: the arrows, a click on the photo, the arrow keys, or a swipe.
 * @param onShow called when another photo comes into view
 */
export function photoStrip(figure: HTMLElement, onShow?: (slide: HTMLElement) => void) {
  const strip = figure.querySelector<HTMLElement>('.slides')!;
  const slides = [...strip.children] as HTMLElement[];
  const arrows = figure.querySelector<HTMLElement>('.arrows');
  const count = arrows?.querySelector('[data-count]');
  const credit = figure.parentElement!.querySelector<HTMLElement>('.credit');
  let aim = -1; // where a run of quick clicks is heading
  let timer = 0;

  const current = () => clamp(Math.round(strip.scrollLeft / (strip.clientWidth || 1)), 0, slides.length - 1);
  const forget = (after: number) => {
    clearTimeout(timer);
    timer = window.setTimeout(() => (aim = -1), after);
  };
  /** Load the photos on either side of this one, so that the next step never waits. */
  const preload = (i = 0) =>
    [i + 1, i - 1].forEach((n) => slides[(n + slides.length) % slides.length].querySelectorAll('img').forEach((img) => (img.loading = 'eager')));
  const mark = (i: number) => {
    const slide = slides[i];
    const text = `${i + 1} / ${slides.length}`;
    if (count && count.textContent !== text) count.textContent = text;
    arrows?.classList.toggle('white', slide.dataset.tone === 'white');
    if (credit) {
      credit.classList.toggle('off', !slide.dataset.credit);
      if (slide.dataset.credit) credit.textContent = `Photo: ${slide.dataset.credit}`;
    }
    onShow?.(slide);
  };
  const show = (i: number) => {
    aim = i;
    strip.scrollTo({ left: i * strip.clientWidth, behavior: glide() });
    forget(700);
  };
  /** Back to the first photo. A strip that is hidden or moved goes back by itself, but its count would not. */
  const reset = () => {
    strip.scrollLeft = 0;
    mark(0);
  };
  const step = (by: number) => show(((aim < 0 ? current() : aim) + by + slides.length) % slides.length);

  if (slides.length > 1) {
    strip.addEventListener('scroll', () => {
      mark(current());
      preload(current());
      forget(160);
    }, { passive: true });
    strip.addEventListener('click', () => step(1));
    onStep(arrows!, figure, step);
  }
  return { show, preload, reset };
}
