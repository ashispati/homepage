// The strokes of the figure on the Research page: one tune as sound, as notes and as scores.
// The notes are example 2 from the demo of "Learning to Traverse Latent Spaces for Musical Score Inpainting": [start in beats, length, pitch],
// as written, and the four bars that InpaintNet made in place of the written ones.
import tune from '../data/tune.json';
import { chance, clamp, round } from './numbers';

type Note = [start: number, length: number, pitch: number];
/** The bars InpaintNet filled in, in beats. */
export const GAP: [number, number] = [24, 40];
const written = tune.notes as Note[];
const filled = [...written.filter(([s]) => s < GAP[0]), ...(tune.made as Note[]), ...written.filter(([s]) => s >= GAP[1])];
/** The pitches the tune uses, from low to high. */
const scale = [...new Set(written.map(([, , p]) => p))].sort((a, b) => a - b);

/** Strokes in a beat. */
const FINE = 4;
/** From 0 to 1 between two points, slow at both ends. */
const ease = ([from, to]: [number, number], x: number) => {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};
/** The note a stroke is part of: how high it is, from 0 to 1, and whether the stroke is its first or last one. */
const note = (notes: Note[], beat: number, fine = FINE) => {
  const [start, length, pitch] = notes.find(([s, l]) => s <= beat && beat < s + l)!;
  return { start, height: round(scale.indexOf(pitch) / (scale.length - 1)), first: beat === start, last: beat + 1 / fine === start + length };
};

export interface Sheet {
  from: number;
  to: number;
  /** Where sound turns into something else, and where notes turn into sound, in hundredths of the width. */
  heard: [number, number];
  sung: [number, number];
  /** The passage somebody plays: the stroke it begins with, its first beat, its length, and how wide a beat of it is, next to the height of the figure. It is shown twice as large. */
  take: { stroke: number; beat: number; length: number; wide: number };
}
const LARGER = 2;
/** It doesn't reach the highest notes, so that it can be stretched upwards too. */
const TALLER = 1.5;

/** The strokes between two beats. */
export function strokes({ from, to, heard, sung, take }: Sheet) {
  const n = (to - from) * FINE;
  return Array.from({ length: n }, (_, i) => {
    const beat = from + i / FINE;
    const x = (i / n) * 100;
    const [was, now] = [note(written, beat), note(filled, beat)];
    const after = i - take.stroke - take.length * FINE * LARGER;
    const read = note(written, Math.max(0, take.beat + (i - take.stroke) / (FINE * LARGER)), FINE * LARGER);
    // loud when a note begins, above all at the start of a bar, then fading; and a little uneven, as sound is
    const accent = was.start % 4 === 0 ? 1 : was.start % 1 === 0 ? 0.84 : 0.64;
    const loud = accent * Math.exp(was.start - beat) * (0.6 + 0.5 * chance(`${beat} loud`)) * (0.88 + 0.12 * Math.sin(beat / 2.5));
    return {
      beat,
      x: round(x),
      loud: round(clamp(loud, 0.1)),
      was,
      now,
      read: after < 0 ? { ...read, height: round(read.height * TALLER) } : undefined,
      heard: round(ease(heard, x)),
      sung: round(1 - ease(sung, x)),
    };
  });
}

/** Where the passage begins and how wide it is, in hundredths of the width. */
export const span = ({ from, to, take }: Sheet) => {
  const n = (to - from) * FINE;
  return { left: round((take.stroke / n) * 100), width: round(((take.length * FINE * LARGER) / n) * 100) };
};

/** The notes that are off in the performance, by their beat, and by how many steps of the scale. */
const OFF: Record<number, number> = { 18: 0.95, 21.5: -0.9, 25: 0.85 };
/** How long the break between two notes is, next to the height of the figure. */
const BREAK = 0.052;
/** The pitch of a performance, made up: a line for each note, which still bends towards the notes around it, shakes a little if it is long, and is sometimes off. */
export function contour({ take }: Sheet) {
  const notes = written.filter(([s]) => s >= take.beat && s < take.beat + take.length);
  // nobody is exactly on time
  const starts = [...notes.map(([s], i) => (i ? s + 0.08 * (chance(`${s} late`) - 0.4) : s)), take.beat + take.length];
  const which = (beat: number) => Math.max(0, starts.findLastIndex((s, i) => i < notes.length && beat >= s));
  const aim = (beat: number) => {
    const [s, , p] = notes[which(beat)];
    return scale.indexOf(p) + (OFF[s] ?? 0.3 * (chance(`${s} off`) - 0.5));
  };
  const at = (beat: number) => {
    // the slide: a mean of the moments around, the nearest ones above all
    let [sum, all] = [0, 0];
    for (let k = -12; k <= 12; k++) {
      const much = 1 + Math.cos((k / 13) * Math.PI);
      sum += much * aim(beat + k * 0.018);
      all += much;
    }
    const [s, l] = notes[which(beat)];
    const shake = l >= 1 ? 0.08 * Math.sin((beat - s) * 17) * ease([0.2, 0.5], beat - s) * (1 - ease([0.85, 1], beat - s)) : 0;
    return ((sum / all + shake) / (scale.length - 1)) * TALLER;
  };
  // the break between two notes is in the middle of the slide and always as long, however far the slide goes
  const breaks = starts.map((s, i) => {
    let half = 0;
    if (i && i < notes.length) while (Math.hypot(2 * half * take.wide, at(s + half) - at(s - half)) < BREAK) half += 0.002;
    return half;
  });
  return notes.map(([s], i) => {
    const from = starts[i] + breaks[i];
    const to = starts[i + 1] - breaks[i + 1];
    const beats = Array.from({ length: 25 }, (_, k) => from + (k / 24) * (to - from));
    return { off: s in OFF, points: beats.map((b) => ({ x: round(((b - take.beat) / take.length) * 1000), height: at(b) })) };
  });
}

/** The chords under the written notes, from the beat they begin at. Worked out from the notes: the demo has none. */
export const chords: [beat: number, name: string][] = [
  [24, 'D'],
  [28, 'A'],
  [30, 'D'],
  [44, 'Em'],
  [48, 'D'],
  [60, 'Em'],
  [64, ''],
];
