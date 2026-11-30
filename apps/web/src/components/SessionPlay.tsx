/**
 * Musizieren — the instruments' own step (2026-11-09).
 *
 * TWO VIEWS OF ONE STEP, like Hören: the step itself, and the focus sheet the
 * primary button opens (`?focus` on the address, so the browser's Back closes
 * it and a reload keeps it — `SessionListen`'s argument, reused).
 *
 *   THE STEP   „Wenn du bereit bist, spiel auf der …“ and how to play — by
 *              touch or by mouse and keyboard, whichever this device is.
 *              The settings were made on Einsteigen (Ben, 2026-11-09). Its
 *              buttons —
 *              Back, the one that opens the instrument („Zur Harfe“,
 *              `exercise_i18n.play_cta`) and, once the timer is paused or
 *              done, *Weiter zum Reflektieren* — are the wizard's action row,
 *              built in `Session.tsx` like every other step's.
 *   THE SHEET  head: `focus_headline` and one polite status line; under it, the
 *              instrument; foot: the 1:30 timer and *Weiter*. No settings:
 *              they are made on the step, before (Ben, 2026-11-09).
 *
 * ── THE SETTINGS AND THE CLOCK ARE HELD ABOVE ─────────────────────────────
 * `Session.tsx` owns the mode, the vibration switch and the clock, and passes
 * them in: the action row needs the clock to know whether *Weiter* is there
 * yet, and the row on the way out stores the mode. The session reads the mode
 * on every note.
 *
 * ── THE PRESS IS THE UNLOCK ───────────────────────────────────────────────
 * iOS only lets a page make sound from inside a gesture, so the primary
 * button unlocks audio in its own click (`lib/playSheet.ts`) before it opens the
 * sheet. The sheet then plays ONE demo note, shown on the instrument and said
 * to a screen reader; it starts no timer and no answer, and the person's first
 * touch cancels it (`engine/onboarding.ts`).
 */
import * as React from 'react';
import { useLocation, useSearchParams } from 'react-router';
import {
  Countdown, Button, Message, Sheet,
} from '@musie/design-system';
import type { CountdownState } from '@musie/design-system';
import { InstrumentStage } from './InstrumentStage';
import { Markdown } from './Markdown';
import { useT } from '../i18n/localeContext';
import { useAsync } from '../lib/useAsync';
import { getInstrument } from '../lib/instruments';
import type { Exercise, ExerciseInstrument, PlayMode } from '../lib/content';
import { PLAY_FOCUS, withFocus } from '../lib/playSheet';
import { useLayers } from '../lib/layers';
import { isTouchScreen } from '../lib/touchScreen';
import { announcement, remainingSeconds, showContinueInSheet } from '../instruments/engine/clock';
import type { ClockState } from '../instruments/engine/clock';
import type { InstrumentSession } from '../instruments/engine/host';
import { guardLeftEdge } from '../instruments/engine/edgeGuard';
import { isInstrumentId } from '../instruments/types';

const PHASE_TO_COUNTDOWN: Record<ClockState['phase'], CountdownState> = {
  unstarted: 'unstarted',
  running: 'running',
  paused: 'paused',
  expired: 'ended',
};

export interface SessionPlayProps {
  exercise: Exercise;
  instrument: ExerciseInstrument;
  mode: PlayMode;
  vibration: boolean;
  /** The motion switch from Einsteigen. */
  motion: boolean;
  clock: ClockState;
  onClock: (state: ClockState) => void;
  /**
   * How long the timer runs, in seconds — the length chosen on Einsteigen
   * (2026-11-26, `lib/exerciseLength.ts`). Was `exercise.listenGateSeconds`
   * read here directly; it is passed now because the run decides it.
   */
  timerSeconds: number;
  /** *Weiter zum Reflektieren*, from the sheet's foot — the same press as the row's. */
  onAdvance: () => void;
}

export function SessionPlay({
  exercise, instrument, mode, vibration, motion, clock, onClock, timerSeconds, onAdvance,
}: SessionPlayProps) {
  const t = useT();
  const location = useLocation();
  const layers = useLayers();
  const [searchParams] = useSearchParams();
  const immersive = searchParams.has(PLAY_FOCUS);

  const loadDefinition = React.useCallback(() => getInstrument(instrument.id), [instrument.id]);
  const { data: definition, error: loadError } = useAsync(loadDefinition, `instrument:${instrument.id}`);

  const [session, setSession] = React.useState<InstrumentSession | null>(null);
  const [demoSaid, setDemoSaid] = React.useState(false);
  const [played, setPlayed] = React.useState(false);
  /* The marimba held upright lies turned a quarter turn (the stage says so
     once it has measured); first guess from the window, so the sheet does
     not open in the wrong layout for a frame. */
  const [turned, setTurned] = React.useState(
    () => typeof matchMedia === 'function' && matchMedia('(orientation: portrait)').matches,
  );
  const [stageError, setStageError] = React.useState(false);

  /* The demo, once the sheet's session exists — and never again after the
     person has played. */
  React.useEffect(() => {
    if (session !== null && !played) session.startOnboarding();
  }, [session, played]);

  /* THE INSTRUMENT KEEPS ITS LEFT EDGE while its sheet is up, so a strum or a
     slide from the edge is not Safari's Back — D8, `edgeGuard.ts`. */
  React.useEffect(() => {
    if (!immersive) return undefined;
    return guardLeftEdge();
  }, [immersive]);

  /* Back to the step under the sheet — or, on a cold link with nothing of
     ours behind it, the step replacing it (L16, `lib/layers`). */
  function close() {
    layers.close({ search: withFocus(location.search, false) });
  }

  const said = announcement(clock);
  const marimba = instrument.id === 'marimba';
  /* The marimba keeps its own experiment's layout in landscape (Ben, after
     R0). Upright, its bars are turned and there is height to spare, so it
     takes the harp's layout like the other two. */
  const compact = marimba && !turned;
  /* THE SHEET'S HEADLINE IS A SENTENCE, as each experiment's <h1> was — its
     own field since the play step got its own words (Ben, 2026-11-09). */
  const headline = instrument.focusHeadline;
  /* How to play, for the device in hand: a finger, or a mouse and keys. */
  const howTo = React.useMemo(
    () => `${instrument.playMd}\n\n${isTouchScreen() ? instrument.playTouchMd : instrument.playPointerMd}`,
    [instrument.playMd, instrument.playTouchMd, instrument.playPointerMd],
  );
  const headRef = React.useRef<HTMLDivElement>(null);
  const footRef = React.useRef<HTMLDivElement>(null);
  const canvasLabel = isInstrumentId(instrument.id) ? t(`session.play.canvas.${instrument.id}`) : exercise.name;

  return (
    <>
      <Markdown md={howTo} />

      {loadError !== null && (
        <Message variant="error" live="assertive" headline={t('session.play.loadError')} />
      )}

      {definition !== null && (
        <Sheet
          open={immersive}
          onOpenChange={(next) => { if (!next) close(); }}
          title={exercise.name}
          closeLabel={t('session.play.close')}
          /* The marimba keeps its experiment's layout (Ben, after R0): one line
             at the very top, the small clock in the foot row. */
          density={compact ? 'compact' : 'default'}
          stage={immersive ? (
            <InstrumentStage
              definition={definition}
              durationSeconds={timerSeconds}
              mode={mode}
              vibration={vibration}
              motion={motion}
              clock={clock}
              onClock={onClock}
              onSession={setSession}
              onDemo={() => setDemoSaid(true)}
              onPlayed={() => setPlayed(true)}
              onTurn={setTurned}
              onError={(error) => { console.error('[musie] instrument:', error); setStageError(true); }}
              label={canvasLabel}
              insetTop={headRef}
              insetBottom={footRef}
            />
          ) : undefined}
          header={
            <div ref={headRef} className="musie-play__head" data-compact={compact ? 'true' : undefined}>
              <h2 className="musie-play__headline">{headline}</h2>
              {/* The demo, a load failure: polite, and in the marimba's one
                  line where its experiment kept its note. For the harp and the
                  kalimba it is said, not drawn — their experiments had no line
                  there, and a line appearing would move the instrument. */}
              <p
                className={compact ? 'musie-play__note' : 'musy-sr-only'}
                role="status"
                aria-live="polite"
              >
                {stageError ? t('session.play.loadError') : demoSaid && !played ? t('session.play.demo') : ''}
              </p>
            </div>
          }
          foot={
            <div ref={footRef} className="musie-play__foot">
              <Countdown
                className="musie-play__clock"
                size={compact ? 'compact' : 'display'}
                remainingSeconds={remainingSeconds(clock, performance.now())}
                state={PHASE_TO_COUNTDOWN[clock.phase]}
                onToggle={() => session?.clock.dispatch({ type: 'TOGGLE', at: performance.now() })}
                caption={clock.phase === 'expired' ? t('session.play.timer.done') : t('session.play.timer.caption')}
                playLabel={t('session.play.timer.play')}
                resumeLabel={t('session.play.timer.resume')}
                pauseLabel={t('session.play.timer.pause')}
                restartLabel={t('session.play.timer.restart')}
                trackLabel={t('session.play.timer.name')}
                announcement={said === null ? '' : t(`session.play.timer.${said.key}`)}
              />
              {/* UNDER THE CLOCK, its row shut until the person pauses or 0:00 —
                  not when the sheet opens on a clock its closing paused;
                  opening, it pushes the clock up (Ben, 2026-11-09). */}
              <div className="musie-play__done" data-waiting={showContinueInSheet(clock) ? undefined : 'true'} inert={!showContinueInSheet(clock)}>
                <div className="musie-play__done-clip">
                  <div className="musie-play__done-row">
                    <Button onClick={onAdvance}>{t('session.play.continue')}</Button>
                  </div>
                </div>
              </div>
            </div>
          }
        />
      )}
    </>
  );
}
