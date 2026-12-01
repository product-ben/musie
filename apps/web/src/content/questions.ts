/**
 * The rotating listening questions.
 *
 * Five questions, each with three strings in two locales: what is asked while
 * the music plays, what is asked while reflecting, and the helper offered to
 * somebody who is stuck.
 *
 * `docs/LISTENING-QUESTION-ITERATION.md` is the PRD. §4 is this data and §5 is
 * why it is here rather than in Postgres.
 *
 * ── WHY A REPO FILE AND NOT A CONTENT TABLE (D1) ──────────────────────────
 * Because the obvious answer in this repo is the wrong one here, and will be
 * proposed again.
 *
 * Content lives in the content tables because of the ROWS THE TEXT HANGS OFF,
 * not because it is text. `cards.code` is printed on the paper beside the QR.
 * `cards.activation_track_id` / `relax_track_id` say which recordings a card
 * can play, and `sessions.track_id` which one a run did.
 * `sessions.card_id` has a foreign key into `cards` so a diary entry can never
 * claim a card that does not exist. The `_i18n` siblings are in Postgres
 * because their PARENTS have to be.
 *
 * This is the first content in the repo that is only text — five entries, an
 * order, three strings, two locales, no relations. Its single relational edge
 * is which question a session was given, and that is four columns on
 * `sessions` (`20261011120000_listening_question_rotation.sql`).
 *
 * What the move buys, concretely: THE TYPE CHECKER IS THE COMPLETENESS CHECK.
 * `Record<QuestionId, QuestionText>` makes a missing question a type error AND
 * a missing field a type error, so a question written in German and not
 * English fails `pnpm check` on the machine and in CI. The database's
 * equivalent, `missing_translations`, is a query somebody has to remember to
 * run, and `pnpm check` never touches the database (CLAUDE.md 8).
 *
 * ── AND NOT IN src/i18n/ EITHER ───────────────────────────────────────────
 * That catalogue is CHROME: ours, permanent, keyed by `MessageKey`. These are
 * CONTENT, keyed by question id and provisional in the way all content is
 * (CLAUDE.md 6). Mixing them would put `MessageKey` in the business of naming
 * content, and would mean an exercise's question could be reached with
 * `t()` from anywhere.
 *
 * The five chrome strings the feature needs — the two button labels, the
 * dead-end line, the reset label and the `?`'s name — ARE in `i18n/`, under
 * `session.listen.question*`. They are the app's own words about the
 * apparatus.
 *
 * ── MARKDOWN, AND WHERE IT STOPS (D5) ─────────────────────────────────────
 * All three strings are Markdown and go through `lib/markdown.ts`. Nothing in
 * the set uses any today — they are plain sentences — but the column they
 * replaced was Markdown and the next question written may want emphasis.
 *
 * ONE EXCEPTION, and it is not a preference: `helper` reaches the reflect
 * step's answer field as a `placeholder`, which is an ATTRIBUTE on a textarea.
 * There is nothing there to render, so it is flattened with `plainText` first
 * — otherwise `**` and `##` would reach the reader. See `SessionReflect`.
 */

/**
 * The ids, as a union rather than `string`.
 *
 * This is what makes `Record<QuestionId, QuestionText>` below a completeness
 * check instead of a dictionary: adding `'lq-06'` here fails to compile until
 * both locales carry it.
 *
 * `lq-NN`, and the number is the INITIAL order, which is also `QUESTION_ORDER`
 * below. Unlike `tracks.id` there is nothing to hide here — a question is not
 * an answer — so the ids are readable.
 */
/* lq-04 (which side a sound came from) and lq-05 (where it resonated in the
   body) were taken out of both card exercises on 2026-11-11 (Ben). They live
   on as two experiments that let somebody mark it on a body instead of
   writing it — `public/experiments/body-side/` and `body-resonance/`. The
   diary keeps any answer given to them, because it renders the snapshot in
   `sessions.listening_question`; a stored id that is no longer here is
   treated as "not in the set" (`isKnownQuestion`). */
export type QuestionId = 'lq-01' | 'lq-02' | 'lq-03';

export interface QuestionText {
  /**
   * The headline on `/listen?focus`, while the music plays.
   *
   * Not always a question, and that is deliberate: it may be an invitation
   * (lq-02's „Lass die Klänge auf dich wirken“). On a sheet where the track is
   * already playing, an invitation is the right shape.
   */
  listen: string;
  /**
   * The headline on `/reflect`, afterwards.
   *
   * A DIFFERENT STRING from `listen`, always — which is the whole reason the
   * single `exercise_i18n.question` column was dropped on 2026-09-23. One asks
   * what is happening; the other asks what happened. Same question, two
   * tenses.
   */
  reflect: string;
  /**
   * The help, for a listener who cannot get started.
   *
   * ONE PLACE: behind *Hilf mir bitte* on the listen sheet. It was also the
   * reflect field's placeholder and a line above the transcribe button until
   * 2026-10-12 — removed, because the help is for somebody stuck in front of a
   * question with nothing to do but think, and by the reflect step they have
   * heard the music and are being asked to write.
   *
   * A nudge with a smaller surface than the question: two short concrete
   * prompts, rather than the question again in other words.
   */
  helper: string;
}

/**
 * The initial order — "initial order: 1…5" in the brief.
 *
 * `readonly`, and the rotation never mutates it: `lib/questions.ts` filters
 * and indexes, so this array is the one statement of what order means.
 */
export const QUESTION_ORDER: readonly QuestionId[] = [
  'lq-01', 'lq-02', 'lq-03',
];

/**
 * WHICH EXERCISES DRAW FROM THE SET (D2).
 *
 * Achtsame Pause and Freie Bahn — the two built exercises. Keyed by
 * `exercises.id`, which the DATABASE owns, so a typo here means "this exercise
 * has no questions" and nothing complains. That check is a db test, beside
 * `deck.db.test.ts`, which already proves file↔database parity for the deck:
 * every key here is a row in `public.exercises`.
 *
 * An exercise that is NOT a key keeps today's behaviour entirely — the
 * question out of `listen_md`, the heading out of `reflect_md`,
 * `reflect_placeholder` in the field, and no `?` or re-roll button. That is
 * `breathing-score`, `sound-journey` and `body-scan-soundwalk`, none of which
 * is built; they get questions when they get copy.
 */
export const QUESTION_SETS: Record<string, readonly QuestionId[]> = {
  'mindfulness-cards': QUESTION_ORDER,
  'free-rein': QUESTION_ORDER,
};

/* ── The copy ───────────────────────────────────────────────────────────────
   Ben's, 2026-10-11, with four corrections he approved (PRD §4.1):

     räsoniert           → resoniert            räsonieren is to hold forth
     im Laufe des Stückes → im Laufe der Musik   20261009100000 removed Stück
     Wahrnehmung auf das Bild → …des Bildes      Wahrnehmung takes the genitive
     30 S.               → 30 Sek.               (that one is in i18n/, not here)

   and three plain typos fixed without ceremony: `ppassiert`, `Entstanden`
   mid-sentence, `wo die Tiefen` for the elliptical `die tiefen [Töne]`.

   The four `{{please generate}}` helpers are written here, to
   docs/GERMAN-UI-WRITING.md (CLAUDE.md 6: a missing German string is written,
   not reported). Provisional like all content — the Mindfulness Cards
   spreadsheet may overwrite it — and held to the standard so nothing
   placeholder-shaped ships.

   German runs 1.15–1.28× the English throughout, inside the ≤1.3× that
   `--measure-body: 62ch` was derived from (§5 of that file). */

/* ── THE LISTEN LINES ARE THE STEP'S HEADLINE NOW — Ben, 2026-11-30 ──────
   „Mach die Hauptüberschrift zu den rotierenden Fragen“: one of these three
   is the listen step's headline, on the overview and in the focus sheet,
   drawn per session in the order above; nobody turns one down any more.
   Ben's wording, each with the invitation to play with the picture, which
   the focus sheet offers since the same day („dudie“ read as „du die“).

   lq-03's REFLECT line follows its listen line from feeling to seeing — the
   listen step asks where you SEE the high and low notes now, and the
   reflection asking where you FELT them would be a different question. The
   helpers are no longer shown anywhere in a run (only the exercise builder
   lists them) and are left as they were. */
export const questionsDe: Record<QuestionId, QuestionText> = {
  'lq-01': {
    listen: 'Achte beim Hören darauf, welches Bild vor deinem inneren Auge entsteht. Wenn du magst, spiele dabei mit dem Bild.',
    reflect: 'Was für ein Bild ist vor deinem inneren Auge entstanden?',
    helper: 'Was für einen Namen würdest du der Szene geben? Was passiert darin?',
  },
  'lq-02': {
    listen: 'Sieh dir das Bild genauer an. Wenn du magst, spiele mit dem Bild. Verändert sich etwas in deiner Wahrnehmung des Bildes durch die Musik?',
    reflect: 'Was hat sich in deiner Wahrnehmung des Bildes durch die Musik geändert?',
    helper: 'Wirkt das Bild jetzt wärmer oder kälter? Näher oder weiter weg?',
  },
  'lq-03': {
    listen: 'Wo siehst du die hohen Töne? Wo siehst du die tiefen Töne? Wenn du magst, spiele beim Beobachten davon mit dem Bild.',
    reflect: 'Wie haben die Klänge auf dich gewirkt? Wo hast du die hohen Töne gesehen, wo die tiefen?',
    helper: 'Wo im Körper sitzen die hohen Töne – im Kopf, im Brustkorb, in den Füßen? Und die tiefen?',
  },
};

export const questionsEn: Record<QuestionId, QuestionText> = {
  'lq-01': {
    listen: 'As you listen, notice what picture forms in your mind’s eye. If you like, play with the picture.',
    reflect: 'What kind of picture formed in your mind’s eye?',
    helper: 'What name would you give the scene? What happens in it?',
  },
  'lq-02': {
    listen: 'Look at the picture more closely. If you like, play with it. Does the music change anything in how you see it?',
    reflect: 'What changed in how you saw the picture, because of the music?',
    helper: 'Does the picture feel warmer now, or colder? Closer, or further away?',
  },
  'lq-03': {
    listen: 'Where do you see the high notes? Where do you see the low ones? If you like, play with the picture as you watch for them.',
    reflect: 'How did the sounds work on you? Where did you see the high notes, and where the low ones?',
    helper: 'Where in your body do the high notes sit — head, chest, feet? And the low ones?',
  },
};
