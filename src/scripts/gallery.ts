// The large view on the Photography page: one photo at a time, from those that were on the wall.
// Go through them with the arrows, a click on the photo, the arrow keys, or a swipe.
import { all, onStep } from './page';

export function gallery(view: HTMLDialogElement, onWall: (photo: number) => HTMLElement) {
  const stage = view.querySelector<HTMLElement>('.stage')!;
  const photos = [...stage.querySelectorAll('img')];
  const labels = all('.label p', view);
  const heading = view.querySelector<HTMLElement>('h2')!;
  const arrows = view.querySelector<HTMLElement>('.arrows')!;
  const count = arrows.querySelector('[data-count]')!;
  const everything = heading.textContent!;
  let chosen: number[] = []; // the photos to go through
  let at = 0; // where we are in them

  const load = (n: number) => {
    const img = photos[chosen[(n + chosen.length) % chosen.length]];
    img.classList.add('ready');
    img.loading = 'eager';
    return img;
  };
  const show = (n: number) => {
    at = (n + chosen.length) % chosen.length;
    const photo = chosen[at];
    const img = load(at);
    labels.forEach((c, i) => (c.hidden = i !== photo));
    count.textContent = `${at + 1} / ${chosen.length}`;
    const reveal = () => {
      if (chosen[at] !== photo) return; // the reader has moved on
      photos.forEach((p, i) => {
        p.classList.toggle('shown', i === photo);
        if (i === photo) p.removeAttribute('aria-hidden');
        else p.setAttribute('aria-hidden', 'true');
      });
      arrows.classList.toggle('white', img.dataset.tone === 'white');
    };
    if (img.complete && img.naturalWidth) reveal();
    else img.decode().then(reveal, reveal);
    load(at + 1);
    load(at - 1);
  };
  const step = (by: number) => chosen.length > 1 && show(at + by);

  // the browser's Back button closes the view too, so opening it adds a step to go back over
  const close = () => (history.state?.view ? history.back() : view.close());
  addEventListener('popstate', () => view.open && view.close());
  view.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  view.addEventListener('close', () => {
    photos.forEach((p) => p.classList.remove('shown'));
    // back on the wall, at the photo that was open last
    const button = onWall(chosen[at]);
    button.focus({ preventScroll: true });
    // after the browser has put the page back where it was
    setTimeout(() => button.scrollIntoView({ block: 'nearest', behavior: 'instant' }), 50);
  });
  view.querySelector('.close')!.addEventListener('click', close);
  onStep(arrows, view, step);

  let from: [number, number] | null = null;
  let swiped = false;
  stage.addEventListener('pointerdown', (e) => {
    from = [e.clientX, e.clientY];
    swiped = false;
  });
  stage.addEventListener('pointercancel', () => (from = null));
  stage.addEventListener('pointerup', (e) => {
    if (!from) return;
    const [x, y] = [e.clientX - from[0], e.clientY - from[1]];
    from = null;
    if (Math.abs(x) <= 36 || Math.abs(x) <= Math.abs(y)) return;
    swiped = true;
    step(x < 0 ? 1 : -1);
  });
  stage.addEventListener('click', (e) => {
    if (swiped) {
      swiped = false;
      return;
    }
    const r = photos[chosen[at]].getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) step(1);
    else close();
  });

  return {
    open(selection: number[], photo: number, title: string) {
      chosen = selection;
      heading.textContent = title || everything;
      arrows.hidden = chosen.length < 2;
      stage.classList.toggle('several', chosen.length > 1);
      history.pushState({ view: true }, '');
      view.showModal();
      view.focus(); // rather than Close, which would get a box around it at the first arrow key
      show(chosen.indexOf(photo));
    },
  };
}
