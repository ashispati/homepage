// The places on the map. "drawing" is the close-up picture a place belongs to (src/assets/terrain).
// "side" is where its name goes on the whole map, "closeSide" when the map has moved in.
// "wide" is a different name on the whole map; "full" is a longer one for the edge of the map.
// A new place away from these also needs a new drawing: see the README.
import { round } from '../lib/numbers';

export type Side = 'left' | 'right' | 'above' | 'below';
export interface Place {
  name: string;
  lat: number;
  lon: number;
  drawing: DrawingId;
  side: Side;
  closeSide: Side;
  wide?: string;
  full?: string;
  /** Too close to a neighbour to be drawn on the whole map: it appears when the map moves in. */
  closeOnly?: boolean;
}

// Positions are in "map pixels": the elevation data the drawings were made from, about 214 m each here.
// "box" is the area a drawing covers (left, top, right, bottom); "closest" is how far in the map may go.
export const drawings = {
  over: { box: [0, 120, 3328, 2600] },
  rainier: { box: [1053, 733, 1443, 1062], closest: 3.1 },
  adams: { box: [1139, 1048, 1530, 1377], closest: 3.1 },
  hood: { box: [1035, 1475, 1425, 1804], closest: 3.1 },
  gorge: { box: [907, 1369, 1297, 1698], closest: 3.1 },
  portland: { box: [708, 1407, 1099, 1736], closest: 3.1 },
  silver: { box: [717, 1740, 1108, 2069], closest: 3.1 },
  santiam: { box: [949, 1980, 1353, 2320], closest: 3.0 },
  sisters: { box: [1075, 2149, 1386, 2411], closest: 3.9 },
  smith: { box: [1267, 1997, 1657, 2326], closest: 3.1 },
  ingalls: { box: [1330, 371, 1720, 700], closest: 3.1 },
  snoq: { box: [1092, 384, 1483, 713], closest: 3.1 },
  eagle: { box: [2665, 1589, 3055, 1918], closest: 3.1 },
  red: { box: [3339, 5921, 3729, 6251], closest: 3.1 },
} as const satisfies Record<string, { box: readonly [number, number, number, number]; closest?: number }>;
export type DrawingId = keyof typeof drawings;

/** When names compete for room on the map, the earlier place wins, so the most important ones come first. */
export const places = {
  red: { name: 'Red Rocks', lat: 36.16, lon: -115.45, drawing: 'red', side: 'right', closeSide: 'right', full: 'Red Rocks, Nevada' },
  hood: { name: 'Mt. Hood', lat: 45.3736, lon: -121.696, drawing: 'hood', side: 'right', closeSide: 'right' },
  rainier: { name: 'Mt. Rainier', lat: 46.8523, lon: -121.7603, drawing: 'rainier', side: 'right', closeSide: 'right' },
  adams: { name: 'Mt. Adams', lat: 46.2024, lon: -121.4909, drawing: 'adams', side: 'right', closeSide: 'right' },
  middle: { name: 'Middle Sister', lat: 44.1484, lon: -121.784, drawing: 'sisters', side: 'right', closeSide: 'left', wide: 'Three Sisters' },
  smith: { name: 'Smith Rock', lat: 44.3682, lon: -121.1406, drawing: 'smith', side: 'right', closeSide: 'right' },
  eagle: { name: 'Eagle Cap', lat: 45.164, lon: -117.301, drawing: 'eagle', side: 'left', closeSide: 'right' },
  ingalls: { name: 'Ingalls Peak', lat: 47.474, lon: -120.968, drawing: 'ingalls', side: 'right', closeSide: 'right' },
  portland: { name: 'Portland', lat: 45.515, lon: -122.675, drawing: 'portland', side: 'left', closeSide: 'left' },
  silver: { name: 'Silver Falls', lat: 44.87, lon: -122.65, drawing: 'silver', side: 'left', closeSide: 'right' },
  beacon: { name: 'Beacon Rock', lat: 45.6287, lon: -122.0215, drawing: 'gorge', side: 'above', closeSide: 'above' },
  jack: { name: 'Three Fingered Jack', lat: 44.479, lon: -121.8434, drawing: 'santiam', side: 'right', closeSide: 'right' },
  snoq: { name: 'Snoqualmie Valley', lat: 47.45, lon: -121.62, drawing: 'snoq', side: 'left', closeSide: 'left' },
  unicorn: { name: 'Unicorn Peak', lat: 46.7434, lon: -121.6957, drawing: 'rainier', side: 'right', closeSide: 'right', wide: 'Tatoosh Range' },
  santiam: { name: 'Santiam Pinnacle', lat: 44.405, lon: -122.13, drawing: 'santiam', side: 'left', closeSide: 'above' },
  rooster: { name: 'Rooster Rock', lat: 45.546, lon: -122.236, drawing: 'gorge', side: 'below', closeSide: 'below' },
  washington: { name: 'Mt. Washington', lat: 44.3324, lon: -121.8378, drawing: 'santiam', side: 'right', closeSide: 'right' },
  wolf: { name: 'Wolf Rock', lat: 44.3028, lon: -122.1517, drawing: 'santiam', side: 'left', closeSide: 'below' },
  dome: { name: 'French’s Dome', lat: 45.394, lon: -121.86, drawing: 'hood', side: 'left', closeSide: 'left' },
  south: { name: 'South Sister', lat: 44.1035, lon: -121.7692, drawing: 'sisters', side: 'left', closeSide: 'right', closeOnly: true },
  north: { name: 'North Sister', lat: 44.1662, lon: -121.772, drawing: 'sisters', side: 'left', closeSide: 'right', closeOnly: true },
  castle: { name: 'Castle and Pinnacle', lat: 46.754, lon: -121.731, drawing: 'rainier', side: 'left', closeSide: 'left', closeOnly: true },
} as const satisfies Record<string, Place>;
export type PlaceId = keyof typeof places;
export const placeIds = Object.keys(places) as PlaceId[];

/** Latitude and longitude to map pixels. */
export function toMap(lat: number, lon: number): [number, number] {
  const tiles = 512;
  const x = ((lon + 180) / 360) * tiles - 78;
  const y = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * tiles - 177;
  return [round(x * 256, 1), round(y * 256, 1)];
}

export const position = Object.fromEntries(
  placeIds.map((id) => [id, toMap(places[id].lat, places[id].lon)]),
) as Record<PlaceId, [number, number]>;

/** Names written on the land and water, with places to try in order: latitude, longitude, tilt. */
export const mapWords = [
  { text: 'Pacific Ocean', water: true, at: [[45.35, -124.42, -90]] },
  { text: 'Columbia River', water: true, at: [[45.93, -120.35, -13], [45.8, -120.72, -6]] },
  { text: 'Washington', water: false, at: [[46.95, -119.0, 0], [46.5, -120.42, 0], [46.55, -120.6, 0], [47.1, -120.45, 0]] },
  { text: 'Oregon', water: false, at: [[44.62, -119.55, 0], [44.9, -120.45, 0], [45.05, -120.6, 0]] },
];
