/**
 * Musie's answer since 2026-12-01: the duet Ben tuned in experiment „Duett 01“.
 *
 * The first block is the proof of the port, the way answer.test.ts proves
 * `compose` against Lucia's marimba: the experiment's own `compose2` and
 * `pause2`, given his combination as the experiment's address, return what
 * `composeAnswer` and `pauseFor` return, note for note, from the same random
 * stream. So the app plays what he heard. The rest holds the promises.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compose2, pause2 } from '../../../experiments/duett/src/answer2';
import { decode } from '../../../experiments/duett/src/settings';
import type { AnswerConfig, Stroke } from '../types';
import { CHORD } from './chords';
import { composeAnswer, DUET, pauseFor } from './duet';
import { seeded } from './testing';

const ROOT = join(__dirname, '..', '..', '..', '..', '..');
const json = (path: string) => JSON.parse(readFileSync(join(ROOT, path), 'utf8')) as Record<string, unknown>;
function configOf(id: 'harp' | 'kalimba' | 'marimba'): AnswerConfig {
  const own = json(`supabase/content/instruments/${id}.json`).answer as Record<string, unknown>;
  return { ...json('supabase/content/instruments/answer.json'), ...own } as unknown as AnswerConfig;
}
const INSTRUMENTS = [
  { name: 'harp', config: configOf('harp'), degrees: 7 },
  { name: 'kalimba', config: configOf('kalimba'), degrees: 9 },
  { name: 'marimba', config: configOf('marimba'), degrees: 10 },
] as const;

/** Ben's combination, 2026-12-01 — what experiment PR #111 made the start. */
const BEN =
  '#on=faster,followTempo,longer,growing,noTiny,fewer,wider,chordOne&timesYours=2.5&maxNotes=9&growRounds=4&chordChance=0.4' +
  '&fig=frage,pendel&wann=schluss,lang,allein&akk=quinte,dreiklang';

/** A phrase as a person might play it: 1–12 notes, gaps 80 ms … 2.5 s. */
function phraseOf(random: () => number, degrees: number, rolls: boolean, min = 1): Stroke[] {
  const count = min + Math.floor(random() * (13 - min));
  let at = 5000;
  const out: Stroke[] = [];
  for (let k = 0; k < count; k += 1) {
    at += k === 0 ? 0 : 80 + random() * 2420;
    out.push({ degree: Math.floor(random() * degrees), velocity: 0.1 + random() * 0.9, at });
  }
  if (rolls && random() < 0.3) out[out.length - 1].roll = true;
  return out;
}

describe('the app = the experiment with Ben’s combination, note for note', () => {
  const settings = decode(BEN);

  it('the address reads back as his combination', () => {
    expect(settings).toMatchObject({ faster: true, followTempo: true, longer: true, growing: true, noTiny: true, fewer: true, wider: true, chordOne: true });
    expect(settings).toMatchObject({ timesYours: DUET.timesYours, maxNotes: DUET.maxNotes, growRounds: DUET.growRounds, chordChance: CHORD.chance });
    expect(settings).toMatchObject({ fewChance: DUET.fewChance, fewNotes: DUET.fewNotes, widerBy: DUET.reach, figureShare: DUET.figureShare });
  });

  it.each(INSTRUMENTS)('$name: 400 phrases over a growing conversation, the same answers from the same random stream', ({ config, degrees }) => {
    const phrases = seeded(5);
    const ours = seeded(99);
    const theirs = seeded(99);
    let previous = 0;
    const seen = { chords: 0, short: 0, figures: new Set<string>() };
    for (let k = 0; k < 400; k += 1) {
      const phrase = phraseOf(phrases, degrees, config.roll !== null);
      const round = k % 12;
      const expected = compose2(phrase, config, degrees, theirs, settings, { previousLength: previous, round, memory: [] });
      const got = composeAnswer(phrase, config, degrees, ours, { previousLength: previous, round });
      expect(got.notes).toEqual(expected.notes);
      expect(got.length).toBe(expected.length);
      previous = got.length;
      if (expected.chords.length) seen.chords += 1;
      if (expected.few) seen.short += 1;
      seen.figures.add(expected.figure);
    }
    /* Every path was compared: both figures, the plain answer, the one-note chord, short answers, chords. */
    expect([...seen.figures].sort()).toEqual(['akkord', 'frage', 'heute', 'pendel']);
    expect(seen.short).toBeGreaterThan(20);
    expect(seen.chords).toBeGreaterThan(100);
  });

  it.each(INSTRUMENTS)('$name: the same wait', ({ config, degrees }) => {
    const random = seeded(17);
    for (let k = 0; k < 400; k += 1) {
      const phrase = phraseOf(random, degrees, config.roll !== null);
      expect(pauseFor(phrase, config)).toBe(pause2(phrase, config, settings, 1).ms);
    }
  });
});

describe('what the answer promises', () => {
  it.each(INSTRUMENTS)('$name: on the instrument, in order, ending at home, within the caps', ({ config, degrees }) => {
    const phrases = seeded(23);
    const random = seeded(24);
    let previous = 0;
    for (let k = 0; k < 400; k += 1) {
      const phrase = phraseOf(phrases, degrees, config.roll !== null);
      const round = k % 8;
      const { notes, length } = composeAnswer(phrase, config, degrees, random, { previousLength: previous, round });
      previous = length;
      expect(length).toBeGreaterThanOrEqual(1);
      expect(length).toBeLessThanOrEqual(DUET.maxNotes);
      const growth = 0.5 + 0.5 * Math.min(1, round / DUET.growRounds);
      expect(length).toBeLessThanOrEqual(Math.max(1, Math.round(phrase.length * DUET.timesYours * growth)));
      expect(notes.length - length).toBeLessThanOrEqual(2); // at most one chord, of one or two tones
      for (const nt of notes) {
        expect(nt.degree).toBeGreaterThanOrEqual(0);
        expect(nt.degree).toBeLessThan(degrees);
      }
      for (let j = 1; j < notes.length; j += 1) expect(notes[j].t).toBeGreaterThanOrEqual(notes[j - 1].t);
      const last = notes[notes.length - 1].t;
      const melodyEnd = notes.filter((nt) => nt.t === last);
      expect(melodyEnd.some((nt) => config.home.includes(nt.degree))).toBe(true);
      const yours = phrase[phrase.length - 1].at - phrase[0].at;
      if (yours > 0) expect(last).toBeLessThanOrEqual(yours * DUET.timesYours + 1e-6);
    }
  });

  it('a chord in about 40 % of answers, and a short one in about one in four', () => {
    const { config, degrees } = INSTRUMENTS[0];
    const phrases = seeded(51);
    const random = seeded(52);
    let chords = 0;
    let short = 0;
    for (let k = 0; k < 1000; k += 1) {
      const phrase = phraseOf(phrases, degrees, false, 3);
      const { notes, length } = composeAnswer(phrase, config, degrees, random, { previousLength: 0, round: 9 });
      if (notes.length > length) chords += 1;
      if (length <= DUET.fewNotes) short += 1;
    }
    expect(chords / 1000).toBeGreaterThan(0.35);
    expect(chords / 1000).toBeLessThan(0.55);
    expect(short / 1000).toBeGreaterThan(0.15);
    expect(short / 1000).toBeLessThan(0.35);
  });

  it.each(INSTRUMENTS)('$name: comes in no sooner than 1 s, and within the old upper limit', ({ config, degrees }) => {
    const random = seeded(31);
    for (let k = 0; k < 400; k += 1) {
      const phrase = phraseOf(random, degrees, config.roll !== null);
      const ms = pauseFor(phrase, config);
      const afterRoll = config.roll !== null && phrase[phrase.length - 1].roll === true ? config.pause.afterRollMs : 0;
      expect(ms).toBeGreaterThanOrEqual(DUET.minMs + afterRoll);
      expect(ms).toBeLessThanOrEqual(config.pause.maxMs + afterRoll);
    }
  });
});
