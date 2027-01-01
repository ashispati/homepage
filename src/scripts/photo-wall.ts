// The Photography page: words picked in the two clouds choose which photos hang on the wall.
import { plural } from '../lib/numbers';
import { wall } from '../lib/wall';
import { gallery } from './gallery';
import { all, phone } from './page';

export function photoWall() {
  const el = document.querySelector<HTMLElement>('.wall')!;
  const words = all('[data-word]');
  const status = document.querySelector<HTMLElement>('[data-status]')!;
  const showAll = document.querySelector<HTMLElement>('[data-all]')!;
  /** On phones, the button that brings out the clouds. */
  const open = document.querySelector<HTMLElement>('[aria-controls="clouds"]')!;
  const photos = all('button', el).map((button) => ({
    button,
    img: button.querySelector('img')!,
    words: button.dataset.words!.split(' '),
    ratio: Number(button.dataset.ratio),
  }));
  const hint = status.textContent!;
  const view = gallery(document.querySelector<HTMLDialogElement>('.view')!, (i) => photos[i].button);
  const word = (id: string) => words.find((w) => w.dataset.word === id);
  const group = (id: string) => word(id)!.dataset.group;
  const matches = (ids: string[]) => photos.filter((p) => ids.every((id) => p.words.includes(id)));
  /** The words picked, as in "Lakes, Oregon". */
  const title = () => words.filter((w) => picked.includes(w.dataset.word!)).map((w) => w.textContent).join(', ');
  /** These words with one more, which takes the place of another subject or place. */
  const adding = (id: string) => [...picked.filter((other) => group(other) !== group(id)), id];
  let picked: string[] = [];
  let timer = 0;

  const set = (style: CSSStyleDeclaration, values: Record<string, number>) =>
    Object.entries(values).forEach(([name, value]) => style.setProperty(name, String(value)));

  function hang(move: boolean) {
    const chosen = matches(picked);
    const { height, photos: spots } = wall(chosen.map((p) => p.ratio));
    clearTimeout(timer);
    el.classList.toggle('moving', move);
    if (move) timer = window.setTimeout(() => el.classList.remove('moving'), 800);
    chosen.forEach((p, i) => {
      const { place, sizes } = spots[i];
      set(p.button.style, place);
      if (p.img.sizes !== sizes) p.img.sizes = sizes;
    });
    photos.forEach((p) => p.button.classList.toggle('away', !chosen.includes(p)));
    set(el.style, height);

    words.forEach((w) => {
      const id = w.dataset.word!;
      w.setAttribute('aria-pressed', String(picked.includes(id)));
      w.classList.toggle('none', !matches(adding(id)).length);
    });
    status.textContent = picked.length ? `${title()}: ${plural(chosen.length, 'photograph')}` : hint;
    status.parentElement!.classList.toggle('idle', !picked.length);
    showAll.hidden = !picked.length;
  }

  function pick(ids: string[]) {
    picked = ids;
    history.replaceState(history.state, '', picked.length ? `#${picked.join('+')}` : location.pathname + location.search);
    hang(true);
  }
  /** The words in the address, as in /photography/#waterfalls+iceland */
  function read() {
    const ids: string[] = [];
    for (const id of location.hash.slice(1).split('+')) {
      if (word(id) && !ids.some((other) => group(other) === group(id)) && matches([...ids, id]).length) ids.push(id);
    }
    return ids;
  }

  words.forEach((w) =>
    w.addEventListener('click', () => {
      const id = w.dataset.word!;
      if (picked.includes(id)) pick(picked.filter((other) => other !== id));
      // a word that has nothing in common with the other one starts afresh
      else pick(matches(adding(id)).length ? adding(id) : [id]);
    }),
  );
  showAll.addEventListener('click', () => {
    pick([]);
    // this button goes away, so the next one down the page would be a photo
    (phone.matches ? open : words[0]).focus({ preventScroll: true });
  });
  open.addEventListener('click', () => open.setAttribute('aria-expanded', String(open.getAttribute('aria-expanded') !== 'true')));
  photos.forEach((p, i) =>
    p.button.addEventListener('click', () => {
      const chosen = matches(picked).map((c) => photos.indexOf(c));
      view.open(chosen, i, title());
    }),
  );
  addEventListener('hashchange', () => {
    const ids = read();
    if (ids.join() === picked.join()) return;
    picked = ids;
    hang(true);
  });

  // the bubbles hold still while they are out of sight
  const clouds = document.querySelector('#clouds')!;
  new IntersectionObserver((entries) => clouds.classList.toggle('away', !entries.at(-1)!.isIntersecting)).observe(clouds);

  picked = read();
  if (picked.length) hang(false);
}
