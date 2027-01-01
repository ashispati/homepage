// Prepares the photos named in src/content/outings.yaml and src/content/photography.yaml for the site.
// Reads the originals from ../example_photos and ../photography_originals (never changed, never part of this project)
// and writes smaller copies to src/assets: turned upright, in sRGB, with no metadata, so no location data.
//
//   npm run photos            only new or changed originals
//   npm run photos -- --all   all of them again
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, parse } from 'node:path';
import { load } from 'js-yaml';
import sharp from 'sharp';

const root = join(import.meta.dirname, '..');
const all = process.argv.includes('--all');
const read = (name) => load(readFileSync(join(root, `src/content/${name}.yaml`), 'utf8'));
const time = (f) => statSync(f, { throwIfNoEntry: false })?.mtimeMs ?? 0;

const outings = read('outings').flatMap((trip) =>
  (trip.photos ?? []).map(({ photo }) => ({ photo, original: photo })),
);
const photography = read('photography').photos.map(({ photo, original = photo }) => ({ photo, original }));
// photos in src/assets/photos that belong to other pages are not checked here
const sets = [
  { name: 'outings', from: '../example_photos', to: 'src/assets/outings', longest: 2048, photos: outings },
  { name: 'photography', from: '../photography_originals', to: 'src/assets/photos', longest: 2560, photos: photography },
];

const jobs = [];
const missing = [];
for (const { name, from, to, longest, photos } of sets) {
  const [source, target] = [join(root, from), join(root, to)];
  const originals = new Map((existsSync(source) ? readdirSync(source) : []).map((f) => [parse(f).name, f]));
  mkdirSync(target, { recursive: true });
  const before = jobs.length;
  for (const { photo, original } of photos) {
    const out = join(target, `${photo}.webp`);
    const file = originals.get(original);
    if (!file) {
      if (!time(out)) missing.push(`${original} (${from})`);
    } else if (all || time(out) < time(join(source, file))) {
      jobs.push({ file: join(source, file), out, longest });
    }
  }
  const named = new Set(photos.map((p) => p.photo));
  console.log(`${name}: ${jobs.length - before} photos to prepare, ${named.size} named in ${name}.yaml.`);
  const unused = readdirSync(target).map((f) => parse(f).name).filter((n) => n && !n.startsWith('.') && !named.has(n));
  if (unused.length) console.log(`  Not named in ${name}.yaml. If no other page uses them, they are safe to delete from ${to}: ${unused.join(', ')}`);
}

const work = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    await sharp(job.file)
      .autoOrient()
      .resize({ width: job.longest, height: job.longest, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 86, effort: 5 })
      .toFile(job.out);
  }
};
await Promise.all([work(), work(), work(), work()]);

if (missing.length) {
  console.error(`No original found for: ${missing.join(', ')}`);
  process.exit(1);
}
