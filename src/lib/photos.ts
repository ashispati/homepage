import { join } from 'node:path';
import type { ImageMetadata } from 'astro';
import sharp from 'sharp';

const files = import.meta.glob<{ default: ImageMetadata }>('/src/assets/{outings,photos}/*.{webp,jpg,jpeg,png}', { eager: true });
const byName = new Map(Object.entries(files).map(([path, file]) => [path.split('/').pop()!.replace(/\.\w+$/, ''), { path, image: file.default }]));

function find(name: string) {
  const found = byName.get(name);
  if (!found) throw new Error(`There is no photo called "${name}" in src/assets/photos or src/assets/outings. For an outing, run: npm run photos`);
  return found;
}

/** The photo with this file name (without its ending). */
export const photo = (name: string) => find(name).image;

export const ratio = (name: string) => Math.round((photo(name).width / photo(name).height) * 10000) / 10000;

const INK = [20, 24, 28];
const WHITE = [255, 255, 255];
const linear = (v: number) => (v <= 10 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const light = (c: number[]) => 0.2126 * linear(c[0]) + 0.7152 * linear(c[1]) + 0.0722 * linear(c[2]);
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const tones = new Map<string, Promise<'dark' | 'white'>>();

/** Whether dark or white arrows are easier to read over the bottom left corner of the photo. */
export function arrowTone(name: string) {
  if (!tones.has(name)) tones.set(name, measure(join(process.cwd(), find(name).path)));
  return tones.get(name)!;
}

async function measure(file: string) {
  const width = 440;
  const small = await sharp(file).resize(width).blur(9).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { height, channels } = small.info;
  const dark: number[] = [];
  const white: number[] = [];
  for (let y = height - 58; y < height - 14; y += 2) {
    for (let x = 14; x < 14 + 122; x += 2) {
      const i = (y * width + x) * channels;
      const under = (tint: number[]) => tint.map((t, c) => small.data[i + c] * 0.75 + t * 0.25);
      dark.push(contrast(light(under(WHITE)), light(INK)));
      white.push(contrast(light(under(INK)), light(WHITE)));
    }
  }
  const nearWorst = (list: number[]) => list.sort((a, b) => a - b)[Math.floor(list.length / 20)];
  return nearWorst(dark) >= nearWorst(white) ? 'dark' : 'white';
}
