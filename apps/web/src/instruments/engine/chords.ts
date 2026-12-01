/**
 * The chord under an answer — at most one, and only sometimes. Ben's choice in
 * experiment „Duett 01“ (2026-12-01), section „Akkorde“: a Quinte or a
 * Dreiklang, on the answer's last note or on its longest; and to a phrase of
 * one or two notes, sometimes a single home note with its chord (duet.ts).
 * Rebuilt from `apps/web/experiments/duett/src/chords.ts` with only what his
 * combination uses; duet.test.ts holds the two together note for note.
 *
 * ── THE SCALE ─────────────────────────────────────────────────────────────
 * All three instruments play the pentatonic d e g a h, five degrees to the
 * octave. Its only triads are G-Dur (g h d) and e-Moll (e g h), and a stands in
 * neither, so the Dreiklang gives a its D with a fourth (d g a). Every chord
 * is built from the scale's own notes, so nothing can clash. The pitch of a
 * degree is read from where d sits: `config.home[0]` is d on all three.
 *
 * ── THE VOICING ───────────────────────────────────────────────────────────
 * The melody note stays the melody: the chord's other notes go below it, the
 * nearest of each wanted pitch, and only above where the instrument has no
 * room below. They sound together with it, a little softer.
 */
import type { AnswerConfig } from '../types';
import type { AnswerNote, Random } from './answer';

export const CHORD = {
  /** How often an answer gets its chord. Ben's: 40 %, at most one per answer. */
  chance: 0.4,
  /** The chord's other notes, relative to the melody note. */
  volume: 0.75,
  /** „Ein Akkord als Antwort“: to a phrase of at most this many notes. */
  aloneUpTo: 2,
  /** A long note — a place for the chord — has a gap after it of at least this × the answer's median gap, and this long. */
  longNote: { factor: 1.4, minMs: 350 },
} as const;

/** The two kinds, in the experiment's order — the order a draw picks from. */
const KINDS = ['quinte', 'dreiklang'] as const;
type Kind = (typeof KINDS)[number];

/** Semitones above d of the scale's five pitch classes: d e g a h. */
const PC_SEMI = [0, 2, 5, 7, 9] as const;
const D = 0;
const E = 1;
const G = 2;
const A = 3;
const H = 4;

const mod = (v: number, m: number) => ((v % m) + m) % m;
/** The upper middle, not the average of two — as everywhere in the answer. */
const median = (a: readonly number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};

/** The instrument's degrees as pitches: pitch class 0–4 (d e g a h) and semitones from the d at `config.home[0]`. */
function pitchesOf(config: AnswerConfig, degrees: number) {
  const d0 = config.home[0] ?? 0;
  const n = Math.max(1, Math.floor(degrees));
  const pc = (k: number) => mod(k - d0, 5);
  const semi = (k: number) => 12 * Math.floor((k - d0) / 5) + PC_SEMI[pc(k)];
  const bySemi = new Map<number, number>();
  for (let k = 0; k < n; k += 1) bySemi.set(semi(k), k);
  return { n, pc, semi, bySemi };
}

type Pitches = ReturnType<typeof pitchesOf>;

/** The nearest degree below `k` with pitch class `want`, else the nearest above, else null. */
function nearestOf(p: Pitches, k: number, want: number, taken: ReadonlySet<number>): number | null {
  for (let d = k - 1; d >= 0; d -= 1) if (p.pc(d) === want && !taken.has(d)) return d;
  for (let d = k + 1; d < p.n; d += 1) if (p.pc(d) === want && !taken.has(d)) return d;
  return null;
}

/** The pitch classes that join the melody note's: G-Dur, e-Moll, or on a the D with a fourth. */
function triadFor(pc: number, random: Random): number[] {
  const either = (a: number[], b: number[]) => (random() < 0.5 ? a : b);
  switch (pc) {
    case D: return [G, H]; // G-Dur
    case E: return [G, H]; // e-Moll
    case G: return either([H, D], [E, H]); // G-Dur or e-Moll
    case A: return [D, G]; // D with a fourth: d g a
    default: return either([G, D], [E, G]); // h: G-Dur or e-Moll
  }
}

/** The chord's other notes for melody degree `k`, as degrees, low to high. */
function voicing(kind: Kind, k: number, p: Pitches, random: Random): number[] {
  if (kind === 'quinte') {
    /* The fifth below; on g, which has no c below it, the fourth. */
    for (const off of [-7, -5, 7, 5]) {
      const d = p.bySemi.get(p.semi(k) + off);
      if (d !== undefined) return [d];
    }
    return [];
  }
  const taken = new Set([k]);
  const out: number[] = [];
  for (const want of triadFor(p.pc(k), random)) {
    const d = nearestOf(p, k, want, taken);
    if (d !== null) {
      out.push(d);
      taken.add(d);
    }
  }
  return out.sort((a, b) => a - b);
}

/** One of the two at random — or, where it has no room on this note, the other. Null when neither has. */
function chordOn(k: number, p: Pitches, random: Random): number[] | null {
  const first = Math.floor(random() * KINDS.length);
  for (let i = 0; i < KINDS.length; i += 1) {
    const others = voicing(KINDS[(first + i) % KINDS.length], k, p, random);
    if (others.length) return others;
  }
  return null;
}

/**
 * Can a chord stand on degree `k`? „Ein Akkord als Antwort“ asks it to choose
 * a home note with room for one. Both triad choices are tried, so it decides
 * without drawing at random.
 */
export function chordFits(k: number, config: AnswerConfig, degrees: number): boolean {
  const p = pitchesOf(config, degrees);
  return KINDS.some((kind) => [() => 0, () => 0.99].some((pick) => voicing(kind, k, p, pick).length > 0));
}

/** The places a chord may go: the last note, and every note with a long gap after it; `always` adds its own. */
function placesIn(melody: readonly AnswerNote[], always: readonly number[]): number[] {
  const at = new Set(always);
  at.add(melody.length - 1);
  if (melody.length > 1) {
    const gaps = melody.slice(1).map((nt, k) => nt.t - melody[k].t);
    const m = median(gaps);
    gaps.forEach((gap, k) => {
      if (gap >= Math.max(CHORD.longNote.minMs, m * CHORD.longNote.factor)) at.add(k);
    });
  }
  return [...at].sort((a, b) => a - b);
}

/**
 * At most one chord under the melody, in `CHORD.chance` of answers — on the
 * strongest place it fits: the last note, else the one with the longest gap
 * after it. A place in `always` takes its chord whatever the chance. Returns
 * the chord's other notes (empty when none came).
 */
export function chordUnder(
  melody: readonly AnswerNote[],
  config: AnswerConfig,
  degrees: number,
  random: Random,
  always: readonly number[] = [],
): AnswerNote[] {
  if (!melody.length) return [];
  const p = pitchesOf(config, degrees);
  const forced = new Set(always);
  const gapAfter = (k: number) => (k < melody.length - 1 ? melody[k + 1].t - melody[k].t : Infinity);
  const places = placesIn(melody, always).sort((a, b) => gapAfter(b) - gapAfter(a) || b - a);
  if (!places.some((k) => forced.has(k)) && random() >= CHORD.chance) return [];
  for (const k of places) {
    const nt = melody[k];
    const others = chordOn(nt.degree, p, random);
    if (others !== null) return others.map((degree) => ({ degree, t: nt.t, velocity: nt.velocity * CHORD.volume, roll: false }));
  }
  return [];
}
