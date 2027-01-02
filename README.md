# Personal site

Built with [Astro](https://astro.build). Needs Node 22 or later.

| To | Run |
|---|---|
| see the site while editing, at http://localhost:4321/homepage/ | `npm run dev` |
| try it on a phone on the same Wi-Fi (open the "Network" address it prints) | `npm run phone` |
| prepare new photos, for outings and the Photography page | `npm run photos` |
| check everything and build the files to publish, in `dist/` | `npm run build` |

After a fresh copy, run `npm install` once.

## Changing the words

All text is in `src/content/`. Pages update as soon as a file is saved.

| File | What it holds |
|---|---|
| `home.yaml`, `about.yaml`, `research.yaml` | the text of those pages |
| `publications.yaml` | the publication list |
| `outings.yaml` | every climb, day on rock and race, for the timeline, the map and the stats, and running milestones, for the timeline only |
| `stats.yaml` | the running numbers on the Stats page |
| `photography.yaml` | the photos in the order they hang, with locations, dates and tags |

The menu and contact links are in `src/data/site.ts`; the contact links are shown as icons, which are drawn in `src/components/Icon.astro`. Text in `[square brackets]` is still to be written.

## Adding an outing

1. Put the original photos in `../example_photos` (outside this project, and never published).
2. Add an entry at the top of `outings.yaml`. The first photo listed is the highlight. The fields are explained at the top of the file. The feet and route grades also feed the Stats page, which brings itself up to date.
3. Run `npm run photos`. It makes smaller copies without location data in `src/assets/outings`.

A new place also needs an entry in `src/data/places.ts`. The order there decides whose name is shown when space is short, the most important first. If it lies outside the existing close-up drawings, it needs a drawing of its own, made with `../mockups/tools/terrain.py` from the elevation data in `../mockups/terrain_data`.

## Adding a running milestone

Add an entry to `outings.yaml` with `kind: milestone`, a date, a `title` and a `line`. Put the number in the title. It has no place, and a photo is optional.

## Bringing the running stats up to date

`stats.yaml` holds the miles of each week and the pace and length of every run, without dates, names or places. It was read from Strava and is not connected to it, so replace all of it at once. What each part means is explained in the file.

## Adding a photograph

1. Put the full-sized original in `../photography_originals` (outside this project, and never published).
2. Add it to `photography.yaml` with its location, date and tags. The order in that file is the order on the wall. If the photo should have another name on the site, write the file's name after `original`.
3. Run `npm run photos`. It makes a smaller copy without location data in `src/assets/photos`.

The two word clouds that filter the photos are made from that file: one from the tags, one from the last part of each location (the state or country). New words turn up by themselves, so check the cloud for misspelt tags. Places that should have a word of their own, like Portland, are listed in `places`.

## Publishing

Each push to `main` checks and builds the site and puts it on GitHub Pages, at https://ashispati.github.io/homepage/ (`.github/workflows/deploy.yml`). On GitHub, Settings > Pages > Source has to be "GitHub Actions".

`/homepage` is the name of the repository. If that changes, change `base` in `astro.config.mjs` too. At an address of its own, without a name behind it, the site needs no `base`.

## Before publishing

- Fill in everything in `[square brackets]`.
- The old site stays at https://ashispati.github.io, with the InpaintNet demo at `/inpaintnet/`. Move the demo here before this site replaces the old one.
