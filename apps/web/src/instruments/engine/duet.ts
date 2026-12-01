/**
 * How Musie answers, since 2026-12-01: the duet as Ben tuned it in experiment
 * „Duett 01“ (`apps/web/experiments/duett`), for all three instruments. His
 * combination, as the experiment's address:
 *
 *   #on=faster,followTempo,longer,growing,noTiny,fewer,wider,chordOne&timesYours=2.5&maxNotes=9&growRounds=4&chordChance=0.4&fig=frage,pendel&wann=schluss,lang,allein&akk=quinte,dreiklang
 *
 * Rebuilt here with only what that combination switches on, every slider
 * fixed at his value — not the experiment's panel. duet.test.ts runs the
 * experiment's own `compose2` and `pause2` with that address beside these,
 * over 400 seeded phrases per instrument and the same random stream: the same
 * notes, the same waits. So what sounds different from the experiment is a
 * bug here, and the random numbers are drawn in the experiment's order for
 * that reason alone.
 *
 * ── AGAINST `compose` (Lucia's marimba v6, answer.ts), WHICH IT REPLACES ──
 * - Comes in sooner: never before 1 s (was 1.8 s), with 70 % of the patience.
 * - Follows their tempo: gaps 70 ms … 2.2 s (was 220 ms … 1.4 s).
 * - Answers longer: up to 2.5 × their phrase, in notes and in time, at most 9
 *   notes — starting at half that and growing to all of it over 4 answers.
 * - No 2–3 note answer to a longer phrase — except that one answer in four is
 *   short on purpose, 2–3 notes, because a short answer now and then was what
 *   people liked about the old one.
 * - Wanders up to 3 degrees beyond their register (was 1).
 * - Two figures decide a whole answer where they fit: „Frage und Antwort“
 *   (their opening, then another way home) and „Pendel“ (two notes rocking,
 *   then home). Where neither fits, the answer is `compose`'s, with the
 *   changes above.
 * - At most one chord per answer, in 40 % of answers (chords.ts).
 * Unchanged: it ends on a home degree, takes their character rather than
 * their notes, and a touch interrupts it.
 */
import type { AnswerConfig, Stroke } from '../types';
import type { AnswerNote, Random } from './answer';
import { CHORD, chordFits, chordUnder } from './chords';

export const DUET = {
  /** Comes in no sooner than this, ms (today 1.8 s)… */
  minMs: 1000,
  /** …and waits this share of the pause rule's factors (2.5 × the median, 1.4 × the longest). */
  patience: 0.7,
  /** No wait is ever shorter than this, ms. */
  absoluteMinMs: 350,
  /** Up to this many times their phrase, in notes and in time… */
  timesYours: 2.5,
  /** …and never more notes than this. */
  maxNotes: 9,
  /** Starts at half the allowed length and grows to all of it after this many answers. */
  growRounds: 4,
  /** To a phrase that allows it, never fewer notes than this… */
  noTinyMin: 4,
  /** …except that this share of answers is short on purpose… */
  fewChance: 0.25,
  /** …of at least this many notes… */
  fewMin: 2,
  /** …and at most this many. */
  fewNotes: 3,
  /** How often a figure answers where one fits, rather than the plain answer. */
  figureShare: 1,
  /** How far beyond their register an answer may go, in degrees (today 1). */
  reach: 3,
  /** Gap limits wide enough to follow their tempo, ms (today 220–1400, base 260–1000). */
  gaps: { minMs: 70, maxMs: 2200, baseMinMs: 90, baseMaxMs: 1600 },
} as const;

/** What the conversation keeps across answers. */
export interface DuetContext {
  /** The previous answer's length in notes, avoided where possible. */
  previousLength: number;
  /** Answers given so far in this conversation — the answer grows with them. */
  round: number;
}

export interface DuetAnswer {
  /** Melody and chord, in time order. */
  notes: AnswerNote[];
  /** The melody's own notes, without the chord's. */
  length: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const mean = (a: readonly number[]) => a.reduce((s, v) => s + v, 0) / a.length;
/** The upper middle, not the average of two. */
const median = (a: readonly number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};
const gapsOf = (phrase: readonly Pick<Stroke, 'at'>[]): number[] => phrase.slice(1).map((p, k) => p.at - phrase[k].at);

/* `compose`'s, unchanged. */
const FALLBACK_STEPS = [1, 1, 2];
const MIN_PHRASE_ANSWER = 2;
const STEP_DIRECTIONS = [-1, 1];

/* ═══ the wait ═════════════════════════════════════════════════════════════ */

/** How long a pause must be before Musie answers: `pauseMs`'s rule, sooner. */
export function pauseFor(phrase: readonly Stroke[], config: AnswerConfig): number {
  const p = config.pause;
  const g = gapsOf(phrase).slice(-p.lastGaps);
  const m = g.length ? median(g) : p.fallbackMedianMs;
  const longest = g.length ? Math.max(...g) : 0;
  const last = phrase[phrase.length - 1];
  const afterRoll = config.roll !== null && last?.roll === true ? p.afterRollMs : 0;
  const medianFactor = p.medianFactor * DUET.patience;
  /* Never sooner than the longest pause they already made in this phrase. */
  const longestFactor = Math.max(1, p.longestFactor * DUET.patience);
  const ms = clamp(Math.max(m * medianFactor, longest * longestFactor, DUET.minMs), DUET.minMs, p.maxMs) + afterRoll;
  return clamp(ms, DUET.absoluteMinMs, p.maxMs + afterRoll);
}

/* ═══ what every path shares ═══════════════════════════════════════════════ */

interface PlanNote {
  degree: number;
  /** ms since the previous note; 0 for the first. */
  gap: number;
  /** Multiplies the velocity; 1 is the plain arch. */
  accent?: number;
}

interface Work {
  phrase: readonly Stroke[];
  config: AnswerConfig;
  ctx: DuetContext;
  random: Random;
  rnd: (a: number, b: number) => number;
  pick: <T>(a: readonly T[]) => T;
  n: number;
  degs: number[];
  g: number[];
  fold: (d: number) => number;
  steps: number[];
  pool: number[];
  lo: number;
  hi: number;
  centre: number;
  span: number;
  homes: number[];
  /** Note cap. */
  cap: number;
  /** This answer is a short one on purpose: `cap` is already cut to it. */
  few: boolean;
  /** Their playing time × the length factor, or Infinity for a single note. */
  timeCap: number;
  /** Their median gap, clamped. */
  base: number;
  /** The gap before note k+1 — their gaps, in another order. Draws its offset on first use. */
  rhythm: (k: number) => number;
  /** Draw the rhythm's offset now, where `compose` draws it (even for one note). */
  ensureOffset: () => void;
  nearestHome: (d: number) => number;
  endsInRoll: boolean;
}

function work(phrase: readonly Stroke[], config: AnswerConfig, degrees: number, random: Random, ctx: DuetContext): Work {
  const rnd = (a: number, b: number) => a + random() * (b - a);
  const pick = <T>(a: readonly T[]): T => a[Math.floor(random() * a.length)];
  const n = Math.max(1, Math.floor(degrees));
  const degs = phrase.map((p) => clamp(p.degree, 0, n - 1));
  const g = gapsOf(phrase);
  /* Reflect at both ends; with one degree there is nowhere to go. */
  const fold = (d: number) => {
    if (n < 2) return 0;
    while (d < 0 || d > n - 1) d = d < 0 ? -d : 2 * (n - 1) - d;
    return d;
  };
  const steps = degs.slice(1).map((d, k) => d - degs[k]);
  const sizes = steps.map(Math.abs).filter((v) => v > 0);
  const inRange = config.home.filter((h) => h >= 0 && h < n);
  const homes = inRange.length ? inRange : [0];

  /* LENGTH: up to timesYours × theirs, half of that at first. */
  const growth = 0.5 + 0.5 * Math.min(1, ctx.round / DUET.growRounds);
  const factor = DUET.timesYours * growth;
  const cap = clamp(Math.round(phrase.length * factor), 1, DUET.maxNotes);
  const yours = phrase[phrase.length - 1].at - phrase[0].at;
  /* A single note (yours = 0) must not squeeze a longer answer into a chord. */
  const timeCap = yours > 0 ? yours * factor : Infinity;

  const G = config.gaps;
  const base = clamp(g.length ? median(g) : G.fallbackMs, DUET.gaps.baseMinMs, DUET.gaps.baseMaxMs);
  let offset: number | null = null;
  const ensureOffset = () => {
    if (offset === null) offset = Math.floor(random() * Math.max(1, g.length));
  };
  const rhythm = (k: number) => {
    ensureOffset();
    return clamp((g.length ? g[(k + (offset ?? 0)) % g.length] : base) * rnd(G.jitter[0], G.jitter[1]), DUET.gaps.minMs, DUET.gaps.maxMs);
  };
  const nearestHome = (d: number) => {
    const near = Math.min(...homes.map((h) => Math.abs(h - d)));
    return pick(homes.filter((h) => Math.abs(h - d) === near));
  };

  return {
    phrase, config, ctx, random, rnd, pick, n, degs, g, fold, steps,
    pool: sizes.length ? sizes : FALLBACK_STEPS,
    lo: Math.min(...degs),
    hi: Math.max(...degs),
    centre: mean(degs),
    span: Math.max(2, Math.max(...degs) - Math.min(...degs)),
    homes,
    cap,
    few: false,
    timeCap,
    base,
    rhythm,
    ensureOffset,
    nearestHome,
    endsInRoll: config.roll !== null && phrase[phrase.length - 1].roll === true,
  };
}

/** Velocity of note k of `count`: a little louder in the middle, softer at the end. */
function velocities(w: Work) {
  const V = w.config.velocity;
  const v0 = clamp(mean(w.phrase.map((p) => p.velocity)) * V.meanFactor, V.min, V.max);
  return (k: number, count: number, accent = 1) => {
    const arch = Math.sin((Math.PI * (k + 0.5)) / count);
    const last = k === count - 1;
    return clamp(v0 * accent * (V.archBase + V.archSpan * arch) + w.rnd(-V.jitter, V.jitter), V.clampMin, V.clampMax) * (last ? V.lastFactor : 1);
  };
}

/* ═══ the plain answer: `compose`, longer, wider, in their tempo ══════════ */

function plain(w: Work): AnswerNote[] {
  const { config, random, rnd, pick, degs, fold, steps, pool, lo, hi, centre, span, homes } = w;
  const maxLen = w.cap;
  const L = config.length;
  const lengthFor = () => {
    if (w.few) return maxLen <= DUET.fewMin ? maxLen : DUET.fewMin + Math.floor(random() * (maxLen - DUET.fewMin + 1));
    if (maxLen <= L.shortUpTo) return maxLen;
    const kind = pick(['medium', 'long'] as const);
    if (kind === 'medium') return clamp(Math.round(maxLen * rnd(L.medium[0], L.medium[1])), MIN_PHRASE_ANSWER, maxLen);
    return clamp(Math.round(maxLen * rnd(L.long[0], L.long[1])), MIN_PHRASE_ANSWER, maxLen);
  };
  let len = lengthFor();
  for (let k = 0; k < L.avoidRepeatTries && len === w.ctx.previousLength && maxLen > 1; k += 1) len = lengthFor();
  /* A medium answer to four or five notes would still be two or three. */
  if (!w.few) len = Math.max(len, Math.min(DUET.noTinyMin, maxLen));

  const isCopy = (a: number[]) => {
    const iv = a.slice(1).map((d, k) => d - a[k]);
    if (a.length === degs.length && iv.join() === steps.join()) return true; // the same, or only higher or lower
    for (let k = 0; k + 2 < a.length; k += 1) {
      const tri = a.slice(k, k + 3).join(); // three of their notes in a row
      for (let j = 0; j + 2 < degs.length; j += 1) if (degs.slice(j, j + 3).join() === tri) return true;
    }
    return false;
  };

  let notes: number[] | null = null;
  if (len === 1) {
    // A single note: calm, in their register, not their last note.
    const near = Math.min(...homes.map((h) => Math.abs(h - centre)));
    const opts = homes.filter((h) => Math.abs(h - centre) <= near + 2 && h !== degs[degs.length - 1]);
    notes = [pick(opts.length ? opts : homes)];
  }
  const M = config.motif;
  const spread = span / 2 + (DUET.reach - 1);
  for (let tries = 0; tries < M.tries && !notes; tries += 1) {
    let motif: number[] = [];
    if (steps.length) {
      const k = Math.min(steps.length, pick(M.sizes));
      const s0 = Math.floor(random() * (steps.length - k + 1));
      const tf = pick(M.transforms);
      motif = steps.slice(s0, s0 + k);
      if (tf !== 'retro') motif = motif.map((v) => -v); // inverted: up becomes down
      if (tf !== 'inv') motif = motif.reverse(); // backwards
    }
    let d = fold(Math.round(centre + rnd(-spread, spread))); // start in their register, not on their first note
    if (d === degs[0]) d = fold(d + pick(STEP_DIRECTIONS));
    const a = [d];
    for (const v of motif) {
      if (a.length >= len - 1) break;
      d = fold(d + v);
      a.push(d);
    }
    while (a.length < len - 1) {
      let dir = random() < 0.5 ? -1 : 1;
      if (d >= hi + DUET.reach) dir = -1;
      else if (d <= lo - DUET.reach) dir = 1;
      d = fold(d + dir * pick(pool));
      a.push(d);
    }
    const near = Math.min(...homes.map((h) => Math.abs(h - d))); // end on the nearest home
    a.push(pick(homes.filter((h) => Math.abs(h - d) === near)));
    if (!isCopy(a) || tries === M.tries - 1) notes = a;
  }
  const chosen = notes ?? [homes[0]];

  // Time: their gaps, in another order and slightly loosened; the last longer, like breathing out.
  const G = config.gaps;
  w.ensureOffset();
  const ds = chosen.map((_, k) => (k === 0 ? 0 : w.rhythm(k - 1) * (k === chosen.length - 1 ? G.lastFactor : 1)));
  const total = ds.reduce((sum, v) => sum + v, 0);
  const squeeze = total > w.timeCap && total > 0 ? w.timeCap / total : 1;
  const velocity = velocities(w);
  let t = 0;
  return chosen.map((degree, k) => {
    t += ds[k] * squeeze;
    const last = k === chosen.length - 1;
    return { degree, t, velocity: velocity(k, chosen.length), roll: last && w.endsInRoll };
  });
}

/* ═══ the two figures ══════════════════════════════════════════════════════ */

/** A plan's gaps, squeezed into the time cap; ends in a roll when theirs did. */
function render(w: Work, plan: PlanNote[]): AnswerNote[] {
  const total = plan.reduce((sum, p) => sum + p.gap, 0);
  const squeeze = total > w.timeCap && total > 0 ? w.timeCap / total : 1;
  const velocity = velocities(w);
  let t = 0;
  return plan.map((p, k) => {
    t += p.gap * squeeze;
    const last = k === plan.length - 1;
    return { degree: clamp(Math.round(p.degree), 0, w.n - 1), t, velocity: velocity(k, plan.length, p.accent ?? 1), roll: last && w.endsInRoll };
  });
}

/** At most `cap` notes, ending at home: a home appended when there is room, otherwise the last note becomes one. The last gap breathes out. */
function finish(w: Work, plan: PlanNote[]): PlanNote[] {
  const out = plan.slice(0, w.cap).map((p) => ({ ...p }));
  const last = out[out.length - 1];
  const lastFactor = w.config.gaps.lastFactor;
  if (!w.homes.includes(last.degree)) {
    if (out.length < w.cap) {
      out.push({ degree: w.nearestHome(last.degree), gap: w.rhythm(out.length - 1) * lastFactor, accent: (last.accent ?? 1) * 0.95 });
      return out;
    }
    last.degree = w.nearestHome(last.degree);
  }
  if (out.length > 1) last.gap *= lastFactor;
  return out;
}

/** Their gaps g[from … from+count-1], loosened, inside the gap limits. */
function theirGaps(w: Work, from: number, count: number): number[] {
  const G = w.config.gaps;
  return Array.from({ length: count }, (_, k) => clamp((w.g[from + k] ?? w.base) * w.rnd(G.jitter[0], G.jitter[1]), DUET.gaps.minMs, DUET.gaps.maxMs));
}

type Figure = (w: Work) => PlanNote[] | null;

/** „Frage und Antwort“: their opening, exactly; then another way, against their direction, home. */
const frage: Figure = (w) => {
  if (w.degs.length < 3 || w.cap < 4) return null;
  const q = Math.min(3, w.degs.length - 1, w.cap - 2);
  const target = clamp(Math.round(Math.max(w.degs.length, w.cap * w.rnd(0.7, 1))), q + 2, w.cap);
  const theirs = w.degs.slice(q - 1).join();
  const net = w.degs[w.degs.length - 1] - w.degs[q - 1];
  const prefer = net === 0 ? w.pick([-1, 1]) : -Math.sign(net);
  let a: number[] = [];
  for (let tries = 0; tries < 8; tries += 1) {
    a = w.degs.slice(0, q);
    let d = a[q - 1];
    while (a.length < target - 1) {
      let dir = w.random() < 0.7 ? prefer : -prefer;
      if (d >= w.hi + DUET.reach) dir = -1;
      else if (d <= w.lo - DUET.reach) dir = 1;
      d = w.fold(d + dir * w.pick(w.pool));
      a.push(d);
    }
    a.push(w.nearestHome(d));
    if (a.slice(q - 1).join() !== theirs) break;
  }
  const quoted = theirGaps(w, 0, q - 1);
  return a.map((degree, k) => ({
    degree,
    gap: k === 0 ? 0 : k < q ? quoted[k - 1] : w.rhythm(k - 1),
    accent: k < q ? 1 : 1.05 - (0.15 * (k - q)) / Math.max(1, a.length - q),
  }));
};

/** „Pendel“: two notes rocking — their favourite and a neighbour by their favourite step — then home. */
const pendel: Figure = (w) => {
  if (w.cap < 4) return null;
  const count = new Map<number, number>();
  w.degs.forEach((d) => count.set(d, (count.get(d) ?? 0) + 1));
  let a = w.degs[w.degs.length - 1];
  for (const [d, c] of count) if (c > (count.get(a) ?? 0)) a = d;
  const sizes = new Map<number, number>();
  w.pool.forEach((v) => sizes.set(v, (sizes.get(v) ?? 0) + 1));
  let step = w.pool[0];
  for (const [v, c] of sizes) if (c > (sizes.get(step) ?? 0) || (c === sizes.get(step) && v < step)) step = v;
  const options = [a + step, a - step, a + 1, a - 1].filter((d) => d >= 0 && d <= w.n - 1 && d !== a);
  if (!options.length) return null;
  const homeFirst = options.filter((d) => w.homes.includes(d));
  const b = homeFirst.length ? homeFirst[0] : options[0];
  const length = clamp(Math.round(w.cap * w.rnd(0.7, 1)), 4, w.cap);
  const steady = clamp(w.base * 1.1, DUET.gaps.minMs, DUET.gaps.maxMs);
  const plan: PlanNote[] = [];
  for (let k = 0; k < length - 1; k += 1) {
    const slowing = k >= length - 3 ? 1 + 0.15 * (k - (length - 4)) : 1; // a little ritardando
    plan.push({ degree: k % 2 === 0 ? a : b, gap: k === 0 ? 0 : steady * slowing * w.rnd(0.97, 1.03), accent: 0.95 - (0.2 * k) / length });
  }
  return plan;
};

/** In the experiment's order: a draw shuffles them. */
const FIGURES: readonly Figure[] = [frage, pendel];

/* ═══ the answer ═══════════════════════════════════════════════════════════ */

/**
 * The answer to a phrase: one home note and its chord, to a phrase of one or
 * two notes, sometimes; else a figure where one fits; else the plain answer
 * — and then, sometimes, one chord under it.
 */
export function composeAnswer(phrase: readonly Stroke[], config: AnswerConfig, degrees: number, random: Random, ctx: DuetContext): DuetAnswer {
  if (phrase.length === 0) return { notes: [], length: 0 };
  const w = work(phrase, config, degrees, random, ctx);

  let melody: AnswerNote[] | null = null;
  /** Melody notes that carry the chord whatever the chance. */
  const always: number[] = [];
  /* „Ein Akkord als Antwort“: the home nearest their last note, among those a chord fits on. */
  if (phrase.length <= CHORD.aloneUpTo && random() < CHORD.chance) {
    const last = w.degs[w.degs.length - 1];
    const roomy = w.homes.filter((h) => chordFits(h, config, degrees));
    const near = Math.min(...(roomy.length ? roomy : w.homes).map((h) => Math.abs(h - last)));
    const degree = roomy.length ? w.pick(roomy.filter((h) => Math.abs(h - last) === near)) : w.nearestHome(last);
    melody = [{ degree, t: 0, velocity: velocities(w)(0, 1), roll: w.endsInRoll }];
    always.push(0);
  }
  /* Short on purpose, now and then. Most figures need four notes, so a short answer is usually the plain one. */
  if (melody === null && random() < DUET.fewChance) {
    w.few = true;
    w.cap = Math.min(w.cap, DUET.fewNotes);
  }
  if (melody === null && random() < DUET.figureShare) {
    /* In random order, the first that fits this phrase. */
    const order = [...FIGURES];
    for (let k = order.length - 1; k > 0; k -= 1) {
      const j = Math.floor(random() * (k + 1));
      [order[k], order[j]] = [order[j], order[k]];
    }
    for (const figure of order) {
      const plan = figure(w);
      if (plan === null) continue;
      melody = render(w, finish(w, plan));
      break;
    }
  }
  melody ??= plain(w);

  const chord = chordUnder(melody, config, degrees, random, always);
  const notes = chord.length ? [...melody, ...chord].sort((a, b) => a.t - b.t) : melody;
  return { notes, length: melody.length };
}
