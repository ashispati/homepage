import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { mapIds } from './data/journey';
import { placeIds } from './data/places';
import { placeWords } from './lib/clouds';

const day = z.string().regex(/^\d{4}-\d\d-\d\d$/, 'Write dates as year-month-day, in quotes');
const page = (name: string) => glob({ pattern: `${name}.yaml`, base: './src/content' });
const picture = z.object({ photo: z.string(), alt: z.string() });

/** How a pitch went, from best to worst. A redpoint is finished with a fall or a take, and fell is not finished. */
const how = z.enum(['onsight', 'flash', 'redpoint', 'fell']);
const climbedRoute = z
  .object({
    grade: z.string().regex(/^5\.\d+[a-d+-]?$/, 'Write a grade as "5.7"'),
    pitches: z.number().int().positive().default(1),
    led: z.union([z.literal(true), z.array(z.number().int().positive()).min(1)]).optional(),
    how: z.union([how, z.array(how)]),
  })
  .refine(({ led, pitches }) => !Array.isArray(led) || led.every((n) => n <= pitches), '"led" has a pitch the route does not have')
  .refine(({ how, pitches }) => !Array.isArray(how) || how.length === pitches, 'List as many words after "how" as there are pitches, or only one');

const outings = defineCollection({
  loader: file('src/content/outings.yaml'),
  schema: z
    .object({
      dates: z.array(day).min(1).max(2),
      title: z.string().optional(),
      photos: z.array(picture.extend({ credit: z.string().optional() })).default([]),
    })
    .and(
      z.discriminatedUnion('kind', [
        z.object({
          kind: z.enum(['alpine-snow', 'alpine-rock']),
          place: z.enum(placeIds),
          route: z.string().optional(),
          summit: z.boolean(),
          miles: z.number().optional(),
          feet: z.number().optional(),
          time: z.string().optional(),
        }),
        z
          .object({
            kind: z.literal('cragging-rock'),
            place: z.enum(placeIds),
            routes: z.number().int().positive(),
            hardest: z.string(),
            log: z.array(climbedRoute),
          }),
        z.object({ kind: z.literal('race'), place: z.enum(placeIds), half_marathon: z.string().optional(), volunteered: z.boolean().default(false) }),
        z.object({ kind: z.literal('milestone'), title: z.string(), line: z.string() }),
      ]),
    )
    .superRefine((outing, ctx) => {
      if (outing.kind !== 'cragging-rock') return;
      if (outing.log.length !== outing.routes) ctx.addIssue({ code: 'custom', message: `"routes" says ${outing.routes}, but the "log" has ${outing.log.length}` });
    }),
});

const publications = defineCollection({
  loader: file('src/content/publications.yaml'),
  schema: z.object({
    title: z.string(),
    authors: z.array(z.string()).min(1),
    venue: z.string(),
    year: z.number().int(),
    url: z.url(),
  }),
});

const home = defineCollection({
  loader: page('home'),
  schema: z.object({
    intro: z.string(),
    photo: picture,
    parts: z
      .array(z.object({ title: z.string(), href: z.string(), text: z.string(), caption: z.string(), focus: z.string() }).extend(picture.shape))
      .length(3),
  }),
});

const about = defineCollection({
  loader: page('about'),
  schema: z.object({
    intro: z.string(),
    portrait: picture,
    journey: z
      .array(
        z.object({
          map: z.enum(mapIds),
          parts: z.array(z.object({ years: z.string(), places: z.array(z.string()).min(1), text: z.string() })),
        }),
      )
      .length(2),
    now: z.array(z.object({ title: z.string(), text: z.string(), links: z.array(z.object({ label: z.string(), href: z.string() })).default([]) })).length(2).optional(),
  }),
});

const research = defineCollection({
  loader: page('research'),
  schema: z.object({ intro: z.string(), areas: z.array(z.object({ title: z.string(), text: z.string() })).length(3) }),
});

const run = z.tuple([z.number().positive(), z.number().positive()]);
const stats = defineCollection({
  loader: page('stats'),
  schema: z.object({
    since: z.string(),
    feet: z.number(),
    weeks: z.record(z.string(), z.array(z.number()).length(52)),
    runs: z.object({ trail: z.array(run), other: z.array(run), by_hand: z.array(run) }),
  }),
});

const photography = defineCollection({
  loader: page('photography'),
  schema: z
    .object({
      description: z.string(),
      places: z.array(z.string()),
      photos: z
        .array(
          picture.extend({
            original: z.string().optional(),
            tags: z.array(z.string().regex(/^[^A-Z]+$/, 'Write tags in lower case')),
            caption: z.string().optional(),
            location: z.string().optional(),
            date: z.string().optional(),
          }),
        )
        .min(1),
    })
    .superRefine(({ photos, places }, ctx) => {
      const problem = (message: string) => ctx.addIssue({ code: 'custom', message });
      const words = placeWords(photos, places);
      for (const place of places) if (!words.flat().includes(place)) problem(`No photo has a location with "${place}"`);
      for (const { photo, tags } of photos) {
        for (const tag of tags) if (words.flat().some((place) => place.toLowerCase() === tag)) problem(`"${photo}" has the tag "${tag}", which is a place: write it in the location instead`);
      }
    }),
});

export const collections = { outings, publications, home, about, research, stats, photography };
