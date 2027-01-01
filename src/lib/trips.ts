import { getCollection, type CollectionEntry } from 'astro:content';
import { places, type PlaceId } from '../data/places';
import { number } from './numbers';
import { capital } from './text';

export interface Slide {
  photo: string;
  alt: string;
  credit?: string;
  /** On the map: which of the place's outings this photo is from. */
  stop?: number;
}
/** What the filters and the legend call each kind. */
export const kinds = {
  'alpine-snow': 'Alpine snow',
  'alpine-rock': 'Alpine rock',
  'cragging-rock': 'Cragging rock',
  race: 'Running',
} as const;
export type Kind = keyof typeof kinds;
interface Trip {
  id: string;
  /** Running milestones count as races, so the Running filter shows both. */
  kind: Kind;
  /** Milestones have none, which keeps them off the map. */
  place?: PlaceId;
  name: string;
  year: number;
  /** "November 21 and 22, 2026" */
  when: string;
  /** "Nov 21 and 22" */
  short: string;
  lines: string[];
  slides: Slide[];
}

const month = (d: Date, style: 'long' | 'short') => d.toLocaleDateString('en-US', { month: style, timeZone: 'UTC' });
const numbers = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
const word = (n: number) => numbers[n] ?? String(n);

function days(dates: string[], style: 'long' | 'short') {
  const [a, b] = dates.map((d) => new Date(d)).sort((x, y) => x.getTime() - y.getTime());
  const first = `${month(a, style)} ${a.getUTCDate()}`;
  if (!b) return first;
  const second = b.getUTCMonth() === a.getUTCMonth() ? String(b.getUTCDate()) : `${month(b, style)} ${b.getUTCDate()}`;
  return `${first} and ${second}`;
}

function describe(data: CollectionEntry<'outings'>['data']): string[] {
  if (data.kind === 'milestone') return [data.line];
  if (data.kind === 'race') {
    if (!data.half_marathon) return ['Volunteered'];
    return [`Half marathon in ${data.half_marathon}${data.volunteered ? '. Volunteered the day before' : ''}`];
  }
  if (data.kind === 'cragging-rock') {
    return [`${capital(word(data.routes))} route${data.routes > 1 ? `s, up to` : ','} ${data.hardest}`];
  }
  const what = [data.route, data.summit ? '' : 'Did not summit'].filter(Boolean).join('. ');
  const numbers = [
    data.miles && `${data.miles} miles`,
    data.feet && `${number(data.feet)} feet up`,
    data.time,
  ].filter(Boolean);
  return [what, numbers.join(', ')].filter(Boolean);
}

/** Every outing, newest first, with its texts written out. */
export async function getTrips(): Promise<Trip[]> {
  const entries = await getCollection('outings');
  return entries
    .sort((a, b) => (a.data.dates[0] < b.data.dates[0] ? 1 : -1))
    .map(({ id, data }) => {
      const year = Number(data.dates[0].slice(0, 4));
      const milestone = data.kind === 'milestone';
      return {
        id,
        kind: milestone ? 'race' : data.kind,
        place: milestone ? undefined : data.place,
        name: milestone ? data.title : (data.title ?? places[data.place].name),
        year,
        when: `${days(data.dates, 'long')}, ${year}`,
        short: days(data.dates, 'short'),
        lines: describe(data),
        slides: data.photos,
      };
    });
}
