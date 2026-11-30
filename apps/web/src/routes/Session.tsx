/**
 * `/session/:id/:step` — the run, and the seam between three sources of truth.
 *
 * ── THE URL DRIVES; THE REDUCER RULES; THE ROW REMEMBERS ───────────────────
 * Three things hold a step, and each has exactly one job:
 *
 *   THE URL says which step is on screen. It has to — reloading on
 *   /session/:id/reflect must land on reflect, and that is D.4's done-when.
 *   Every control here navigates rather than setting state directly.
 *
 *   THE REDUCER (`sessionMachine`) says which steps are ALLOWED, and holds
 *   `completed` across the visit. It is pure, so it is the only part of this
 *   that can be tested without a database.
 *
 *   THE ROW is what survives a closed tab. Every step change writes it, so
 *   *Continue session* comes back to where the person actually was.
 *
 * They are reconciled in ONE effect, below, and in one direction: URL → rules
 * → row. Two effects pushing at each other is how a wizard ends up flickering
 * between steps, and the single direction is what makes the redirect for an
 * unreachable step a redirect rather than a fight.
 *
 * ── `completed` IS DERIVED ON ARRIVAL AND HELD AFTERWARDS ──────────────────
 * `sessions` has no `completed` column (D.4's finding). On mount the set is
 * rebuilt from `step` — everything before it that is in the run — because the
 * reachability rule only ever lets you stand where your predecessors are done.
 * Within the visit the reducer keeps it, so walking BACK does not re-lock the
 * steps ahead.
 *
 * The honest cost, stated: go back, then close the tab, and you resume at the
 * step you went back to rather than the furthest you reached. That is what
 * `sessions.step` means — "where you stopped" — and it is what the diary
 * reports for an unfinished run, so the alternative would have needed a second
 * column meaning something else.
 *
 * ── A CARDLESS EXERCISE SKIPS `scan` ───────────────────────────────────────
 * Derived from `exercises.needs_cards`, never stored, so a content edit cannot
 * leave a stale answer in a row. The rail draws four markers with `scan`
 * visibly skipped (D14), which is the fifth wizard state D.0 built.
 *
 * ── CLOSING IS REACHABLE FROM INSIDE, AND HAS TO BE ────────────────────────
 * While a session runs the drawer offers no other way out, so without a close
 * control here the only exit would be to finish. Confirmed, because the row it
 * writes is permanent and shows up in the diary as unfinished.
 */
import * as React from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  ButtonGroup, ContentBox, Button, InteractiveWizard, Lightbox, Message,
  WizardPanel,
} from '@musie/design-system';
import type { LightboxOrigin } from '@musie/design-system';
import { ArrowLeft, X } from 'lucide-react';
import { formatShortDate } from '../lib/diary';
import { STEP_ICON } from '../lib/stepIcons';
import { SessionIntro } from '../components/SessionIntro';
import { SessionSelect } from '../components/SessionSelect';
import { SessionView } from '../components/SessionView';
import { SessionListen } from '../components/SessionListen';
import { SessionPlay } from '../components/SessionPlay';
import { openPlaySheet } from '../lib/playSheet';
import { dialogOf, drillOf, layerAbove, layersOf, useLayers } from '../lib/layers';
import { initialClock, playSeconds } from '../instruments/engine/clock';
import type { ClockState } from '../instruments/engine/clock';
import { useMotionPermission } from '../lib/useMotionPermission';
import { readMotionWanted, writeMotionWanted } from '../lib/motionWanted';
import { isTouchScreen } from '../lib/touchScreen';
import { supportsVibration } from '../instruments/engine/haptics';
import type { PlayMode } from '../lib/content';
import { SessionReflect } from '../components/SessionReflect';
import { FeelingsSheet } from '../components/FeelingsSheet';
import { ThoughtsSheet } from '../components/ThoughtsSheet';
import { UnderstandSheet } from '../components/UnderstandSheet';
import { SessionScan } from '../components/SessionScan';
import { useLocale, useT } from '../i18n/localeContext';
import { warmTrackBytes } from '../lib/audio';
import { getCard, getCardByCode, getCards, getExercise, getGoals, getListenAudio, getTrack } from '../lib/content';
import { analyticsReady, posthog } from '../lib/posthog';
import { posthogLog } from '../lib/posthogLogs';
import { SHEET_OPEN, dealtCards, withSheetOpen, withToken } from '../lib/digitalCards';
import {
  DEFAULT_ENDING, DEFAULT_POSTURE, isEnding, isPosture, skippedForRun, stepsForRun,
} from '../lib/exerciseKind';
import type { Ending, Posture } from '../lib/exerciseKind';
import { hasVariableLength, initialLength } from '../lib/exerciseLength';
import type { Card, Exercise, ListenAudio, Track } from '../lib/content';
import { pathOf, useSessionFeelings } from '../lib/feelings';
import { FOCUS_FEELINGS, FOCUS_THOUGHTS, FOCUS_UNDERSTAND, REFLECT_SHEETS, hasAnswered } from '../lib/reflect';
import type { ReflectMode, ReflectSheet } from '../lib/reflect';
import { scanCardInto } from '../lib/scan';
import {
  completedBefore, endSession, readSession, saveCard, saveDigitalCards, saveGoal,
  saveLength, saveListeningAnswers, savePlay, saveReflection, saveStep,
} from '../lib/session';
import { goalsOffered, readStartedVia } from '../lib/startedVia';
/* `saveFeelingChange` and `FeelingChange` left this file on 2026-10-16 with
   the mood scale. Diary.tsx imports them now — the function and the column
   are unchanged, only the screen that asks has moved. */
import type { SessionRow } from '../lib/session';
import { useSessionQuestion } from '../lib/useQuestion';
import { resumeSession, sessionReducer, stepTransition } from '../lib/sessionMachine';
import { useAsync } from '../lib/useAsync';
import { stepMessageKey } from '../routeHandle';
import type { StepId } from '../routeHandle';

/**
 * ── THE LABEL MAP IS `routeHandle`'s NOW ──────────────────────────────────
 * It was here, and in `lib/diary.ts`, and in `routes/Exercises.tsx` — three
 * identical copies of one relation, separately maintained. Widening `STEP_IDS`
 * by two names produced three compile errors in three files, which is the
 * `Record` working exactly as designed and also the clearest argument that it
 * is one fact. `stepMessageKey` lives beside the ids it names.
 *
 * ── AND THE OVERRIDES ARE GONE WITH IT ────────────────────────────────────
 * There was a `DIGITAL_STEP` here: a second label and a second glyph for
 * `scan`, per exercise, so the rail could say *Auswählen* or *Ansehen* about a
 * step whose id said `scan`. It was one of four separate answers to the one
 * question *what is the second step of this run* — `DIGITAL-CARDS-PLAN.md` §1
 * lists the other three, all deleted with it.
 *
 * The answer is the STEP. `view` and `select` are step ids now, with their own
 * routes and their own rows in `sessions.step`, so the rail reads a label the
 * same way for all six and nothing has to be kept in agreement by hand.
 */

/**
 * Every step's marker glyph, replacing the position number in the rail
 * (2026-09-24, from user testing).
 *
 * A `Record` for the same reason `STEP_LABEL` is one: a fifth step fails the
 * typecheck rather than quietly falling back to a number beside four icons.
 *
 * TWO OF THE FOUR ARE NOT CHOICES — they are the glyph this product already
 * uses for that idea, and one idea with two glyphs is worse than either glyph:
 *
 *   scan    ScanQrCode  what the card scanner itself shows (QrScanner.tsx,
 *                       its `leadingIcon` in all three modes)
 *   listen  Headphones  the `sound` fact chip on every exercise card
 *                       (Exercises.tsx) — the same promise, earlier
 *
 * THE SCAN LINE WAS WRONG ON BOTH HALVES, and the comment above is the
 * corrected one (2026-10-09). It used to read `ScanLine … what the card
 * scanner itself shows (CardScanner.tsx)`. CardScanner.tsx imports no glyph at
 * all — it is an adapter over QrScanner and says so in its own header — and
 * what the scanner draws is ScanQrCode. So the rail and the scanner were two
 * glyphs for one idea, which is the exact thing this paragraph forbids, while
 * citing a file that could not have settled it either way. ScanLine is now
 * used nowhere in the repo.
 *
 * The other two had nothing to inherit:
 *
 *   intro   DoorOpen    the step is the way in, and it is the German word
 *                       the rail now uses for it — 'Einsteigen', getting in.
 *                       BookOpen was the alternative, reading the step as the
 *                       explainer you read; the door won because the label
 *                       names the act, not the page.
 *   reflect Quote       the step gives you your own words back, which is what
 *                       a quotation mark is for. It replaced
 *                       MessageCircleQuestionMark on 2026-10-09: that glyph reads
 *                       as "do you have a question" — a help desk — where this
 *                       step is Nachdenken, and user testing produced the
 *                       first field evidence against it. Still deliberately
 *                       NOT PenLine, Mic or Camera: those three are the answer
 *                       MODES inside this very step (SessionReflect.tsx), so
 *                       any of them in the rail would promise one of the three
 *                       before you have chosen.
 */

/** Everything one session screen needs, in one read. */
interface SessionData {
  row: SessionRow;
  exercise: Exercise;
  card: Card | null;
  track: Track | null;
  /** Which read this is — see `jump` below. */
  version: number;
}

/** The two dialogs a run can open over a step — names in the history entry
 *  (L16, `lib/layers`), so Back closes them as it closes a sheet. */
const DIALOG_CLOSE = 'close-session';
const DIALOG_INCOMPLETE = 'incomplete';

export function Session() {
  const t = useT();
  const { locale } = useLocale();
  const params = useParams();
  const navigate = useNavigate();

  const id = params.id ?? '';
  const urlStep = params.step as StepId;

  /**
   * ONE READ, FOUR THINGS, AND A VERSION TO RE-RUN IT.
   *
   * The card and the track follow the row, so a scan has to re-read — but
   * only the scan changes them, and only once per session. A counter in the
   * key is the whole of the invalidation: cheaper than a query library, and
   * there is nothing else in the app that would use one.
   *
   * THE DECK USED TO BE READ HERE TOO, and it is not any more. It existed for
   * one caller: the simulated scan, which picked one of the nine at random.
   * E.1 deleted that, and a code names its own card — so every session stopped
   * fetching nine cards and their translations to show one.
   */
  const [version, setVersion] = React.useState(0);
  /* The version a read was started for, read inside `run` rather than closed
     over: `run` is memoised on the id and the locale only. */
  const versionRef = React.useRef(version);
  versionRef.current = version;

  /**
   * ── A JUMP OVER A STEP, AFTER THE ROW HAS MOVED — 2026-11-23 ────────────
   * A deck card scanned with the phone's camera skips the scan step: „Weiter"
   * on the intro writes the card and moves the ROW to `listen` (PRD
   * „Übungskarten mit QR-Code", D2). The screen must follow without the step
   * machine ever seeing `listen` while it still stands on `intro` — it would
   * refuse it and send the person back — and without the reconciliation
   * writing the old step over the new one, which a navigation inside the run
   * did (measured: the row read `intro` again). So the run hands the jump up
   * here: the session is read again, and only a read at least as new as the
   * jump navigates. The run then mounts on the row's own step.
   */
  const [jump, setJump] = React.useState<{ step: StepId; version: number } | null>(null);
  React.useEffect(() => {
    if (jump !== null && urlStep === jump.step) setJump(null);
  }, [jump, urlStep]);

  const run = React.useCallback(async (): Promise<SessionData | null> => {
    const startedFor = versionRef.current;
    const row = await readSession(id);
    if (row === null) return null;

    const exercise = await getExercise(row.exerciseId, locale);
    if (exercise === null) return null;

    /* In parallel: neither depends on the other.

       THE STORED PIECE, NOT A FRESH LOOKUP — 2026-11-20 (PRD R2). Which of a
       card's two pieces plays was decided when the card was written, by the
       goal and for „Achtsamkeit üben" by a draw, and `track_id` holds the
       answer. Looking it up again here would re-decide on every load, and a
       reload would change the music. Card exercises only: a listening run's
       `track_id` is what `savePlayed` credited, and the listen step reads its
       audio through `getListenAudio` — this was null for those before too. */
    const [card, track] = await Promise.all([
      row.cardId === null ? Promise.resolve(null) : getCard(row.cardId, locale),
      exercise.kind === 'card_based' ? getTrack(row.trackId) : Promise.resolve(null),
    ]);

    return { row, exercise, card, track, version: startedFor };
  }, [id, locale]);

  const { data, loading, error } = useAsync(run, `session:${id}:${locale}:${version}`);

  /* ── Failure, absence, and the two redirects ────────────────────────────*/
  if (loading) return <p className="musie-note">{t('content.loading')}</p>;

  if (error !== null) {
    return (
      <Message
        variant="error"
        live="assertive"
        headingLevel={1}
        headline={t('content.error')}
        text={t('content.errorDetail')}
      />
    );
  }

  if (data === null) {
    return (
      <ContentBox
        headingLevel={1}
        headline={t('session.notFound')}
        text={t('session.notFoundText')}
        outline="dashed"
      >
        <Button variant="secondary" onClick={() => navigate('/exercises')}>
          {t('common.back')}
        </Button>
      </ContentBox>
    );
  }


  /**
   * ── THE MACHINE IS MOUNTED WITH ITS ANSWER, NOT SEEDED AFTER IT ─────────
   * Everything below this line used to live in one component, and the reducer
   * was initialised EMPTY and `RESUME`d from the row by an effect. Effects run
   * after render, so there was one frame in which the row had arrived and the
   * machine had not been told about it — `step: 'intro'`, nothing completed.
   *
   * The refusal guard runs during that frame. Resuming at `listen` was read as
   * unreachable, redirected to `state.step` (which was `intro`), and the
   * reconciliation then dutifully wrote `intro` back to the row. *Continue
   * session* did not fail to resume; it REWOUND the session, and the row it
   * rewound was the only record of where the person had got to. Ben found it
   * on the first walk; `e2e/resume.spec.ts` is the walk that now finds it.
   *
   * A flag saying "not seeded yet" would have fixed this instance. Mounting
   * the machine only once its initial state is known removes the frame, and
   * with it the class — there is no longer a moment when `state` can be asked
   * a question it has no basis to answer.
   *
   * KEYED ON THE ROW'S ID, and deliberately not on its step: the step changes
   * on every advance, and remounting there would throw away `listened`, the
   * typed answer and the reflect mode every time somebody moved.
   */
  if (jump !== null) {
    if (data.version < jump.version) return <p className="musie-note">{t('content.loading')}</p>;
    if (urlStep !== jump.step) return <Navigate to={`/session/${encodeURIComponent(id)}/${jump.step}`} />;
  }

  return (
    <SessionRun
      key={data.row.id}
      data={data}
      id={id}
      urlStep={urlStep}
      onRescan={() => setVersion((n) => n + 1)}
      onJump={(step) => {
        const next = version + 1;
        setVersion(next);
        setJump({ step, version: next });
      }}
    />
  );
}

interface SessionRunProps {
  /** Loaded before this mounts — which is the whole point of the split. */
  data: SessionData;
  id: string;
  urlStep: StepId;
  /** A scan changes the row's card and track, so the read has to happen again. */
  onRescan: () => void;
  /** The row has already moved to `step`: read again, then go there. */
  onJump: (step: StepId) => void;
}

function SessionRun({ data, id, urlStep, onRescan, onJump }: SessionRunProps) {
  const t = useT();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();

  /* ── WHICH STEPS THIS RUN HAS, AND WHICH IT DOES NOT ───────────────────
     ONE DERIVATION, TWO CONSUMERS: the reducer is given `skipped` and the rail
     is given `steps`, and both come from `exercises.kind` through
     `lib/exerciseKind.ts`. A second rule for either would be a rule that can
     disagree with the first.

     It was `!data.exercise.needsCards ? ['scan'] : []` until 2026-10-11. The
     fact is the same for every exercise that exists today — `needs_cards` is
     held equal to the kind by a check constraint — and what changed is that
     the rail now draws THREE markers for a listening exercise instead of four
     with a gap, because it is handed three steps. See `stepsForKind`'s note
     for why that overturns D14 for this kind and only this kind. */
  /* ══ WHICH RUN THIS IS ════════════════════════════════════════════════════
     Computed before the step list, because the step list depends on it. The
     second step of a card run is `scan` with the deck on the table, `view`
     where one card was dealt digitally and `select` where five were — four
     steps either way, which is what keeps the rail four markers long
     (`stepsForRun`, and Ben's answer of 2026-10-14).

     ── THE MODE IS A COLUMN, AND LOCAL STATE WHILE THE SWITCH MOVES ───────
     `sessions.digital_cards`, because the reachability rule computes from this
     list and a session resumed from the drawer has to know which list it has.
     It was a query token until 2026-10-14; the token could not survive leaving
     the session, which was tolerable while the mode only changed labels and is
     not now that it changes the route.

     SEEDED FROM THE ROW AND HELD IN STATE, which is exactly what `posture` and
     `ending` do two blocks down and for the same two reasons: the rail has to
     relabel the instant the switch moves, and a write per flip would be a
     round trip on a screen whose whole job is two taps. The row catches up on
     the way out of Einsteigen. */
  const [searchParams] = useSearchParams();
  const dealt = data.exercise.cardsDealt;
  const asksForCards = data.exercise.kind === 'card_based' && dealt !== null;
  const [digitalCards, setDigitalCards] = React.useState(data.row.digitalCards);
  const digital = asksForCards && digitalCards;

  const steps: readonly StepId[] = React.useMemo(
    () => stepsForRun(data.exercise.kind, { digital, cardsDealt: dealt }),
    [data.exercise.kind, digital, dealt],
  );

  const skipped: StepId[] = React.useMemo(
    () => skippedForRun(data.exercise.kind, { digital, cardsDealt: dealt }),
    [data.exercise.kind, digital, dealt],
  );

  /* ── THE HAND ───────────────────────────────────────────────────────────
     The nine cards, and only once the mode is on: the paper path never needs
     them, and asking anyway would put a request on every card session for a
     grid that is not going to be drawn.

     DERIVED, NEVER STORED. The same session is dealt the same cards forever,
     because the only input is the id in the address bar
     (`lib/digitalCards.ts`). Null means the cards are on the table. */
  const { data: deck } = useAsync(
    () => (digital ? getCards(locale) : Promise.resolve(null)),
    `deck:${locale}:${digital}`,
  );

  const hand = React.useMemo(
    () => (digital && deck !== null ? dealtCards(id, deck, dealt ?? 0) : null),
    [digital, deck, id, dealt],
  );

  /* ── THE SHEET IS OPEN WHEN THE ADDRESS SAYS SO ─────────────────────────
     `?focus`, the same token the listen step uses for its own full-screen
     view. Browser Back closes it, a reload keeps the phase, and a tester can
     be sent straight to it — none of which React state gives.

     IT NEEDED A `sheetStep` GUARD UNTIL TODAY, because the card sheet was
     mounted wherever there was a hand and `/listen?digitalcards&focus` then
     opened two sheets at once. It does not need one any more: `view` and
     `select` are separate routes, so whichever step is showing is the one
     whose sheet the token means.

     WHICH PAGE is the sheet's own state — it is where you are INSIDE the
     sheet, and an entry per card is not history. */
  const sheetOpen = searchParams.has(SHEET_OPEN);
  /* Every layer in this run opens and closes through here — L16, `lib/layers`. */
  const layers = useLayers();
  const setSheetOpen = (next: boolean) => {
    const to = {
      /* ── THE PATHNAME IS NAMED, NOT INHERITED ──────────────────────────
         `navigate({ search })` keeps whatever pathname is CURRENT when the
         navigation is processed — and `select` opened its sheet from an
         effect that ran in the same commit as the push that brought it
         there. Measured 2026-10-14: the replace landed on the entry before,
         so the address became `/intro?focus` and Back from the sheet went
         somewhere nobody had been.

         Naming it removes the race: the step is `state.step`, which is what
         is on screen, not what the router is in the middle of. */
      pathname: `/session/${encodeURIComponent(id)}/${state.step}`,
      search: withSheetOpen(searchParams.toString(), next),
    };
    /* PUSH TO OPEN, GO BACK TO CLOSE — L16, Ben 2026-11-30. Closing used to
       REPLACE, which left two entries showing the same step and made the next
       Back do nothing at all (measured on Freie Bahn's picture sheet). The
       replace is now only the cold-link fallback `layers.close` decides on. */
    if (next) layers.open(to);
    else layers.close(to);
  };

  /* MEASURED AT THE PRESS, never on mount: a rect is viewport-relative and the
     page may have scrolled. Lightbox's own note says why a stale one reads as a
     glitch rather than as a bug. */
  const sheetOrigin = React.useRef<LightboxOrigin | null>(null);

  function openSheet(event: React.MouseEvent<HTMLButtonElement>) {
    sheetOrigin.current = event.currentTarget.getBoundingClientRect();
    setSheetOpen(true);
  }

  const [cardError, setCardError] = React.useState<string | null>(null);

  /* ── THE TWO ANSWERS THE EINSTEIGEN STEP ASKS FOR ──────────────────────
     Only a listening run asks, and both are PRESELECTED — so the state starts
     from the row where there is one and from the defaults where there is not.

     SEEDED FROM THE ROW, which is what makes coming back to a run play what it
     was going to play: resuming with the defaults would quietly re-choose for
     somebody who had already chosen. Narrowed rather than cast, because the
     column is `text` and a check constraint is not a Postgres enum. */
  const asksHowToListen = data.exercise.kind === 'listening_only';

  const [posture, setPosture] = React.useState<Posture>(
    isPosture(data.row.posture) ? data.row.posture : DEFAULT_POSTURE,
  );
  const [ending, setEnding] = React.useState<Ending>(
    isEnding(data.row.ending) ? data.row.ending : DEFAULT_ENDING,
  );

  /* ── A RUN STARTED FROM A PRINTED CARD — 2026-11-23 ─────────────────────
     PRD „Übungskarten mit QR-Code". The intro's address says how the run
     began (`lib/startedVia.ts`, V3); the library's runs carry nothing.

     THE QUESTION „Was brauchst du gerade?" is put on a CARD EXERCISE started
     from a printed card (D6, D7 — by the kind, not a column: V1), when the
     exercise serves at least two goals (D8). The answers are the goal
     sheet's, in its order; the answer is the session's goal, which decides
     which of the card's two pieces plays. Held locally and written on the way
     out, like the other intro answers — and BEFORE the card (D11).

     A DECK CARD (`?via=deck-card&card=MC-04`) stands in the intro with its
     picture, and „Weiter" writes it and goes straight to the music (D2). */
  const startedVia = readStartedVia(searchParams);
  const fromPrintedCard = startedVia.via !== 'library' && data.exercise.kind === 'card_based';
  const deckCode = fromPrintedCard && startedVia.via === 'deck-card' ? startedVia.cardCode : null;
  const { data: goalList } = useAsync(
    () => (fromPrintedCard ? getGoals(locale) : Promise.resolve(null)),
    `intro-goals:${locale}:${String(fromPrintedCard)}`,
  );
  const offeredGoals = React.useMemo(
    () => (goalList === null ? [] : goalsOffered(data.exercise, goalList)),
    [goalList, data.exercise],
  );
  const asksGoal = fromPrintedCard && offeredGoals.length >= 2;
  const [goal, setGoal] = React.useState<string | null>(data.row.goalId);
  const { data: scannedCard } = useAsync(
    () => (deckCode === null ? Promise.resolve(null) : getCardByCode(deckCode, locale)),
    `intro-card:${locale}:${deckCode ?? ''}`,
  );
  const deckStart = deckCode !== null && data.row.cardId === null;

  /* ── HOW LONG THIS RUN IS — Ben, 2026-11-26 ────────────────────────────
     A card or instrument exercise asks, as the last setting on Einsteigen
     (`lib/exerciseLength.ts`). Held HERE, like the other intro answers: the
     intro draws it, the listen step's minimum and the play step's timer count
     it down, and the row stores it on the way out of Einsteigen. Seeded from
     the row, so a resumed run keeps its length; 2:00 otherwise (Ben). */
  const variableLength = hasVariableLength(data.exercise.kind);
  const [lengthSeconds, setLengthSeconds] = React.useState<number>(
    () => initialLength(data.row.lengthSeconds),
  );
  /** What the listen step and the play step count down: the chosen length
   *  where there was a choice, the exercise's own minimum everywhere else. */
  const gateSeconds = variableLength ? lengthSeconds : data.exercise.listenGateSeconds;

  /* ── AN INSTRUMENT'S TWO SETTINGS — 2026-11-09 ──────────────────────────
     Held HERE, not in the step: the step draws them, the focus sheet reads
     them on every note, and the row stores them on the way out. Seeded from
     `exercise_instruments` — „mit Musie“ and
     vibration on, the brief's defaults. Written to the row with the play
     time, on the way out of Musizieren. */
  const instrument = data.exercise.instrument;
  const [playMode, setPlayMode] = React.useState<PlayMode>(instrument?.defaultMode ?? 'with_musie');
  const [vibrationOn, setVibrationOn] = React.useState<boolean>(instrument?.vibrationDefault ?? true);
  /* The motion switch, per instrument and remembered on this device: off the
     first time, on from then on once switched on (Ben, 2026-11-09). */
  const [motionWanted, setMotionWanted] = React.useState<boolean>(
    () => instrument !== null && readMotionWanted(instrument.id),
  );
  /* Vibration and motion are offered on touch screens only (Ben). Neither
     changes while the page is up. */
  const touch = React.useMemo(() => isTouchScreen(), []);
  const canVibrate = React.useMemo(() => touch && supportsVibration(), [touch]);
  /* The 1:30, held here because the action row needs it: *Weiter zum
     Reflektieren* appears in the row once the timer is paused or done, the
     same moment it appears in the sheet. The stage hands every change back. */
  const [playClock, setPlayClock] = React.useState<ClockState>(
    () => initialClock(gateSeconds),
  );
  /* A NEW LENGTH IS A NEW TIMER — while the timer has not been started. Once
     it has (the person played and came back to Einsteigen), it keeps the
     length it is running on: re-timing a clock mid-run would move the moment
     „Weiter" opens under somebody who has already been told when that is. */
  function changeLength(seconds: number) {
    setLengthSeconds(seconds);
    setPlayClock((clock) => (clock.phase === 'unstarted' ? initialClock(seconds) : clock));
  }
  /* The sensor's permission, asked on Einsteigen when its switch goes on, for
     the instruments that use one, on touch screens (Ben). Listening only
     while that intro is on screen. */
  const motion = useMotionPermission(
    instrument !== null && instrument.motionMd !== null && touch && urlStep === 'intro',
  );
  /* Switching on is what asks — synchronously, inside the press, because iOS
     only prompts from a gesture. A refusal leaves the switch showing off (the
     intro reads the permission); the wish stays stored, so allowing it later
     in Safari's settings is enough. */
  function changeMotionWanted(on: boolean) {
    setMotionWanted(on);
    if (instrument !== null) writeMotionWanted(instrument.id, on);
    if (on && motion.permission === 'prompt') motion.request();
  }

  /* ── AND WHETHER THE FIRST QUESTION IS ASKED AT ALL — Ben, 2026-10-13 ──
     Two gates, not one, and only the second is a judgement. The KIND decides
     whether a run asks about its audio; the ROW decides whether the posture
     half is worth asking, and the Klangreise says no
     (`exercises.asks_posture`, `20261013140000`).

     `asksHowToListen` is still here and is not redundant:
     `exercises_asks_posture_applies` already keeps the column null outside
     `listening_only`, so the two can never disagree — but reading the gate off
     the kind is what makes the ENDING question's rule visible beside it,
     rather than implied by a constraint in another file.

     `posture` the STATE survives either way, because the cut lookup still
     needs a value to match against and every cut delivered so far serves any
     posture. What changes is whether the question is drawn, and whether the
     answer is written down as if somebody had given it. */
  const asksPostureQuestion = asksHowToListen && data.exercise.asksPosture;

  /* ── WHICH AUDIO, FOR THOSE ANSWERS ───────────────────────────────────
     A SECOND read rather than part of the first, because it depends on the
     answers and they change on the screen: keyed on all four, so moving a
     segment re-resolves and arriving at Hören has the right files. The card
     exercises never reach it — their recording came with the session row.

     It is also where the PREFETCH happens: this runs on the intro step, where
     the person is reading two sentences and looking at two preselected
     answers, so the signed URLs are minted and cached (`lib/audio.ts`) before
     the listen step mounts and asks for them. */
  const { data: listenAudio } = useAsync(
    () => (asksHowToListen
      ? getListenAudio(data.row.exerciseId, locale, posture, ending)
      : Promise.resolve(null)),
    `listen-audio:${data.row.exerciseId}:${locale}:${posture}:${ending}:${asksHowToListen}`,
  );

  /* ── AND THE FIRST BYTES, WHILE THE ANSWERS ARE BEING LOOKED AT ───────
     The URLs are minted by the read above; this pulls 128 KB of each file into
     the HTTP cache so the first press of play costs a decode rather than a
     connection. Only on `intro`, which is where the free seconds are, and only
     once per key per page. See `warmTrackBytes`.

     Keyed on `urlStep` rather than `state.step`: the URL is what says which
     step is on screen (this file's first rule), and it is in scope before the
     reducer that reconciles it. */
  React.useEffect(() => {
    if (urlStep !== 'intro' || listenAudio === null || listenAudio === undefined) return;
    warmTrackBytes(listenAudio.kind === 'cut'
      ? [listenAudio.mixedSrc, listenAudio.voiceSrc]
      : [listenAudio.src]);
  }, [urlStep, listenAudio]);

  /**
   * ONE SHAPE FOR THE LISTEN STEP, out of two sources.
   *
   * A listening run resolves a cut — or the unducked original, when its
   * guidance is not recorded in this language yet. A card run already holds
   * its one file, from the session row. The step reads both the same way, so
   * neither it nor the mixer carries a branch for "the card case".
   */
  const audio: ListenAudio | null = React.useMemo(() => {
    if (asksHowToListen) return listenAudio ?? null;
    if (data.track === null) return null;
    return {
      kind: 'piece',
      trackId: data.track.id,
      src: data.track.src,
      durationSeconds: data.track.durationSeconds,
    };
  }, [asksHowToListen, listenAudio, data.track]);

  /**
   * THE LENGTH THE INTRO COPY QUOTES, HELD ACROSS A RE-RESOLVE — Ben,
   * 2026-10-13, from user testing.
   *
   * THE BUG: moving *Was machst du nach der Übung?* made the sentence flicker.
   * `useAsync` clears its data on a key change (`lib/useAsync.ts`, and it is
   * right to — stale data under a new key is the worse failure), so `audio`
   * goes null for the length of one round trip. `SessionIntro` interpolates
   * `{minutes}` off that number and is DOCUMENTED to show the placeholder when
   * there is none, so the sentence read *die nächsten {minutes} Minuten* for a
   * few hundred milliseconds and then settled back.
   *
   * THE FIX IS TO REMEMBER rather than to stop clearing: the last length we
   * actually resolved stands while the next one is in flight. It is not a
   * guess — it is the number that was true a moment ago, and for these two
   * exercises it is the number that will be true again, since a cut's endings
   * are two bounces of one session and share a length.
   *
   * It does NOT cover the first resolve of a cold load, where there has been
   * no length yet and the placeholder is still what shows. That is the
   * documented behaviour for "no recording to quote" and is one render rather
   * than a flicker between two answers.
   */
  const [introDuration, setIntroDuration] = React.useState<number | null>(null);
  const resolvedDuration = audio?.durationSeconds ?? null;
  React.useEffect(() => {
    if (resolvedDuration !== null) setIntroDuration(resolvedDuration);
  }, [resolvedDuration]);

  /* ── THE ROTATING QUESTION, HELD FOR THE WHOLE RUN — 2026-10-11 ─────────
     Here and not inside `SessionListen` for the reason `feelingChange` is
     here: the LISTEN step asks it and the REFLECT step asks it again in the
     past tense, and the rail unmounts each step when you walk between them.
     A question held by the listen step would be re-drawn on the way back.

     It is only ever ASSIGNED on the listen step (`lib/useQuestion.ts`), so a
     session abandoned at intro or scan consumes nothing. */
  const question = useSessionQuestion(data.row, locale);


  /* ── The state machine, INITIALISED FROM THE ROW ────────────────────────
     Not initialised empty and resumed: `data` is already loaded when this
     component mounts, so the row's step and its derived `completed` are the
     reducer's first state rather than its second. The `RESUME` effect and the
     `seeded` ref it needed are both gone. */
  const [state, dispatch] = React.useReducer(
    sessionReducer,
    undefined,
    () => resumeSession(
      {
        step: data.row.step,
        status: data.row.status,
        completed: completedBefore(data.row.step, skipped),
        endedAt: data.row.endedAt,
      },
      skipped,
    ),
  );

  /* ── THE REDUCER IS TOLD WHICH RUN THIS IS ──────────────────────────────
     `useReducer` runs its initialiser once, so without this `skipped` would
     hold whatever the run was on the first render — the paper one, since the
     row's `digital_cards` starts false — for the life of the session. The rail
     is drawn from props and would relabel correctly; the REACHABILITY RULE
     reads `state.skipped` and would refuse `select` as a step outside the run.

     That is exactly what happened, and the walk is what found it: the switch
     moved, the rail said *Auswählen*, and pressing the forward button did
     nothing at all.

     The action refuses a run that has not changed by returning the same
     object, which is what stops this effect looping. */
  React.useEffect(() => {
    dispatch({ type: 'RUN', skipped });
  }, [skipped]);

  /* ── URL → rules → row. The one reconciliation. ─────────────────────────
     Runs after the seed, so `state` already reflects the row.

     `stepTransition` is what decides between NEXT and GO_TO, and the
     difference is load-bearing rather than cosmetic: NEXT completes the step
     you are leaving and GO_TO does not. Dispatching GO_TO for a forward move
     leaves `completed` empty forever, and every step after the first is then
     permanently unreachable — which is exactly what the first version of this
     effect did. See `stepTransition`'s own note.

     A refused step is not navigated away from HERE. A redirect issued during
     an effect races the render it was trying to prevent; the guard below does
     it with `<Navigate>` instead, which replaces the frame. */
  React.useEffect(() => {
    if (data === null) return;
    const move = stepTransition(state, urlStep);
    if (move === 'stay' || move === 'refuse') return;
    dispatch(move === 'next' ? { type: 'NEXT' } : { type: 'GO_TO', step: urlStep });
    void saveStep(id, urlStep).catch((thrown: unknown) => {
      console.error('[musie] could not save the step:', thrown);
    });
  }, [data, urlStep, state, id]);

  /**
   * WHY THE LAST CODE DID NOT LAND — already translated, or null.
   *
   * Held here rather than in `SessionScan` because two of the three answers
   * are facts the lookup discovered (this is not a code; this deck has no such
   * card) and the third is the query failing. The field renders whichever
   * sentence it is given and decides nothing.
   */
  const [scanError, setScanError] = React.useState<string | null>(null);

  /**
   * ── HOW THE SESSION LEFT YOU IS NOT ASKED HERE ANY MORE — 2026-10-16 ────
   *
   * `feelingChange` used to live at this line, written by `finish()` into
   * `sessions.feeling_change`. The scale moved to the success toast on
   * /diary: the session is over by then, the question is about something
   * finished, and this step was carrying six other things.
   *
   * The COLUMN is untouched and so is `saveFeelingChange` — only the place
   * that asks has moved. `Diary.tsx` writes it now, for the session id that
   * rides along in the navigation state below.
   */

  /**
   * THE FEELINGS THIS SESSION IS HOLDING.
   *
   * Lifted here rather than held in the step for the same reason `answer` is:
   * the rail unmounts each step when you walk between them, and the sheet and
   * the section both read this one list.
   *
   * UNLIKE `answer`, IT IS ALREADY SAVED. Each feeling is written the moment
   * it is confirmed (Ben, 2026-10-16) — so this is a mirror of rows that
   * exist, not a draft waiting for `finish()`. `lib/feelings.ts` has the
   * argument.
   */
  const feelings = useSessionFeelings(id, locale, state.step === 'reflect');

  /**
   * WHICH SHEET IS OPEN IS THE ADDRESS, NOT STATE — the pattern the listen
   * step's `?focus` already uses (SessionListen.tsx). Derived, so there is no
   * second boolean that could disagree with the URL, and the browser's own
   * Back closes a sheet for free.
   *
   * THE TWO ARE EXCLUSIVE, resolved rather than rendered together: a
   * hand-typed `?focus-feelings&focus-thoughts` opens feelings, the same way
   * `?focus&overview` resolves on the listen step.
   */
  /* FIRST ONE PRESENT WINS, in `REFLECT_SHEETS`' order — so a hand-typed
     address naming two of them resolves to one sheet rather than rendering
     two, the same way `?focus&overview` resolves on the listen step. */
  const reflectSheet = REFLECT_SHEETS.find((token) => searchParams.has(token)) ?? null;
  const feelingsOpen = reflectSheet === FOCUS_FEELINGS;
  const thoughtsOpen = reflectSheet === FOCUS_THOUGHTS;
  const understandOpen = reflectSheet === FOCUS_UNDERSTAND;

  /**
   * Where a reflect sheet lives — `null` is the step with none open.
   *
   * `withToken` twice, and the pathname NAMED rather than inherited — both
   * are `setSheetOpen`'s lessons above, and the second one was measured:
   * `navigate({ search })` keeps whatever pathname is current when the
   * navigation is processed, which is not always the step on screen.
   */
  const reflectTo = React.useCallback((which: ReflectSheet | null) => ({
    pathname: `/session/${encodeURIComponent(id)}/${state.step}`,
    /* Every token rewritten on every call, so opening one always closes the
       others and there is no combination of taps that can leave two on the
       address. `withToken` returns a leading `?`, which the next call has to
       be handed without — hence the strip. */
    search: REFLECT_SHEETS.reduce(
      (acc, token) => withToken(acc.replace(/^\?/, ''), token, which === token),
      searchParams.toString(),
    ),
  }), [searchParams, id, state.step]);

  /**
   * ── THE FEELINGS SHEET'S LEVELS ARE HISTORY TOO — D5, Ben 2026-11-30 ─────
   * Back inside the drill-down goes up one level, the same as its back row.
   * So each level is an entry, and the path is in the ENTRY (`drill`) rather
   * than in the address: `?focus-feelings` stays the valueless mode token it
   * has always been, and a reload still lands on the level it left.
   */
  const feelingsPath = drillOf(location.state);

  /**
   * Open one reflect sheet, or close the one that is open. `null` closes.
   *
   * PUSH TO OPEN, GO BACK TO CLOSE — L16. Closing used to REPLACE, "so closing
   * does not leave an entry somebody has to walk back through twice" — and
   * that is exactly what the replace did: it left the sheet's entry behind
   * showing the step, so the next Back did nothing, and every feeling picked
   * added one more. Measured on `main`, `docs/plans/back-gesture.md`.
   *
   * THE FEELINGS SHEET CLOSES ITS LEVELS WITH IT: from the third level that is
   * three entries — the sheet and the two levels drilled into.
   */
  const setReflectSheet = React.useCallback((which: ReflectSheet | null) => {
    if (which !== null) {
      layers.open(reflectTo(which));
      return;
    }
    layers.close(
      reflectTo(null),
      reflectSheet === FOCUS_FEELINGS ? feelingsPath.length + 1 : 1,
    );
  }, [layers, reflectTo, reflectSheet, feelingsPath.length]);

  /** One level down is a push; up — by the back row or by *another* — goes back. */
  const changeFeelingsPath = React.useCallback((next: readonly string[]) => {
    const to = reflectTo(FOCUS_FEELINGS);
    if (next.length > feelingsPath.length) {
      layers.open(to, { drill: next });
      return;
    }
    layers.close(to, feelingsPath.length - next.length, {
      layers: layersOf(location.state),
      drill: next,
    });
  }, [layers, reflectTo, feelingsPath.length, location.state]);

  /**
   * ── THE TWO DIALOGS ARE LAYERS, SO THEY ARE ENTRIES — L16 ───────────────
   * *Session schließen?* and *Reflexion abschließen* were React state, so Back under
   * an open dialog moved the STEP and left the dialog standing over whatever
   * it landed on. Now each is a push with its name in the entry: Back closes
   * it and nothing else, and its own Cancel is the same step back.
   */
  const dialog = dialogOf(location.state);
  const closing = dialog === DIALOG_CLOSE;
  const confirmingIncomplete = dialog === DIALOG_INCOMPLETE;
  const here = {
    pathname: `/session/${encodeURIComponent(id)}/${state.step}`,
    search: location.search,
  };
  const openDialog = (name: string) => layers.open(here, { dialog: name });
  const closeDialog = () => layers.close(here);

  /**
   * VOICE IS THE DEFAULT — Ben, 2026-09-23.
   *
   * It was `text` for as long as text was the only mode that could be saved.
   * F.6 ended that: a spoken reflection is written statement by statement as
   * it is spoken, so the mode the segmented control lands on is now a question
   * about which answer the product WANTS rather than which one works. Speaking
   * is the one it wants — it is the shorter path on a phone, and the exercise
   * has just spent ninety seconds asking the person to be somewhere other than
   * in a text box.
   */
  const [reflectMode, setReflectMode] = React.useState<ReflectMode>('voice');
  /* Whether the transcript editor holds any words — F.6. It owns the
     statements, so the step has to be told. */
  const [spokenWords, setSpokenWords] = React.useState(false);
  /* AND THE WORDS THEMSELVES — 2026-10-16. The reflect step's filled state
     shows what was captured as one block whichever mode produced it, and in
     voice mode the step holds no copy of the transcript. `VoiceTranscript`
     joins it with the same `joinStatements` that builds `reflections.body`,
     so the screen and the diary cannot disagree. */
  const [spokenText, setSpokenText] = React.useState('');
  const [answer, setAnswer] = React.useState('');
  const [listened, setListened] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  /* `track` stays on `data` and is read by the `audio` memo above rather than
     destructured here: a card exercise's one file is the only thing that uses
     it, and the step is given one shape for both kinds. */
  const { row, exercise, card } = data;

  /* A session that has ENDED is history, not a run. The diary is where it
     lives, and that screen already knows how to draw it. */
  if (row.status !== 'started') {
    return <Navigate to={`/diary/${encodeURIComponent(row.id)}`} replace />;
  }

  /* An unreachable step never renders. The effect above deliberately does not
     navigate — a redirect during an effect races the render it was trying to
     prevent — so the guard is here, where `<Navigate>` replaces the frame
     instead of painting the wrong step first. */
  if (stepTransition(state, urlStep) === 'refuse') {
    return <Navigate to={`/session/${encodeURIComponent(id)}/${state.step}`} replace />;
  }

  /* THE MODE TRAVELS WITH THE STEP. `navigate` drops the search string unless
     it is given one, so without this the switch would be forgotten by the
     first Continue — and the token is the only place the mode lives. The
     listen step rewrites the search on arrival and rebuilds it from
     `location.search`, so what is put here survives that. */
  /**
   * ── ENTERING A STEP NAMES ITS PHASE ───────────────────────────────────────
   * The mode is a column, so there is nothing in the query to carry — except
   * for one step. `select` OPENS WITH ITS WALK: the sheet is its first phase,
   * and the navigation that enters it says so.
   *
   * IT WAS AN EFFECT IN THE STEP FIRST, and three versions of that effect were
   * wrong in three different ways — all found by the walk, none by review. A
   * search-only `navigate` from inside the arriving component replaced the
   * entry BEFORE it, so the address became `/intro?focus`. A `useRef` guard
   * came back false after a reload, so the X could not close the sheet. And a
   * cold-arrival test could not tell a reload from a fresh arrival, because
   * both reach this step with no phase and no card.
   *
   * Naming the phase in the navigation removes all three: the address is right
   * from the first frame, a reload obeys whatever it says, and closing the
   * sheet is the only thing that takes the token off.
   *
   * ONLY WHILE NOTHING IS CHOSEN. Coming back from Hören lands on the grid
   * with the chosen picture marked — re-opening the walk there would be the
   * product insisting you look again at five cards you have already decided
   * between.
   *
   * ── TWO ENTRIES, THE GRID AND THEN THE WALK — D2, Ben 2026-11-30 ─────────
   * It was one entry, `/select?focus`, so that no entry sat "between the
   * person and Einsteigen". Ben reversed that: Back from the walk closes the
   * walk and lands on the grid, as Back from every other sheet does (L16).
   * So the grid is pushed, and the walk is pushed over it once that push has
   * LANDED — a data-router navigation cancels one still pending, and the grid
   * entry would vanish under the second. Still named in the navigation, not
   * opened from an effect in the step, for all three reasons above.
   */
  const go = (step: StepId) => {
    const pathname = `/session/${encodeURIComponent(id)}/${step}`;
    if (step !== 'select' || card !== null) {
      void navigate({ pathname, search: '' });
      return;
    }
    void Promise.resolve(navigate({ pathname, search: '' })).then(() => navigate(
      { pathname, search: `?${SHEET_OPEN}` },
      { state: layerAbove(null) },
    ));
  };

  /* `steps` IS the run, so `activeSteps(skipped)` is no longer computed here:
     it returned exactly this list, from the same derivation, one indirection
     later. One name for one thing. */
  const stepAfter = (step: StepId) => steps[steps.indexOf(step) + 1] ?? null;
  const stepBefore = (step: StepId) => steps[steps.indexOf(step) - 1] ?? null;

  function advance() {
    const next = stepAfter(state.step);
    if (next === null) return;

    /* THE ANSWERS ARE WRITTEN ON THE WAY OUT OF `intro`, not as each control
       moves: one request instead of four on a screen whose whole job is two
       taps. Not awaited, because the navigation must not wait on a round trip
       — but it does throw, so a failure surfaces in the console rather than as
       a silently wrong answer in the row. */
    /* WHICH RUN THIS IS, on the way out of Einsteigen — the same timing as the
       two listening answers below and for the same reason. Not awaited, but it
       does throw, so a failure surfaces in the console rather than as a row
       that computes a different run from the one on screen. */
    if (state.step === 'intro' && asksForCards && digitalCards !== data.row.digitalCards) {
      void saveDigitalCards(id, digitalCards);
    }

    /* HOW LONG THIS RUN IS, on the same way out and for the same reason —
       one write, whether or not the slider moved: the question was put, and
       2:00 left alone is an answer (`saveLength`). */
    if (state.step === 'intro' && variableLength) {
      void saveLength(id, lengthSeconds);
    }

    if (state.step === 'intro' && asksHowToListen) {
      /* NULL WHERE THE QUESTION WAS NOT PUT. `sessions.posture` is documented
         as the answer "AS ASKED on the Einsteigen step", and the Klangreise
         no longer asks — so writing the default would be the row claiming an
         answer nobody gave, and `missing_cuts` would read it as demand for a
         posture-specific recording that nothing has asked for. */
      void saveListeningAnswers(id, asksPostureQuestion ? posture : null, ending);
    }

    go(next);
  }

  /**
   * *Weiter zum Reflektieren* — from the row or from the sheet's foot.
   *
   * The play time is the clock's: first own note to now, pauses included
   * (Ben). Written with the mode as it stands; not awaited, like the intro's
   * answers — the navigation must not wait on a round trip, and a failure is
   * thrown to the console rather than swallowed.
   */
  function finishPlay() {
    void savePlay(id, playMode, playSeconds(playClock, performance.now())).catch((thrown: unknown) => {
      console.error('[musie] could not save the play:', thrown);
    });
    advance();
  }

  function retreat() {
    const previous = stepBefore(state.step);
    if (previous !== null) go(previous);
  }

  /**
   * „Weiter" on the intro of a run started from a PRINTED CARD — 2026-11-23.
   *
   * The goal first, awaited: the database picks the card's piece from the
   * goal at the moment the card is written (`sessions_card_plays()`), so the
   * order is the whole of D11.
   *
   * After a DECK card the card is written here and the scan step is done with
   * it (D2): the row goes to `listen` BEFORE the screen does, and the session
   * screen re-reads and then follows (`onJump`, and `Session`'s note on why
   * the run cannot navigate there itself). Not `advance()` twice: that would
   * show the scan step on the way.
   *
   * A card that will not write (a hand-edited address) falls back to the
   * ordinary way on, the scan step, where the card can be named in Musie.
   */
  async function leaveIntro() {
    const goalChanged = asksGoal && goal !== null && goal !== data.row.goalId;
    if (!goalChanged && !deckStart) {
      advance();
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      if (goalChanged) await saveGoal(id, goal);
      if (deckStart && deckCode !== null) {
        const outcome = await scanCardInto(id, deckCode, locale);
        if (outcome.kind === 'applied') {
          await saveStep(id, 'listen');
          onJump('listen');
          return;
        }
        console.error(`[musie] the scanned card ${deckCode} could not be written: ${outcome.kind}`);
      }
      advance();
    } catch (thrown: unknown) {
      console.error('[musie] could not leave the intro:', thrown);
      advance();
    } finally {
      setBusy(false);
    }
  }

  /**
   * A CODE, AND THE CARD IT NAMES — E.1, and the end of the simulated draw.
   *
   * This used to pick one of the nine at random and write it. It now takes
   * what the person typed (or what the deep link held for them) and resolves
   * the card they are actually holding. The write is unchanged: `card_id` and
   * `track_id` together, through `scanCardInto`, which is the same function
   * `/s/:code` calls — so a typed code and a scanned one cannot end up meaning
   * two different things.
   *
   * THREE OUTCOMES, AND ONLY ONE OF THEM IS AN ERROR. A code that is not a
   * code, and a code no card carries, are answers: they go to the field, which
   * says them next to what was typed. A THROW is the query failing, and it
   * gets the third sentence plus the console — it is not the person's typing
   * that was wrong.
   *
   * ── A CARD THAT LANDS MOVES THE PERSON ON — Ben, 2026-09-24 ─────────────
   * It used to write the card and stay, so the step redrew itself as "your
   * card is MC-08" with Continue underneath: a screen whose only content was
   * the answer to a question already asked, and a tap to leave it. Naming the
   * card IS finishing this step, so finishing it is what naming the card now
   * does.
   *
   * `advance()` rather than `go('listen')`, so this asks the run which step
   * comes next instead of knowing — the same call Continue made, from the same
   * place in the same state.
   *
   * THE RE-READ FIRST. `onRescan` is what fetches the card and the track the
   * next step is about to play; navigating without it would land on `listen`
   * with `track` still null and the step saying there is nothing to play.
   *
   * CHANGING THE CARD IS STILL THERE, one step back: the scan step keeps its
   * drawn-card state and *Scan a different card*, which is what Back from
   * `listen` returns to.
   */
  async function submitCode(scanned: string) {
    if (busy) return;
    setBusy(true);
    setScanError(null);
    try {
      const outcome = await scanCardInto(id, scanned, locale);
      if (outcome.kind === 'applied') {
        onRescan();
        advance();
        return;
      }
      setScanError(
        outcome.kind === 'malformed'
          ? t('session.scan.codeMalformed')
          : t('session.scan.codeUnknown', { code: outcome.code }),
      );
    } catch (thrown: unknown) {
      console.error('[musie] could not record the scan:', thrown);
      setScanError(t('session.scan.codeFailed'));
    } finally {
      setBusy(false);
    }
  }

  /**
   * ── TAKING A CARD WITHOUT SCANNING ONE — `DIGITAL-CARDS.md` section 7.3 ──
   *
   * THE SAME WRITE: `saveCard`, which writes the card and lets the database
   * decide which of its two pieces plays (2026-11-20). What you drew and what
   * it plays are decided by one act, which is `lib/scan.ts`'s argument and is
   * unchanged by how the card was named.
   *
   * `scanCardInto` is NOT reused, and that is the point of it being two lines
   * here: that function decodes a code, and there is no code. Its pure half
   * has nothing to do. So there are two callers of one write rather than two
   * writes — and a digitally chosen card is indistinguishable downstream,
   * which is the property the diary, the reveal and the discovered-music
   * listing all quietly depend on.
   *
   * A PRESS IS NOT INSTANT and does not pretend to be: `busy` disables the
   * grid while the round trip is in flight, a failure stays on the step and
   * says so, and only a success moves on.
   */
  async function pickCard(chosen: Card) {
    if (busy) return;
    setBusy(true);
    setCardError(null);
    try {
      await saveCard(id, chosen.id);
      onRescan();
      advance();
    } catch (thrown: unknown) {
      console.error('[musie] could not take the card:', thrown);
      setCardError(t('session.cards.failed'));
    } finally {
      setBusy(false);
    }
  }

  /**
   * THE ONE-CARD DRAW. Freie Bahn deals on THIS step because its own paper
   * copy deals here — *Ziehe eine zufaellige Karte vom Stapel* is `scan_md`,
   * not `intro_md` (section 9).
   *
   * ── IT REVEALS IN PLACE, AND THE SHEET IS THE STEP AFTER ────────────────
   * The press writes the card and the picture appears ON THE STEP; *Karte
   * ansehen* beside it is what opens the sheet. The first build opened the
   * sheet from the press itself and it did not work, for a reason worth
   * keeping:
   *
   * `onRescan()` bumps the read key, and `useAsync` CLEARS ITS DATA on a key
   * change — deliberately, because stale data under a new key is the worse
   * failure (`lib/useAsync.ts`). So the re-read unmounts `SessionRun` for the
   * length of one round trip, and every piece of its state goes with it,
   * including which sheet was open. The sheet opened and vanished in the same
   * frame. The scan path never met this because a scanned card navigates to
   * the next step immediately.
   *
   * Opening BEFORE the write was the other way out and is worse: a write that
   * then failed would leave somebody looking at a card their session does not
   * have.
   *
   * So the two acts are two presses, which also reads better: drawing a card
   * turns it face up where it lies, and looking at it properly is a thing you
   * then choose to do.
   */
  async function drawCard() {
    const only = hand?.[0];
    if (only === undefined || busy || card !== null) return;
    setBusy(true);
    setCardError(null);
    try {
      await saveCard(id, only.id);
      onRescan();
    } catch (thrown: unknown) {
      console.error('[musie] could not draw the card:', thrown);
      setCardError(t('session.cards.failed'));
    } finally {
      setBusy(false);
    }
  }

  /**
   * *Scan a different card* RESETS THE STEP rather than drawing again.
   *
   * It used to re-roll straight to another card, which made it a shuffle
   * button: you got a card you did not choose, again. Clearing puts the reader
   * back, so the next draw is an act the person takes rather than one that
   * happens to them — which is the whole premise of drawing a card.
   *
   * The TRACK is cleared with it. They were written together because one act
   * decided both, and they are cleared together for the same reason: a session
   * holding a recording with no card would be claiming something it has no
   * reason to play.
   */
  async function clearScan() {
    if (busy) return;
    setBusy(true);
    setScanError(null);
    try {
      await saveCard(id, null);
      onRescan();
    } catch (thrown: unknown) {
      console.error('[musie] could not clear the scan:', thrown);
    } finally {
      setBusy(false);
    }
  }

  /**
   * FINISHING, and the order is the point.
   *
   * The reflection first, then the status. If the write of the answer fails,
   * the session is still running and the person can try again; if the order
   * were reversed, a failed answer would leave a finished session claiming a
   * reflection that was never stored — which is the one thing the diary must
   * never do.
   *
   * A DECLINED ANSWER WRITES NO ROW, and finishes anyway. `reflections.body`
   * is not null, so "nothing to say" can only be expressed as the absence of a
   * row; the diary already renders that as an entry with no answer.
   */
  /**
   * `skip` is *Skip reflection* — a FINISH WITH NO ROW, not a mode.
   *
   * An explicit argument rather than a flag in state, because the two have to
   * be decided in the same tick: a `setDeclined(true)` followed by `finish()`
   * would read the state from the render that has not happened yet and write
   * an empty reflection.
   */
  async function finish(skip = false) {
    if (busy) return;
    setBusy(true);
    try {
      /* VOICE HAS ALREADY WRITTEN ITSELF — F.6.
       
         A spoken reflection is persisted as it is spoken, statement by
         statement, and `reflections.body` is assembled from those rows on
         every write. Calling `saveReflection` here would upsert the same row
         with `answer` — the TYPED box's text, which in voice mode is empty —
         and replace a finished transcript with nothing at the last possible
         moment. The row exists and is correct before Finish is ever pressed. */
      if (!skip && reflectMode !== 'voice') {
        await saveReflection(id, reflectMode, answer.trim());
      }
      /* ── THE SCALE IS NOT WRITTEN HERE ANY MORE — 2026-10-16 ───────────
         `saveFeelingChange` used to run in this block, with its own catch so
         one optional field could never cost the session. The question moved
         to /diary's confirmation toast: by then the session is over, and
         "how was that?" is a question about something finished rather than a
         seventh thing to do on the step before it.

         THE WHOLE PARAGRAPH OF CARE THAT STOOD HERE STILL APPLIES, just on
         the other side — Diary.tsx writes it, on its own, and a failure there
         costs the answer and nothing else. The column is untouched; the
         session simply finishes with it null until somebody answers.

         WHICH SESSION the toast writes against rides below, in the route
         state that already triggers it. */
      const at = new Date().toISOString();
      await endSession(id, 'finished', at);
      if (analyticsReady()) {
        /* `music_mode` — PRD A6: which of a card's two pieces this run
           played, so relaxation and activation can be compared. Null for an
           exercise that draws no card, and that is the honest value. */
        posthog.capture('session_completed', {
          exercise_kind: exercise.kind,
          music_mode: data.row.musicMode,
        });
      }
      posthogLog.sessionCompleted(exercise.kind);
      dispatch({ type: 'FINISH', at });
      /* THE LIST, not the entry. Ben, 2026-09-20: finishing hands you your
         diary rather than one page of it — and the list now leads with the
         session you just finished, so nothing is lost by landing a level up.

         `sessionSaved` is what /diary's confirmation toast keys on (2026-09-26).
         ROUTE STATE rather than a query string or a flag in a store, and that
         choice is what makes "no toast when you arrive through the nav" free:
         nothing else in the app sets it, so the diary has no rule to enforce.
         /diary clears it out of the history entry on arrival, so a reload does
         not re-confirm a session finished an hour ago.

         ── AND ONLY WHEN THERE IS A REFLECTION TO FIND — 2026-09-29 ────────
         The toast said "Im Tagebuch findest du einen Eintrag für jede beendete
         Übung", which was true after ANY session, so it was shown on both ways
         out of one. Ben's new wording names the REFLECTION — "Deine Reflexion
         findest du im neuesten Tagebucheintrag" — and that is a promise about
         a specific thing being there.

         `skip` is *Überspringen* on the reflect step: the session finishes and
         no reflection is written. Confirming one anyway would send somebody to
         an entry to look for something they had just declined to write. So the
         flag rides on `!skip`, and `close()` below drops it entirely. */
      navigate('/diary', {
        replace: true,
        /* `sessionId` RIDES ALONG — 2026-10-16. The toast asks the mood
           question now, and it has to write the answer against THIS session.
           "The newest row" would be wrong the moment two tabs are open, and
           it is the kind of wrong that shows up in somebody else's diary
           rather than in a test. */
        state: skip ? undefined : { sessionSaved: true, sessionId: id },
      });
    } catch (thrown: unknown) {
      console.error('[musie] could not finish the session:', thrown);
      setBusy(false);
    }
  }

  async function close() {
    if (busy) return;
    setBusy(true);
    try {
      const at = new Date().toISOString();
      await endSession(id, 'abandoned', at);
      if (analyticsReady()) posthog.capture('session_abandoned');
      dispatch({ type: 'CANCEL', at });
      /* THE LIST, exactly as finishing does. Both ways out of a session end in
         the same place, and the diary leads with the one you just left.

         ── NO `sessionSaved` HERE ANY MORE — 2026-09-29 ───────────────────
         It carried the flag from 2026-09-26, on Ben's call that closing early
         writes an entry just as finishing does, which is what the confirmation
         then promised.

         Ben's new wording promises something narrower: that a REFLECTION is in
         the latest entry. An abandoned session has none — that is what
         abandoning it means — so the sentence would be false on exactly this
         path. The flag goes rather than the sentence.

         This also settles the clash logged in OPEN-QUESTIONS.md, which was
         that 'für jede BEENDETE Übung' sat above an entry badged 'Nicht
         beendet'. There is no adjective left to contradict, and no toast on
         this path to contradict it with. */
      navigate('/diary', { replace: true });
    } catch (thrown: unknown) {
      console.error('[musie] could not close the session:', thrown);
      setBusy(false);
    }
  }

  /**
   * THE WAY OUT OF WHICHEVER STEP IS SHOWING.
   *
   * Back is FIRST in the DOM and the stylesheet pushes it to the leading edge:
   * it is navigation, not an alternative to going on. The forward action is
   * last, so tab order matches the screen (L6).
   *
   * Back on the FIRST step leaves the session rather than moving in it —
   * there is no step behind intro. The session stays running and the drawer
   * offers it back; closing it properly is the control in the context box.
   */
  const backwards = stepBefore(state.step);
  /* The arrow is Ben's, 2026-11-16 (Figma *Exercise pages*): Back says which
     way it goes, the same on every step. */
  const back = backwards === null
    ? <Button variant="ghost" leadingIcon={ArrowLeft} render={<Link to="/exercises" />}>{t('common.back')}</Button>
    : <Button variant="ghost" leadingIcon={ArrowLeft} onClick={retreat}>{t('common.back')}</Button>;

  /* The count the deal label quotes. A string, because `translate` fills slots
     from `Record<string, string | undefined>` and a number would be a silent
     `undefined` leaving `{count}` on a button. */
  const count = String(dealt ?? 0);

  let actions: React.ReactNode = null;
  if (state.step === 'intro') {
    /* ── EINSTEIGEN'S FORWARD ACTION IS ONLY A WAY ON ──────────────────────
       Ben, 2026-10-14: *"der Button im /intro?digitalcards Schritt hat nur das
       Label bekommen aber macht nichts weiter als den user weiter bringen."*

       It used to deal, open a sheet, or write a card depending on the
       exercise — one control doing three jobs, which is the same mess one step
       below it had. The label still says what pressing it leads to, and the
       next step does the work. */
    actions = (
      <>
        {back}
        <Button
          loading={busy}
          loadingLabel={t('content.loading')}
          onClick={() => { void leaveIntro(); }}
        >
          {!digital
            ? t('common.continue')
            : (dealt === 1 ? t('session.intro.drawRandom') : t('session.intro.deal', { count }))}
        </Button>
      </>
    );
  } else if (state.step === 'view') {
    /* ── ANSEHEN · BACK, AND ON ────────────────────────────────────────────
       The card is drawn by the step itself, so there is nothing to press for
       it. *Weiter* waits while the write is in flight — a step that offered a
       way on before it had a card would carry somebody to a listen step with
       nothing to play. */
    actions = (
      <>
        {back}
        <Button
          loading={busy || card === null}
          loadingLabel={t('content.loading')}
          onClick={advance}
        >
          {t('common.continue')}
        </Button>
      </>
    );
  } else if (state.step === 'select') {
    /* ── AUSWÄHLEN · THE GRID IS THE ACTION ────────────────────────────────
       Pressing a picture writes the card and moves the step on by itself, so
       while nothing is chosen the row is Back alone: a Continue beside the
       grid would be a second way to do what the grid already does.

       *Weiter* appears only for somebody who walked BACK into this step and
       whose card is therefore already on the row. */
    actions = (
      <>
        {back}
        {/* A WAY BACK INTO THE WALK. The sheet opens on arrival and collapses
            onto the grid; without this, closing it early — or coming back from
            Hören — would leave the five pictures unreachable. */}
        <Button variant="secondary" onClick={openSheet}>
          {t('session.select.lookAgain')}
        </Button>
        {card !== null && <Button onClick={advance}>{t('common.continue')}</Button>}
      </>
    );
  } else if (state.step === 'scan') {
    actions = (
      <>
        {back}
        {card !== null && (
          <>
            <Button variant="secondary" onClick={() => void clearScan()}>
              {t('session.scan.again')}
            </Button>
            <Button onClick={advance}>{t('common.continue')}</Button>
          </>
        )}
      </>
    );
  } else if (state.step === 'play') {
    /* MUSIZIEREN · BACK, THE INSTRUMENT, AND — ONCE THE TIMER IS PAUSED OR
       DONE — THE WAY ON. The button that opens the instrument stays the
       filled primary throughout (Ben, 2026-11-09): before the first note it
       says the exercise's own `play_cta` („Zur Harfe“), once the person has
       started it says *Weiterspielen*. *Weiter zum Reflektieren* stands
       beside it as the secondary. */
    /* ── AND SINCE 2026-11-30, THE FOCUS SHEET'S RULES ─────────────────────
       Mirroring the listen overview (Ben's comments on Figma 375:9175): once
       the person has played, „Bereit zum Reflektieren?“ is offered as the
       SECONDARY while the timer runs — the gate is soft — and at 0:00 it
       takes the primary, with *Weiterspielen* stepping down beside it. */
    const started = playClock.phase !== 'unstarted';
    const done = playClock.phase === 'expired';
    const reflect = (
      <Button variant={done ? 'primary' : 'secondary'} onClick={finishPlay}>
        {t('session.focus.reflect')}
      </Button>
    );
    actions = (
      <>
        {back}
        {started && !done && reflect}
        <Button
          variant={done ? 'secondary' : 'primary'}
          onClick={() => openPlaySheet(navigate, location.search, location.state)}
        >
          {started ? t('session.play.keepPlaying') : (instrument?.playCta ?? '')}
        </Button>
        {done && reflect}
      </>
    );
  } else if (state.step === 'listen') {
    /* ONE FILLED PRIMARY, AND IT MOVES WHEN THE GATE OPENS. Until the step is
       satisfied, listening is the only thing to do and the transport holds the
       filled treatment; at the threshold the CTA takes it. An exercise with no
       recording cannot be listened to, so the gate it would never pass is not
       applied — the step says why there is nothing to play instead of becoming
       a dead end. */
    /* BACK ALONE, because the listen step owns its own row — see
       `SessionListen`'s `onAdvance`. The transport, the details detour and
       *Start reflection* are three things you can do with one recording and
       the prototype groups them together; splitting them across two rows made
       the transport read as content and the CTA as chrome.

       AND BACK GOES WITH THEM. `WizardPanel` renders `actions` after its
       children, and this step's children are three full-height views — so
       Back sat at the foot of the third one, two screens below the step it
       leaves. The panel gets no row here at all. */
    actions = null;
  } else {
    /* ── ONE WAY OUT (Ben, 2026-10-09) ────────────────────────────────────
       This row carried TWO exits — *Skip reflection* beside *Finish session* —
       and the step carried a third, the ghost *Close this session* below the
       panel. Three doors out of one step, which is what user testing reported
       and what the board still lists as open. The ghost is hidden on this step
       now and skip is gone; what is left is one button that names where the
       session goes.

       IT IS NEVER DISABLED, and that is the change that needed a dialog. The
       old primary was disabled until `hasAnswered`, which stops somebody
       without telling them anything — the control that knows what is missing
       says nothing, and the one asking has no way to ask. Now the press is
       always accepted and the answer comes back as a sentence.

       WHAT COUNTS AS COMPLETE is the written answer AND the scale. Either one
       open opens the dialog; the dialog's second button saves anyway, so this
       is a speed bump rather than a gate. */
    /* ── WHAT COMPLETE MEANS NOW — 2026-10-16 ─────────────────────────
       Feelings AND thoughts. The mood scale used to be half of it and has
       moved to /diary, so it is no longer this step's business whether it
       was answered.

       GHOST UNTIL BOTH, filled primary once both are there — Ben. It is
       still NEVER DISABLED, which is the 2026-10-09 rule and the reason the
       dialog exists: a control that knows what is missing should say so, not
       go grey. */
    const hasFeelings = feelings.feelings.length > 0;
    const hasThoughts = hasAnswered(reflectMode, answer, spokenWords);
    const complete = hasFeelings && hasThoughts;
    actions = (
      <>
        {back}
        <Button
          variant={complete ? 'primary' : 'ghost'}
          loading={busy}
          loadingLabel={t('content.loading')}
          onClick={() => {
            if (complete) void finish();
            else openDialog(DIALOG_INCOMPLETE);
          }}
        >
          {t('reflect.save')}
        </Button>
      </>
    );
  }

  return (
    <div className="musie-session">
      <WizardPanel
        /* THE WHOLE CARD — Ben, 2026-11-16: the stepper in the header, the
           divider, and below it the step's Intro, Content and Actions, spaced
           by the panel. It was a framed ContentBox holding a WizardPanel; the
           panel draws that box itself now. */
        headingLevel={1}
        headlineStep="heading-sm"
        /* THE NAME LEFT THE HEADER — Ben, 2026-11-16 (Figma *Exercise pages*).
           It is CONTEXT, not an announcement, and it now sits in the footer
           under the box with the session's start date. HIDDEN, NOT REMOVED:
           it is still the page's h1 and the box's accessible name, which is
           what `headlineHidden` is for (§7.9). */
        headlineHidden
        headline={exercise.name}
        stepper={
            <InteractiveWizard
              label={t('session.wizardLabel')}
              /* THE RUN'S OWN STEPS, not all four — so a listening exercise
                 draws three markers rather than four with one crossed out.
                 `skipped` is still passed, and is empty for every kind whose
                 run is the full list; the design system's fifth wizard state
                 is untouched and is what a future kind with a genuine gap
                 would use. */
              /* THE SECOND STEP IS RENAMED, NOT REPLACED — the id, the
                 reachability rule and `sessions.step` are untouched; only what
                 the rail calls it changes, and only while nothing is scanned.
                 See `DIGITAL_STEP_LABEL`. */
              steps={steps.map((step) => ({
                id: step,
                label: t(stepMessageKey(step)),
                icon: STEP_ICON[step],
              }))}
              current={state.step}
              /* AFTER A DECK CARD THE SCAN IS ALREADY DONE (Ben, 2026-11-24):
                 the card is in the person's hand, so the rail checks
                 „Scannen“ off while they are still on the intro. Display
                 only — the card is written on „Weiter“ (D11), and pressing
                 the checked step does what „Weiter“ does. */
              completed={deckStart && state.step === 'intro'
                ? [...state.completed, 'scan']
                : [...state.completed]}
              skipped={skipped}
              /* The rail proposes; the URL disposes. Navigating rather than
                 dispatching keeps one path into a step, so a rail tap and a
                 pasted URL behave identically. */
              onStepChange={(next) => {
                if (deckStart && state.step === 'intro' && next !== 'intro') {
                  void leaveIntro();
                  return;
                }
                go(next as StepId);
              }}
            />
        }
        actions={actions}
      >
        {/* THE ACTION ROW IS `WizardPanel`'s, and it is filled from out here.
            The step components render their own body and nothing else: a step
            that drew its own row would be emitting `.musy-wizard__actions`
            from `apps/web`, which is the app reaching into a component's
            geometry (CLAUDE.md rule 1, 10-layout.md L7).

            It also puts every way OUT of a step in one place, which is where
            the rules about them live — the gate, the answer, and the fact that
            Back from the first step leaves the session rather than moving in
            it. */}
          {state.step === 'intro' && (
            <SessionIntro
              exercise={exercise}
              /* The length of what is about to play, for the `{minutes}` the
                 intro copy quotes. From the resolved cut rather than from the
                 exercise, because a re-recording changes it. */
              durationSeconds={variableLength ? lengthSeconds : introDuration}
              /* Undefined where the question is not put, which is how the step
                 knows there is no question rather than no answer — now per
                 question rather than for both at once. */
              posture={asksPostureQuestion ? posture : undefined}
              ending={asksHowToListen ? ending : undefined}
              onPostureChange={setPosture}
              onEndingChange={setEnding}
              /* ── THE CARDS SWITCH ──────────────────────────────────────
                 Undefined where there is no object to be without, which is
                 the same distinction the two questions above draw. The answer
                 is the NEGATIVE of the mode: the switch says *the cards are in
                 front of me*, because the paper deck is the experience being
                 pushed and the default has to be the one nobody has to find.

                 IT WAS `?digitalcards` IN THE URL UNTIL 2026-10-14, flipped by
                 a `replace` navigation so Back would undo it. That stopped
                 being possible when the mode became `sessions.digital_cards`:
                 the reachability rule computes from the run's step list, so a
                 session resumed from the drawer has to be able to READ which
                 list it has, and a token that only exists while the tab does
                 cannot tell it. Local state now, written on the way out of
                 this step by `advance`, which is the same timing the two
                 listening answers have. */
              /* NOT after a deck card (D23): the card is already chosen, so
                 the switch and the sentence about the stack do not apply. */
              cardsPresent={asksForCards && !deckStart ? !digitalCards : undefined}
              /* LOCAL, so the rail relabels under the thumb rather than after
                 a round trip. */
              onCardsPresentChange={(present) => setDigitalCards(!present)}
              /* „Was brauchst du gerade?" — printed-card runs only. Undefined
                 where the question is not put, like the questions above. */
              goal={asksGoal ? (goal ?? offeredGoals[0]?.id) : undefined}
              goals={asksGoal ? offeredGoals : undefined}
              onGoalChange={setGoal}
              /* The deck card's picture where the exercise's would stand, and
                 the intro without the stack (D2, D23). */
              scannedCard={deckStart ? (scannedCard ?? undefined) : undefined}
              leadOnly={deckStart}
              instrumentSettings={instrument === null ? undefined : {
                mode: playMode,
                onModeChange: setPlayMode,
                vibration: vibrationOn,
                onVibrationChange: setVibrationOn,
                canVibrate,
                motion: motion.permission,
                motionWanted,
                onMotionWantedChange: changeMotionWanted,
              }}
              /* How long this run is — the last setting, card and instrument
                 exercises only. The `{minutes}` above follows it. */
              length={variableLength ? { seconds: lengthSeconds, onChange: changeLength } : undefined}
            />
          )}

          {state.step === 'play' && instrument !== null && (
            <SessionPlay
              exercise={exercise}
              instrument={instrument}
              mode={playMode}
              vibration={vibrationOn}
              motion={motionWanted}
              clock={playClock}
              onClock={setPlayClock}
              timerSeconds={gateSeconds}
              onAdvance={finishPlay}
            />
          )}

          {state.step === 'view' && hand !== null && (
            <SessionView
              card={card}
              hand={hand}
              drawing={busy}
              error={cardError}
              /* The step draws; this is the write it asks for. */
              onDraw={() => void drawCard()}
              sheetOpen={sheetOpen}
              onSheetOpenChange={setSheetOpen}
            />
          )}

          {state.step === 'select' && hand !== null && (
            <SessionSelect
              hand={hand}
              card={card}
              choosing={busy}
              error={cardError}
              onPick={(chosen) => void pickCard(chosen)}
              sheetOpen={sheetOpen}
              onSheetOpenChange={setSheetOpen}
              sheetOrigin={sheetOrigin.current}
            />
          )}

          {state.step === 'scan' && (
            <SessionScan
              exercise={exercise}
              card={card}
              scanning={busy}
              codeError={scanError}
              onSubmitCode={(scanned) => void submitCode(scanned)}
            />
          )}

          {state.step === 'listen' && (
            <SessionListen
              exercise={exercise}
              /* No paper card in this run: the step drops the infographic that
                 teaches the deck and draws the chosen card on the focus sheet
                 instead. One flag, because the two are the same fact. */
              digital={digital}
              audio={audio}
              sessionId={id}
              card={card}
              listened={listened}
              onListened={() => setListened(true)}
              onAdvance={advance}
              back={back}
              question={question}
              /* The chosen length, where there was a choice: the step's
                 minimum, and how often the piece repeats to fill it. */
              lengthSeconds={variableLength ? lengthSeconds : null}
            />
          )}

          {state.step === 'reflect' && (
            <SessionReflect
              feelings={feelings.feelings}
              onAddFeeling={() => setReflectSheet(FOCUS_FEELINGS)}
              onRemoveFeeling={(feelingId) => { void feelings.remove(feelingId); }}
              /* THE CAPTURED THOUGHTS, AS ONE BLOCK. In voice mode the step
                 has no copy of the transcript — `VoiceTranscript` owns the
                 statements and writes them itself — so what the filled state
                 can honestly show is that there ARE words, which is what
                 `spokenWords` reports. The typed answer is shown as typed. */
              thoughts={reflectMode === 'voice' ? spokenText : answer}
              onEditThoughts={() => setReflectSheet(FOCUS_THOUGHTS)}
              onUnderstand={() => setReflectSheet(FOCUS_UNDERSTAND)}
            />
          )}
      </WizardPanel>


      {/* THE WAY OUT THAT IS NOT FINISHING.
          While a session runs the nav drawer offers nothing else, so without
          this the only exit would be to complete the run. Quiet and below the
          panel: it is not what this screen is for, but it has to be reachable.

          It used to live in a "This session" box beside the panel. That box is
          gone (Ben, 2026-09-20) — the rail already says which step you are on
          and the panel header already names the exercise, so it restated the
          screen rather than adding to it. */}
      {/* ── EVERY STEP BUT REFLECT (Ben, 2026-10-09) ───────────────────────
          /reflect used to carry THREE exits at once — skip, finish, and this
          ghost — which user testing found and the board records as still open
          after two doors were added elsewhere. Reflect now has exactly one way
          out, and it is the filled button that saves; a quiet third door
          beside it is the ambiguity that was being complained about.

          IT STAYS ON THE OTHER THREE. On intro, scan and listen nothing else
          ends a run from inside it, and the drawer is a tap further away. The
          board's own reading: "session exit is done three ways over, one act…
          nothing on this board asks for more" — so this removes a door rather
          than adding one. */}
      {/* ── THE FOOTER — Ben, 2026-11-16 (Figma *Exercise pages*) ───────────
          The exit shrank to the quiet `min` rung with an ×, and beside it the
          exercise's name and the day the session started, which is where the
          name went when it left the box header. The name and date are on
          EVERY step, reflect included; only the exit keeps its reflect rule
          above. One catalogue string joins them, so the comma is copy. */}
      <div className="musie-session__foot">
        {state.step !== 'reflect' && (
          <Button variant="ghost" size="min" leadingIcon={X} onClick={() => openDialog(DIALOG_CLOSE)}>
            {t('session.close')}
          </Button>
        )}
        <p className="musie-session__context">
          {t('session.context', {
            exercise: exercise.name,
            date: formatShortDate(data.row.startedAt, locale),
          })}
        </p>
      </div>

      {closing && (
        <Lightbox
          open
          title={t('session.close.title')}
          closeLabel={t('common.closeLabel')}
          onOpenChange={(next) => {
            if (!next) closeDialog();
          }}
        >
          <ContentBox
            headingLevel={3}
            headlineHidden
            headline={t('session.close.title')}
            text={t('session.close.text')}
          >
            {/* L6's action row: the likely action outermost, and the other one
                first in the DOM so tab order matches the screen. Closing is
                destructive-ish and reversible only by starting again, so it is
                `secondary` rather than the filled primary — carrying on is
                what most people who opened this by accident want. */}
            <ButtonGroup align="end">
              <Button variant="ghost" onClick={closeDialog}>
                {t('common.cancel')}
              </Button>
              <Button
                variant="secondary"
                loading={busy}
                loadingLabel={t('content.loading')}
                onClick={() => void close()}
              >
                {t('session.close.confirm')}
              </Button>
            </ButtonGroup>
          </ContentBox>
        </Lightbox>
      )}

      {/* ── SOMETHING IS STILL OPEN, AND THE PRESS SAYS SO ──────────────────
          The save button is never disabled (see the action row), so this is
          where "not finished yet" is delivered — as a sentence, at the moment
          somebody asked to leave, rather than as a dead control they have to
          work out for themselves.

          THE PRIMARY GOES BACK TO THE WORK. It is the likely intent of anybody
          who reads the sentence and the only one of the two that is not a
          decision; saving incomplete stays available in the second rank and
          says `unvollständig` out loud, so the diary holds nothing the person
          was not told about.

          ONE SENTENCE, and it argues from what they get rather than from what
          the product wants — `reflect.incomplete.text`. */}
      {/* ── THE TWO REFLECT SHEETS ─────────────────────────────────────
          Mounted beside the panel rather than inside the step, for the same
          reason the card sheet is: `WizardPanel` unmounts a step when the
          rail moves, and a sheet that vanished mid-write would take the
          writing with it. Only on the reflect step — nothing else has them,
          and the tokens mean nothing anywhere else. */}
      {state.step === 'reflect' && (
        <>
          <FeelingsSheet
            open={feelingsOpen}
            onOpenChange={(next) => setReflectSheet(next ? FOCUS_FEELINGS : null)}
            path={feelingsPath}
            onPathChange={changeFeelingsPath}
            held={feelings.feelings}
            onPick={(nodeId) => {
              const path = pathOf(nodeId);
              if (path === null) return Promise.resolve('already-held' as const);
              return feelings.add(path);
            }}
            error={feelings.error}
          />
          <ThoughtsSheet
            open={thoughtsOpen}
            onOpenChange={(next) => setReflectSheet(next ? FOCUS_THOUGHTS : null)}
            sessionId={id}
            exercise={exercise}
            question={question}
            /* ONLY WHERE THERE WAS A PICTURE TO SEE. A paper run was holding
               the card, and a digital run with no card never had one — the
               same condition the listen step draws it under. */
            card={digital && card !== null ? {
              code: card.code,
              imageUrl: card.imageUrl,
              imageAlt: card.imageAlt,
            } : null}
            mode={reflectMode}
            onModeChange={setReflectMode}
            text={answer}
            onTextChange={setAnswer}
            onSpokenWords={setSpokenWords}
            onSpokenText={setSpokenText}
          />
          <UnderstandSheet
            open={understandOpen}
            onOpenChange={(next) => setReflectSheet(next ? FOCUS_UNDERSTAND : null)}
          />
        </>
      )}

      {confirmingIncomplete && (
        <Lightbox
          open
          title={t('reflect.incomplete.title')}
          closeLabel={t('common.closeLabel')}
          onOpenChange={(next) => {
            if (!next) closeDialog();
          }}
        >
          <ContentBox
            headingLevel={3}
            headlineHidden
            headline={t('reflect.incomplete.title')}
            text={t('reflect.incomplete.text')}
          >
            {/* ── THE ROW IS `continue-only` NOW — Ben, 2026-10-16 ──────
                Every control here is a way on from this dialog; none of them
                acts on the page behind it. The variant puts the primary
                bottom right and reverses the stack too, so on a phone the
                primary is the bottom button, above the thumb.

                DOM ORDER IS PRIORITY ORDER and is unchanged — primary,
                secondary, tertiary — because `continue-only` reverses the
                paint and not the markup. `align` is dropped by the variant,
                so the `end` that used to be here is gone rather than
                silently losing. */}
            <ButtonGroup purpose="continue-only">
              {/* ── A DOOR INTO WHAT IS MISSING ────────────────────────────
                  WHEN BOTH ARE MISSING, ONLY THE FEELINGS DOOR IS DRAWN.
                  Feelings is the thing to do first and the cheaper of the
                  two to answer; two primary-looking doors in a three-button
                  column is the overload this whole change removes. The
                  thoughts door is reached the ordinary way once the feelings
                  sheet closes.

                  IT DISMISSES THE DIALOG IN THE SAME ACT, so Escape from the
                  sheet lands on /reflect and not on a dialog underneath. Since
                  the dialog is an entry (L16) that act is a SWAP: the sheet
                  takes the dialog's entry, and Back from it lands on the step. */}
              <Button
                variant="primary"
                onClick={() => layers.swap(reflectTo(
                  feelings.feelings.length === 0 ? FOCUS_FEELINGS : FOCUS_THOUGHTS,
                ))}
              >
                {feelings.feelings.length === 0
                  ? t('reflect.incomplete.goFeelings')
                  : t('reflect.incomplete.goThoughts')}
              </Button>
              <Button
                variant="secondary"
                onClick={closeDialog}
              >
                {t('reflect.incomplete.continue')}
              </Button>
              {/* AND THE WAY OUT STAYS OPEN, in the third rank. It says
                  INCOMPLETE out loud — and note what it no longer covers:
                  the feelings are already written, so this saves the
                  reflection and the status and nothing else.

                  THE DIALOG IS NOT CLOSED FIRST. `finish` replaces this entry
                  with /diary, and a step back in the same press would race it;
                  if the write fails, the dialog stays up with its spinner gone,
                  which is where the person pressed. */}
              <Button
                variant="ghost"
                loading={busy}
                loadingLabel={t('content.loading')}
                onClick={() => void finish(!hasAnswered(reflectMode, answer, spokenWords))}
              >
                {t('reflect.incomplete.save')}
              </Button>
            </ButtonGroup>
          </ContentBox>
        </Lightbox>
      )}
    </div>
  );
}