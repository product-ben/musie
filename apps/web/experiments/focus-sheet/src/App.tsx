/**
 * The page: a step's overview inside the session's own panel, and the NEW
 * focus sheet (`Hoeren.tsx`, Figma page 30) opening from it. The app's
 * immersive Sheet is gone from this experiment (Ben, 2026-11-27).
 *
 * THREE VARIANTS (Ben, 2026-11-30), by path — `variant.ts`:
 *   · bild   Freie Bahn: the real listen step, the card with an effect
 *   · text   Bodyscan: the real listen step, the instruction in the card
 *   · harfe  the harp: the play step's words and buttons, the instrument
 *            full width behind the sheet
 *
 * NO FULLSCREEN SINCE 261130-1149 (Ben, 2026-11-30). Version 261127-1218
 * asked the browser for fullscreen on the press; it stays reachable as a
 * snapshot beside this one.
 *
 * ── THE LISTEN VARIANTS: WHAT IS THE APP'S, AND WHAT IS THIS PAGE'S ──────
 * `SessionListen` is the real step and draws the overview. Its own press is
 * never reached: a capturing click handler on the wrapper takes the tap on
 * the step's transport FIRST, stops it there, and inside that same tap starts
 * this page's own player (iOS grants playback to the gesture) and pushes
 * `?hoeren`. So the step never navigates to `?focus`, and its Sheet never
 * opens. The view counts the minimum on that player; reaching it sets the
 * step's `listened`.
 *
 * ── THE HARP VARIANT ─────────────────────────────────────────────────────
 * The app's play step is its how-to text and the wizard's row („Zur Harfe“);
 * this page draws the same. „Zur Harfe“ unlocks audio inside its click, as
 * the app does, and opens the sheet with the app's real `InstrumentStage`
 * behind it — Musie answers, the harp's default. The clock is the app's
 * instrument clock: it starts with the first own note, the Pause button
 * toggles it, and 0:00 is the minimum met.
 *
 * ── REFLECT, BOTH PLACES (Figma 375:9175) ────────────────────────────────
 * In the sheet: `Hoeren.tsx`. On the overview: once the sheet has been open,
 * „Bereit zum Reflektieren?“ is offered as secondary; once the minimum is met
 * it is primary and the way in is secondary. For the listen variants that
 * button is `SessionListen`'s own, patched in this build (`reflect.ts`).
 *
 * OUT OF THE SHEET. Its X, Escape and the browser's Back all take `?hoeren`
 * off the address. A browser router, so Back is one of the ways out.
 */
import * as React from 'react';
import { createPortal } from 'react-dom';
import { Pause, Play } from 'lucide-react';
import { RouterProvider, createBrowserRouter, useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  Button, InteractiveWizard, MusyLocaleProvider, MusyTooltipProvider, WizardPanel,
} from '@musie/design-system';
import { InstrumentStage } from '../../../src/components/InstrumentStage';
import { Markdown } from '../../../src/components/Markdown';
import { SessionListen } from '../../../src/components/SessionListen';
import { LocaleContext, useT } from '../../../src/i18n/localeContext';
import type { LocaleState } from '../../../src/i18n/localeContext';
import { unlockNow } from '../../../src/instruments/engine/audio';
import { initialClock, remainingMs } from '../../../src/instruments/engine/clock';
import type { ClockState } from '../../../src/instruments/engine/clock';
import type { InstrumentSession } from '../../../src/instruments/engine/host';
import type { Card, Exercise, ListenAudio } from '../../../src/lib/content';
import { skippedForRun, stepsForRun } from '../../../src/lib/exerciseKind';
import { bodyOnly, headingOnly, parseMarkdown, plainText } from '../../../src/lib/markdown';
import { questionText, questionsFor } from '../../../src/lib/questions';
import type { SessionQuestion } from '../../../src/lib/useQuestion';
import { STEP_ICON } from '../../../src/lib/stepIcons';
import { isTouchScreen } from '../../../src/lib/touchScreen';
import { stepMessageKey } from '../../../src/routeHandle';
import type { StepId } from '../../../src/routeHandle';
import {
  AUDIO, AUDIO_SRC, BODY_SCAN, BODY_SCAN_AUDIO, BODY_SCAN_SRC, CARD, EXERCISE, HARP, LENGTH_SECONDS, SESSION_ID,
} from './fixture';
import { Hoeren } from './Hoeren';
import type { HoerenSurface, Transport } from './Hoeren';
import { HARP_DEFINITION } from './instruments';
import { usePlayer } from './player';
import type { Player } from './player';
import { SESSION_EFFECT, rememberEffect } from './effect';
import type { Effect } from './effect';
import { REFLECT_LABEL, setReflectEarly } from './reflect';
import { VARIANT } from './variant';

/** The sheet's token in the address — not `?focus`, which would open the step's own Sheet. */
const HOEREN = 'hoeren';

const LOCALE: LocaleState = { locale: 'de', resolved: true, setLocale: () => {} };

/** The step's transport — `SessionListen`'s own wrapper around `TrackButton`. */
const TRANSPORT = '.musie-listen__transport';

const noop = () => {};

/* ── shared pieces ─────────────────────────────────────────────────────────*/

/** The rail: the run's own steps, everything before `current` done. */
function Stepper({ kind, run, current }: { kind: Exercise['kind']; run: { digital: boolean; cardsDealt: number | null }; current: StepId }) {
  const t = useT();
  const steps = stepsForRun(kind, run);
  return (
    <InteractiveWizard
      label={t('session.wizardLabel')}
      steps={steps.map((step) => ({ id: step, label: t(stepMessageKey(step)), icon: STEP_ICON[step] }))}
      current={current}
      completed={steps.slice(0, steps.indexOf(current))}
      skipped={[...skippedForRun(kind, run)]}
    />
  );
}

/** One line in the header band, only once the run has ended. */
function Status({ ended }: { ended: boolean }) {
  if (!ended) return null;
  return (
    <p className="musie-focus-sheet-status" role="status">
      Ende des Experiments. In der App ginge es jetzt weiter zum Reflektieren.
    </p>
  );
}

/**
 * Open / close / ended / visited — the same for every variant. `visited` is
 * set on the sheet's falling edge: having been in it is what offers
 * reflecting early on the overview.
 */
function useSheet(onLeave: () => void) {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const open = searchParams.has(HOEREN);
  const [visited, setVisited] = React.useState(false);
  const [ended, setEnded] = React.useState(false);
  const wasOpen = React.useRef(open);
  React.useEffect(() => {
    if (wasOpen.current && !open) {
      onLeave();
      setVisited(true);
    }
    wasOpen.current = open;
  }, [open, onLeave]);

  const show = React.useCallback(() => navigate({ search: `?${HOEREN}` }), [navigate]);
  /* The X and Escape: back, so the browser's history stays one entry deep. */
  const close = React.useCallback(() => {
    if (location.key === 'default') navigate({ search: '?overview' }, { replace: true });
    else navigate(-1);
  }, [location.key, navigate]);
  /* There is no reflect step here: the run ends, and the line says so. */
  const advance = React.useCallback(() => setEnded(true), []);
  const reflect = React.useCallback(() => {
    setEnded(true);
    close();
  }, [close]);

  return { open, visited, ended, show, close, advance, reflect };
}

function playerTransport(player: Player): Transport {
  if (player.playing) return { label: 'Pause', icon: Pause, onClick: player.pause, disabled: !player.ready };
  if (player.ended) return { label: 'Nochmal hören', icon: Play, onClick: player.play, disabled: !player.ready };
  return { label: 'Abspielen', icon: Play, onClick: player.play, disabled: !player.ready };
}

/* ── the listen variants: bild and text ────────────────────────────────────*/

interface ListenRun {
  exercise: Exercise;
  /** What the step reads. */
  audio: ListenAudio;
  /** What this page's player plays: the cut's mixed stem, or the piece. */
  src: string;
  card: Card | null;
  digital: boolean;
  /** The chosen length (card exercises); null keeps the exercise's own minimum. */
  lengthSeconds: number | null;
}

const LISTEN_RUNS: Record<'bild' | 'text', ListenRun> = {
  bild: { exercise: EXERCISE, audio: AUDIO, src: AUDIO_SRC, card: CARD, digital: true, lengthSeconds: LENGTH_SECONDS },
  text: { exercise: BODY_SCAN, audio: BODY_SCAN_AUDIO, src: BODY_SCAN_SRC, card: null, digital: false, lengthSeconds: null },
};

/**
 * The rotating question without a session row, in the exercise's set order.
 * Turning one down takes the next; at the end the step shows its dead end
 * and *Fragen zurücksetzen* starts again. Bodyscan has no set: always null.
 */
function useFixtureQuestion(exerciseId: string): SessionQuestion {
  const ids = questionsFor(exerciseId);
  const [at, setAt] = React.useState(0);
  const id = at < ids.length ? ids[at] : null;
  const reject = React.useCallback(() => setAt((current) => current + 1), []);
  const reset = React.useCallback(() => setAt(0), []);
  return {
    id,
    text: id === null ? null : questionText(id, 'de'),
    rotates: ids.length > 0,
    assigning: false,
    canSwap: at < ids.length - 1,
    exhausted: ids.length > 0 && id === null,
    reject,
    reset,
  };
}

function ListenPage({ run, withPicture }: { run: ListenRun; withPicture: boolean }) {
  const { exercise, audio } = run;
  const navigate = useNavigate();
  const [listened, setListened] = React.useState(false);
  const question = useFixtureQuestion(exercise.id);
  const player = usePlayer(run.src);
  const [effect, setEffect] = React.useState<Effect>(SESSION_EFFECT);
  const changeEffect = React.useCallback((next: Effect) => {
    setEffect(next);
    rememberEffect(next);
  }, []);
  const sheet = useSheet(player.pause);

  /* The minimum, as `SessionListen` computes it: the chosen length, or the
     exercise's own — capped by the recording either way. */
  const gate = Math.min(run.lengthSeconds ?? exercise.listenGateSeconds, audio.durationSeconds);

  /* The gate, on this page's own clock. Latched upward, like the step's. */
  React.useEffect(() => {
    if (!listened && player.position >= gate) setListened(true);
  }, [listened, player.position, gate]);

  /* Read by the patched overview button while the step renders, below. */
  setReflectEarly(sheet.visited);

  /* IN WITH THE PRESS. Capture phase, so this runs before the transport's own
     onClick — and it STOPS the tap there, so the step never opens its Sheet.
     Playback starts synchronously inside the tap, which is what iOS checks. */
  function onClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    if (sheet.open) return;
    if (!(event.target instanceof Element)) return;
    if (event.target.closest(TRANSPORT) === null) return;
    event.stopPropagation();
    event.preventDefault();
    player.play();
    navigate({ search: `?${HOEREN}` });
  }

  const { time } = player;
  const progress = React.useCallback(() => (gate > 0 ? time() / gate : 0), [time, gate]);
  const remaining = React.useCallback(() => Math.max(0, gate - time()), [time, gate]);

  const blocks = React.useMemo(() => parseMarkdown(exercise.listenMd), [exercise.listenMd]);
  const surface: HoerenSurface = withPicture && run.card !== null
    ? {
      kind: 'picture',
      imageSrc: run.card.imageUrl ?? '',
      imageAlt: run.card.imageAlt ?? '',
      effect,
      onEffectChange: changeEffect,
    }
    : { kind: 'text', heading: plainText(headingOnly(blocks)), body: plainText(bodyOnly(blocks)) };

  return (
    <div className="musie-session" onClickCapture={onClickCapture}>
      {sheet.open && createPortal(
        <Hoeren
          title="Hören"
          surface={surface}
          transport={playerTransport(player)}
          progress={progress}
          remaining={remaining}
          percent={Math.round(Math.min(1, player.position / gate) * 100)}
          /* The picture's sheet opens the question; the text card already
             holds the instruction, so there is nothing to open. */
          instruction={surface.kind === 'picture' ? question.text?.listen ?? exercise.name : null}
          gateMet={listened}
          onReflect={sheet.reflect}
          onClose={sheet.close}
        />,
        document.body,
      )}
      <Status ended={sheet.ended} />
      <WizardPanel
        headingLevel={1}
        headlineStep="heading-sm"
        headlineHidden
        headline={exercise.name}
        stepper={<Stepper kind={exercise.kind} run={{ digital: run.digital, cardsDealt: exercise.cardsDealt }} current="listen" />}
        actions={null}
      >
        <SessionListen
          exercise={exercise}
          digital={run.digital}
          audio={audio}
          sessionId={SESSION_ID}
          card={run.card}
          listened={listened}
          onListened={() => setListened(true)}
          onAdvance={sheet.advance}
          back={null}
          question={question}
          lengthSeconds={run.lengthSeconds}
        />
      </WizardPanel>
    </div>
  );
}

/* ── the harp variant ──────────────────────────────────────────────────────*/

const HARP_RUN = { digital: false, cardsDealt: null } as const;

function HarpPage() {
  const [clock, setClock] = React.useState<ClockState>(() => initialClock(HARP.lengthSeconds));
  const clockRef = React.useRef(clock);
  clockRef.current = clock;
  const [session, setSession] = React.useState<InstrumentSession | null>(null);
  const [played, setPlayed] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const sheet = useSheet(noop);

  /* 0:00 is the minimum met — latched, so restarting the timer does not take
     the way on back. */
  React.useEffect(() => {
    if (clock.phase === 'expired') setDone(true);
  }, [clock.phase]);

  /* The demo note, once the sheet's session exists — and never again after
     the person has played (as SessionPlay does). */
  React.useEffect(() => {
    if (session !== null && !played) session.startOnboarding();
  }, [session, played]);

  /* „Zur Harfe“: audio unlocks inside this click (iOS), then the sheet. */
  const { show } = sheet;
  const openHarp = React.useCallback(() => {
    unlockNow();
    show();
  }, [show]);

  const toggle = () => session?.clock.dispatch({ type: 'TOGGLE', at: performance.now() });
  let transport: Transport;
  switch (clock.phase) {
    case 'running': transport = { label: 'Timer anhalten', icon: Pause, onClick: toggle }; break;
    case 'paused': transport = { label: 'Timer fortsetzen', icon: Play, onClick: toggle }; break;
    case 'expired': transport = { label: 'Timer neu starten', icon: Play, onClick: toggle }; break;
    default: transport = { label: 'Timer starten', icon: Play, onClick: toggle };
  }
  transport.disabled = session === null;

  const progress = React.useCallback(() => {
    const now = clockRef.current;
    return now.durationMs > 0 ? 1 - remainingMs(now, performance.now()) / now.durationMs : 0;
  }, []);
  const remaining = React.useCallback(() => remainingMs(clockRef.current, performance.now()) / 1000, []);

  const touch = React.useMemo(() => isTouchScreen(), []);
  const howTo = touch ? HARP.playTouchMd : HARP.playPointerMd;

  const surface: HoerenSurface = {
    kind: 'stage',
    render: ({ top, bottom }) => (
      <InstrumentStage
        definition={HARP_DEFINITION}
        durationSeconds={HARP.lengthSeconds}
        mode="with_musie"
        vibration
        motion={false}
        clock={clock}
        onClock={setClock}
        onSession={setSession}
        onDemo={noop}
        onPlayed={() => setPlayed(true)}
        onError={(error) => { console.error('[focus-sheet] harp:', error); }}
        label="Harfe: mit Finger, Maus oder Tastatur spielen"
        insetTop={top}
        insetBottom={bottom}
      />
    ),
  };

  /* The overview's row (Figma 375:9175, as for listening): „Zur Harfe“ leads
     until the minimum is met; reflecting is offered once the sheet has been
     open, and leads once the minimum is met. */
  const actions = (
    <>
      <Button variant={done ? 'secondary' : 'primary'} onClick={openHarp}>{HARP.playCta}</Button>
      {(sheet.visited || done) && (
        <Button variant={done ? 'primary' : 'secondary'} onClick={sheet.advance}>{REFLECT_LABEL}</Button>
      )}
    </>
  );

  return (
    <div className="musie-session">
      {sheet.open && createPortal(
        <Hoeren
          title="Musizieren"
          surface={surface}
          transport={transport}
          progress={progress}
          remaining={remaining}
          percent={Math.round((1 - clock.leftMs / clock.durationMs) * 100)}
          instruction={howTo}
          gateMet={done}
          onReflect={sheet.reflect}
          onClose={sheet.close}
        />,
        document.body,
      )}
      <Status ended={sheet.ended} />
      <WizardPanel
        headingLevel={1}
        headlineStep="heading-sm"
        headlineHidden
        headline={HARP.name}
        stepper={<Stepper kind="instruments" run={HARP_RUN} current="play" />}
        actions={actions}
      >
        <Markdown md={`${HARP.playMd}\n\n${howTo}`} />
      </WizardPanel>
    </div>
  );
}

/* ── the page ──────────────────────────────────────────────────────────────*/

function Page() {
  if (VARIANT === 'harfe') return <HarpPage />;
  return <ListenPage run={LISTEN_RUNS[VARIANT]} withPicture={VARIANT === 'bild'} />;
}

/* THE ADDRESS SAYS WHICH VIEW from the first frame — written here, before the
   router reads the location. The step writes `?overview` itself only on a
   path ending in /listen, and this page's path is the experiment's folder.
   Replace, so Back still leaves the page. A link straight to `?hoeren` is left
   alone and opens the sheet — without sound, because nobody tapped. */
if (typeof window !== 'undefined') {
  const params = new URLSearchParams(window.location.search);
  if (!params.has(HOEREN) && !params.has('focus') && !params.has('overview')) {
    const search = window.location.search === '' ? '?overview' : `${window.location.search}&overview`;
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${search}${window.location.hash}`);
  }
}

/* NO `basename`, because the one route matches every path: with one, the
   router dropped the folder's trailing slash on the first navigation.
   Without, `navigate({ search })` keeps the path exactly as Cloudflare served
   it — which also keeps a variant's /harfe/ or /text/. */
const router = createBrowserRouter([{ path: '*', element: <Page /> }]);

export function App() {
  return (
    <LocaleContext.Provider value={LOCALE}>
      <MusyLocaleProvider locale="de">
        <MusyTooltipProvider>
          <div className="musie-app">
            <main id="main" className="musie-main" data-wide="1">
              <RouterProvider router={router} />
            </main>
          </div>
        </MusyTooltipProvider>
      </MusyLocaleProvider>
    </LocaleContext.Provider>
  );
}
