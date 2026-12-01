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
 *   THE SHEET  the focus sheet (Ben, 2026-11-30, „gilt für alle“): the
 *              instrument full width behind everything, the timer as a bar
 *              over the top edge beside the X, and one row at the bottom —
 *              pause or play on the left, the way on on the right, how to
 *              play behind „Was sollte ich machen?“. No headline and no
 *              marimba hint any more („die anderen Sachen weglassen“). No
 *              settings: they are made on the step, before (Ben, 2026-11-09).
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
import { Button, IconButton, Message, Sheet } from '@musie/design-system';
import type { LucideIcon } from 'lucide-react';
import { ArrowRight, Info, Pause, Play, RotateCcw } from 'lucide-react';
import { InstrumentStage } from './InstrumentStage';
import { Markdown } from './Markdown';
import { useT } from '../i18n/localeContext';
import { useAsync } from '../lib/useAsync';
import { getInstrument } from '../lib/instruments';
import type { Exercise, ExerciseInstrument, PlayMode } from '../lib/content';
import { PLAY_FOCUS, withFocus } from '../lib/playSheet';
import { useLayers } from '../lib/layers';
import { isTouchScreen } from '../lib/touchScreen';
import { announcement, remainingMs } from '../instruments/engine/clock';
import type { ClockState } from '../instruments/engine/clock';
import type { InstrumentSession } from '../instruments/engine/host';
import { guardLeftEdge } from '../instruments/engine/edgeGuard';
import { isInstrumentId } from '../instruments/types';
import type { MessageKey } from '../i18n';
import { leftClock } from '../lib/leftClock';

/** The bottom row's play button, by the clock's phase — the timer's own words. */
const TRANSPORT: Record<ClockState['phase'], { glyph: LucideIcon; label: MessageKey }> = {
  unstarted: { glyph: Play, label: 'session.play.timer.play' },
  running: { glyph: Pause, label: 'session.play.timer.pause' },
  paused: { glyph: Play, label: 'session.play.timer.resume' },
  expired: { glyph: RotateCcw, label: 'session.play.timer.restart' },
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
  /* How to play, for the device in hand: a finger, or a mouse and keys. */
  const howTo = React.useMemo(
    () => `${instrument.playMd}\n\n${isTouchScreen() ? instrument.playTouchMd : instrument.playPointerMd}`,
    [instrument.playMd, instrument.playTouchMd, instrument.playPointerMd],
  );
  const headRef = React.useRef<HTMLDivElement>(null);
  const footRef = React.useRef<HTMLDivElement>(null);
  const canvasLabel = isInstrumentId(instrument.id) ? t(`session.play.canvas.${instrument.id}`) : exercise.name;

  /* THE BAR, read every frame from the clock's own timestamps — the host
     reports four times a second, the bar draws sixty. */
  const clockRef = React.useRef(clock);
  clockRef.current = clock;
  const totalRef = React.useRef(timerSeconds);
  totalRef.current = timerSeconds;
  const readProgress = React.useCallback(() => {
    const leftMs = remainingMs(clockRef.current, performance.now());
    const totalMs = totalRef.current * 1000;
    return {
      share: totalMs > 0 ? 1 - leftMs / totalMs : 1,
      text: t('session.focus.remaining', { time: leftClock(leftMs / 1000) }),
    };
  }, [t]);

  /* THE WAY ON (Ben's comments on Figma 375:9175, the listen sheet's rules):
     while the timer runs, „Bereit zum Reflektieren?“ is a SECONDARY inside
     the open instruction; at 0:00 it is the row's PRIMARY with an arrow, and
     the instruction's toggle becomes an info icon beside the play button. */
  const done = clock.phase === 'expired';
  const [instructionOpen, setInstructionOpen] = React.useState(false);
  const instructionLabel = instructionOpen
    ? t('session.focus.instructionHide')
    : t('session.focus.instructionShow');
  const toggleInstruction = () => setInstructionOpen((open) => !open);
  const transport = TRANSPORT[clock.phase];
  const toggleClock = () => session?.clock.dispatch({ type: 'TOGGLE', at: performance.now() });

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
          progress={{ label: t('session.focus.progress'), read: readProgress }}
          headRef={headRef}
          footRef={footRef}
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
              onError={(error) => { console.error('[musie] instrument:', error); setStageError(true); }}
              label={canvasLabel}
              insetTop={headRef}
              insetBottom={footRef}
            />
          ) : undefined}
          lead={(
            <>
              <IconButton
                glyph={transport.glyph}
                label={t(transport.label)}
                tooltip={false}
                disabled={session === null}
                onClick={toggleClock}
              />
              {done && (
                <IconButton
                  glyph={Info}
                  label={instructionLabel}
                  tooltip={false}
                  aria-expanded={instructionOpen}
                  onClick={toggleInstruction}
                />
              )}
            </>
          )}
          foot={done ? (
            <Button variant="primary" size="min" wrap leadingIcon={ArrowRight} onClick={onAdvance}>
              {t('session.focus.reflect')}
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="min"
              wrap
              leadingIcon={Info}
              aria-expanded={instructionOpen}
              onClick={toggleInstruction}
            >
              {instructionLabel}
            </Button>
          )}
          instruction={{
            open: instructionOpen,
            text: <div className="musie-focus__words"><Markdown md={howTo} /></div>,
            action: done ? undefined : (
              <Button variant="secondary" size="min" wrap onClick={onAdvance}>
                {t('session.focus.reflect')}
              </Button>
            ),
          }}
        >
          {/* The demo, a load failure, the timer's turns: said, not drawn —
              the instrument has the whole frame. */}
          <p className="musy-sr-only" role="status" aria-live="polite">
            {stageError
              ? t('session.play.loadError')
              : demoSaid && !played
                ? t('session.play.demo')
                : said === null ? '' : t(`session.play.timer.${said.key}`)}
          </p>
        </Sheet>
      )}
    </>
  );
}
