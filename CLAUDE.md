# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@README.md

A static Astro site with no UI framework. There are no tests and no linter: `npm run build` is the check. It type-checks, validates every content file against `src/content.config.ts`, and fails on a photo name that doesn't exist. `npx astro check` does only the type check. To prepare every photo again rather than only new ones, run `npm run photos -- --all`.

## Everything in this folder is meant to be public

The parent folder holds private material: original photos with location data, and activity logs with notes. Never copy from it into this project. Photos come in only through `npm run photos`, or with their metadata removed. It reads `../example_photos` for outings and `../photography_originals` for the Photography page. Placeholders and missing photo credits are written in `[square brackets]`; never invent text or names to fill them.

## What pages share

Pages hold layout only. Their words come from `src/content/*.yaml`, and `inline()` in `src/lib/text.ts` turns the `[text](url)` links in them into HTML. Look in these places before writing a style or a helper:

- `src/styles/global.css` has the colours, sizes and easings as variables, and these classes: `.page` (as wide as the content, on phones too), `.act` (words that do something) and `.choice` (one of several, grey until picked), with `.reach` for a finger's height and an icon, `.covers` (everything around the words can be clicked), `.lead`, `.date`, `.caption`, `.muted` (grey, with `<b>` dark), `.on-map` (names on a map), `.rider` (the dot at the end of a line), `.on-phones` and `.on-larger`. A page only adds what is its own. A rule on a page outranks these, so don't repeat there what they already say.
- `src/scripts/page.ts` has `phone`, `calm` (reduced motion), the filters of the Outdoors pages and the arrows with their keys.
- `src/lib/numbers.ts` has rounding, plurals and `chance()`; it runs in the build and in the browser.
- `src/lib/photos.ts` looks photos up by file name, without the ending. `arrowTone()` there measures each photo at build time to choose dark or white arrows.

## Outdoors

One data set with three views. `getTrips()` in `src/lib/trips.ts` reads `outings.yaml` and writes the sentences ("Nine routes, up to 5.9+"), so change wording there, not on a page. The timeline, the map and the stats all use it and share `OutdoorsHead.astro` (view switch on the left, activity filters on the right). The timeline and the map also share `Credit.astro`, and `PhotoStrip.astro` with `scripts/photo-strip.ts` (flipping through photos in place).

- **Kinds**: alpine snow, alpine rock, cragging rock and running, named in `kinds` in `src/lib/trips.ts`, which the filters and the map's legend are made from. The split of the climbs follows the owner's own log; don't guess it for a new one. A new kind (cragging ice is planned) needs a name in `kinds`, a place in the schema and in `describe()`, and a mark in `Icon.astro`. Every kind in the list gets a filter, so add it together with its first outing.
- **Running milestones** are entries of `kind: milestone`. They have no place, so they are on the timeline and not on the map, and `getTrips()` gives them the kind `race`, so the Running filter shows them with the races.
- Climbs are dated by the summit day. Outings that didn't reach the top are included.
- What belongs to one view only is directly below the view's name, not in the bar the views share: the years on the timeline, "Whole map" in the map's corner. On phones that row is the only one that stays in view. There is no introduction beside the title.

**Timeline** (`scripts/timeline.ts`) is a straight line down the page with an entry for each outing, and a dot that glides from one entry to the next as the page is scrolled.

- The script works out between which two scroll positions the dot moves (`from` and `to`), so that on larger screens the photo is in view whole at every stop, the last ones included. A short list on a tall window gets some `room` below it, or there would not be enough scrolling to reach every entry.
- On larger screens the photos of the outing the dot is at are beside the line, and clicking an entry scrolls to it. An entry without photos keeps the photos before it, if they are of a kind that is shown.
- On phones each entry has a small photo, and the real ones (`.shot`) are moved into the entry when it is opened. All but the ones on show are `hidden`, or the browser would load every one.
- The line is never broken or covered, and the dot always rests on an entry, never between two. Names (`--size-minor`) and dates are right beside the line, with or without a photo. Photos are upright, 3 by 4, and the first one of an outing fills that frame; the others keep their shape.
- It shows a photo as soon as the page opens, and has little empty space.

**Map** (`scripts/map.ts`) is a topo sketch, not a satellite image.

- The camera is a scale and an offset over "map pixels", the grid the drawings in `src/assets/terrain` were made from. `toMap()` in `src/data/places.ts` converts latitude and longitude to it, and must keep matching the drawings.
- `spread()` moves marks that would cover each other a few pixels apart, and `label()` decides which names fit and on which side of the mark they go. When they compete, the place that comes first in `places.ts` wins.
- A place has one kind on the map, that of its latest outing. Marks are white symbols on orange discs (a broad snowy peak, jagged rock, a climber on a wall, a runner), explained in the legend below the map, not in the filters. Every place shows its own symbol at every zoom, never only a dot.
- On phones the map must stay large enough for the places to be readable.

**Stats**: `src/lib/stats.ts` works out four figures in the build: mountains, a wall of climbing holds, ridges of miles and a cloud of runs. `scripts/stats.ts` only tells more about what is pointed at, beside or below the title of the figure (on phones no space is kept for it, except on the wall), draws the climbs once and filters.

- Climbs and routes come from `outings.yaml`, so a new outing turns up by itself; a climbed mountain also needs its skyline in `src/data/peaks.ts`. Running comes from `stats.yaml`: no names, dates or places of single runs, because this folder is public.
- Drawings, not tables, bars or rows of big numbers. No captions that explain a figure: one that needs a sentence has to be drawn differently. A title names what is counted ("Feet climbed", "Miles per week", "Pace per mile"), numbers and names stand right at the marks, a legend has a few words at most, and totals are in one sentence beside each title. A new figure has to say something the others don't. The page stays at about three and a half screens on a desktop.
- One grey-blue for what is counted (`--stone`, down to `--pale` for the mountains far away), and orange for the climbs, the races, the trail runs and whatever is pointed at. No gradients.
- **Mountains**: real skylines at one scale for about 4.6 km on both sides of the summit; beyond that the ridges are made up, only so that nothing ends in a cliff. Each orange line goes from where a climb began to where it ended, with the feet climbed at its end, and a hollow end for turning around. A climb without `feet` has no line: never fill it in with a guess. A mountain with no other climb then has only a dot on its summit. The sentence above says "Tracked climbs total".
- **Wall**: it tells two independent things apart. Who led is the colour (orange, or pale for followed and top rope), and how it went is the mark in each pitch (an eye for onsight, a bolt for flash, a dot for redpoint, a cross for not finished). Redpoint here means finished, with a fall or a take. A hold is a route, with its pitches from first to last.
  - All of it is in `log` in `outings.yaml`, from the owner's sheet, which has only the worst pitch of a route. For a new route with several pitches, ask about the others if it wasn't a flash or an onsight. The sheet doesn't grade single pitches, so the hardest lead is taken from routes led throughout.
  - The grade is the heading of its row, as large as the smallest headings, and the count by it is small and grey: 3/15 is 3 pitches led of 15 climbed, explained once in the legend. It counts pitches, not routes, each under the grade of its route. Swapped leads and pitches not finished have no number.
  - Space keeps the rows apart, not lines. There is no caption: what a pitch was appears below the legend, or on phones below the title. On phones the legend is below the wall.
- **Cloud of runs**: a dot is larger for a longer run, and its height means nothing. The title and the legend are in its empty corners. Trail runs are known only from their type or name on Strava, so some may be missing; road runs are all the others, treadmill included. The longest run shown is 19.8 miles: one of 20 miles counts in the totals but has no dot.

## About

A journey with two small maps, and one line running through both. The texts and the order of the places are in `about.yaml`; the positions and the coasts are in `src/data/journey.ts`, and `src/lib/atlas.ts` turns them into drawings in the build. The coasts are sketched by hand and only roughly right, and there are no borders. `scripts/journey.ts` draws the line as the page is scrolled, and back again, with the same dot as on the timeline at its end.

- On larger screens the maps are on the right, one below the other, and go by like the rest of the page; only the texts on the left stay in view (`.texts`, where the script puts all of them). `passing()` ties the line to the scrolling so that the dot stays near the middle of the window. Don't hold the maps still and move them by script: they then go at another speed than the page, which looks rough.
- On phones each map stands above its own texts and is held still, by `sticky`, for its part of the line; the space for that is an `::after` in `about.astro`. Where the window is too low (`.loose`), such as on a phone held sideways, nothing is held.
- The dotted line between the maps is drawn two ways, `down` for larger screens and `across` for phones.
- The map, the line and the dot are layers of their own, and the soft edges of the map are a mask of gradients, not a blur. Otherwise Safari paints the whole map again with every step, and the page stutters.
- Without the script, or with reduced motion, all of it is simply there.
- There is one photo, the portrait, and none of single places. The title and introduction stand on its sky, so on larger screens it is a little wider than the text. On phones it runs to the edges, with the face right beside the title.
- The story is in full sentences, grey with the names of the places dark, all in `--size-medium`; only the introduction is larger. The page ends with the journey: `now` in `about.yaml`, two short texts below it, is optional and not in use.

## Photography

One wall of photos, each listed once in `photography.yaml` with any number of tags. Two small word clouds filter it: a visitor can pick one subject and one place. The page shows only the location and date of a photo, on a label below it and in the large view; `caption` stays in the file and is not shown.

- `src/lib/wall.ts` works out where each photo hangs: large and small side by side at different heights, with each photo moved up as far as the ones above it allow. It runs in the build for the whole wall and in the browser for a selection, so it must not use anything from Node. It works in hundredths of the wall's width, so nothing is measured and nothing jumps on load.
- The wall is uneven on purpose, like a gallery wall: no even grid, no equal rows, nothing cropped, and no frames, shadows or tilted photos.
- `src/lib/clouds.ts` makes both clouds from the photos: subjects from the tags, places from the state or country at the end of `location` plus the `places` listed in the yaml. A place is never a tag, and the build stops if one is. It runs in the build only and takes about a second, so the result is kept while the dev server runs. It uses a table of letter widths of Alegreya Sans, so a change of typeface needs a new table.
- The words are bubbles that drift by about two pixels, less than the gap between them: thin grey outlines with a flat, slightly uneven shape (a `border-radius` with eight numbers, always the same for the same word), no shadows or reflections. The fewer photos a word has, the smaller it is, and the less common ones are light. The only colour is on a picked one: a light orange tint with an orange outline and dark letters. They are not arranged by meaning or as a map.
- The clouds stay low, about three rows on a desktop, so that the first photos show without scrolling. On phones they are hidden until the visitor asks for them.
- The clouds are the only way to filter, and they cover every photo: no hand-kept list of words, and nothing that takes more than one click. A word that would show nothing fades, and picking it starts afresh, so the wall is never empty.
- `scripts/photo-wall.ts` is the filter. The words picked are kept in the address (`/photography/#waterfalls+iceland`), so a selection can be linked to.
- `scripts/gallery.ts` is the large view, which goes through the current selection only. It has its own code because its photos are never cropped and the frame changes shape.

## Research

One or two sentences per area, one figure (`Tune.astro`), and publications as a compact list with co-authors in a light weight and no code links. Papers open in a new tab, as the contact links do.

- The figure shows for each of the three areas what goes in, on the left, and what comes out, on the right. Sound becomes notes, beats, sections and chords. A prompt, chords and attributes become notes, some of them inpainted, and then sound. Sound becomes a pitch contour over the written notes, broken between them, and then four scores (Musicality, Pitch, Rhythm and Tone).
- It is one row of strokes, four to a beat, that move when another area is picked. `src/lib/tune.ts` works out in the build how loud each one is, which note it is part of, and how far it has turned from sound into something else; the styles do the rest. Phones have a row of their own, with fewer bars. Only a few words stand in it, and no captions.
- `scripts/tune.ts` picks the area as the page is scrolled; the animation then plays by itself, it isn't tied to the scrolling. A click on a heading scrolls to its area.
- On larger screens the figure and its three texts are held still together for about the height of a window.
- On phones the texts go by below the figure at the speed of the page, and each one stops right below it for a while (`stay`). For that, everything from the figure on is held (`.all`), the publications too, which is why they are inside `<Tune>`: the script moves the texts and the publications up together, so there is never an empty space below the texts.
- The two texts not in focus are faded; all three are in `--ink`, not grey.
- Where the window is too low (`.loose`), or with reduced motion, nothing is held or faded, and an area is picked by pointing at it or tapping it.
- The tune and the four inpainted bars are real: an example from the demo of the InpaintNet paper, in `src/data/tune.json`. The sound is drawn from the notes, and the two attributes have the tune's own values. The chords were worked out from the notes of each bar. The prompt, the performance and its scores are made up.

## Design decisions

- Character and restraint, not gimmicks: no mascots or sounds, and nothing tied to scrolling apart from the dot on the timeline, the line on the About page and the figure on the Research page. Motion is slow and rare, and off for `prefers-reduced-motion`.
- Sorts Mill Goudy is only for page titles and the name "Ashis Pati". Everything else, section headings included, is Alegreya Sans. The files are in `src/assets/fonts`, Latin letters only, and listed in `astro.config.mjs`: a new weight needs a file there, and a new typeface its licence too.
- Sizes of type and greys come from the variables at the top of `global.css`; don't write a size in pixels on a page. The exceptions are the years on the timeline, the word clouds and the name in the menu. Page titles are `--title`, the same on every page; only Home sets its own, and `PageHead.astro` makes long titles smaller on phones.
- Weight is 400. 500 is only for words over a photo or the map, and 300 only for dates (`.date`), co-authors and the less common words in the clouds. Italics are only for water on the map.
- Nothing is underlined: links and buttons show their state by the colour of their words. Orange is what is picked (the page in the menu, a view, a filter, a year), what is pointed at, contact icons included, and links in a text. Words use `--orange-text`, which is deeper and has enough contrast at small sizes; icons, lines and shapes use `--orange`, and `--tint` is the light one behind them.
- The menu is dark, other choices that aren't picked are `--soft`, and buttons have no boxes, apart from the arrows on photos.
- Photos get plenty of space around them. On larger screens every photo stays within the page margins, the one on the Home page included; only the portrait on the About page is wider. On phones both of them run from edge to edge. Photos of an outing are browsed inside the photo itself, not in a pop-up, with very see-through arrows.

## Easy to get wrong

- The site is not at the root of its address but below `/homepage/`, the `base` in `astro.config.mjs`. Write addresses in the content and in `site.ts` without it ("/about/"), and put every one on a page through `to()` in `src/lib/text.ts`, files in `public` included. `inline()` and `<Image>` already take care of it.
- Astro adds an attribute to every part of a scoped selector, so `main p` outranks `.caption`: write `main .caption`. Elements inside a child component need `:global()`.
- Sizes use `--u` (content is 90 of them wide) and `--margin`, both in `global.css`. Use `.page` or `--margin` for anything that lines up with the content, or it drifts on wide screens. `--margin` is a percentage, so it is only right in something as wide as the window.
- Never give type a size in `vw` or `cqw`: Safari enlarges it a second time when the page is zoomed, and the name on the Home page then runs into the photo. Use `--u` or `--vw`, which are safe; the top of `global.css` explains how, and the word clouds do the same with `--cqw-number`.
- The phone breakpoint, 760px, is also in `scripts/page.ts`, `lib/wall.ts` and the `sizes` of photos. Photography stacks at 900px, which is also in `lib/wall.ts`.
- `overflow-x: clip` is on both `html` and `body`; `hidden` would break the sticky bars.
- `<Credit>` has to be beside the photo strip, under the same parent, for the script to find it.
- The numbers in `arrowTone()` mirror the size and 25% tint of `.arrows` in `Arrows.astro` and their place in `PhotoStrip.astro`, so change them together.
- With reduced motion, `global.css` switches off every transition and animation at once. Only scripts that move something themselves have to ask `calm`.
- Photos behind the first one load only when they are about to be needed. Check the page weight after touching this: loading them all costs several megabytes.
