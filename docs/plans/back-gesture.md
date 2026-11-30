# Back is one step: the back gesture

Plan, 2026-11-30, branch `back-is-one-step`. **Built the same day**; what was
built, and the one addition (the two dialogs are layers too), is the log entry
of 2026-11-30 in `apps/web/OPEN-QUESTIONS.md`. D8 was decided after an iPhone
trial the same day (its follow-up there). Ben's brief:
"While in an exercise, the browser native back throws people out of the
exercise. It should just go to the previous UI state. Especially when in a
focus sheet, the back should just close the focus sheet." Only the real app
is fixed (`apps/web`); the experiments under `/experiments` are not (rule 10).
The behaviour is documented in the Layer 3 rules and in Storybook.

## Decisions

| | Question | Answer (Ben, 2026-11-30) |
|---|---|---|
| D1 | Where is it fixed? | In the app only. Reflexion and Fokus-Sheet show it too, and they stay as they are. |
| D2 | Back on the card sheet that opens with *Auswählen* | Closes only the sheet and lands on the grid. Today it also leaves the step. |
| D3 | Back where nothing of the run is behind (Einsteigen, after a QR scan, after a resume) | As is: it leaves the exercise. The menu offers the running session back. |
| D4 | Back from Reflektieren after *Weiter* was pressed inside a sheet | As is: it reopens that sheet. That is literally the previous screen. |
| D5 | Back inside the Gefühle drill-down | Goes up one level, the same as the sheet's own back row. |
| D6 | The app's own *Zurück* button | As is. It adds the earlier step as a new entry, so the browser's Back after it returns to the screen you left. |
| D7 | The documentation | One Layer 3 rule, in `10-layout.md`, in Storybook's Layout page and in the docs site. |
| D8 | Can Back be switched off on the instruments? | The arrow no; the edge swipe yes, while an instrument's sheet is up — the left 24 px cancel their touch. Tried on the harp, confirmed on Ben's iPhone, then all three. See below. |

## What was measured

Real walks on `main` (f8138b6) with Playwright, in Chromium and WebKit, and
again as a touch phone (Pixel 7 emulation). They ran against a local stack on
`main`'s 74 migrations and pressed the browser's Back at every point. The probe
specs are `apps/web/e2e/zz-*.ts`, untracked, and become `back.spec.ts`.

| Where | Back today | Verdict |
|---|---|---|
| Hören sheet `?focus` | Closes it, then one step back per press | ✓ |
| Instrument sheet (Kalimba, Marimba, Harfe) `?focus` | Closes it, then one step back per press | ✓ |
| Between steps | One step back per press | ✓ |
| Card sheet on *Auswählen* | The step and its sheet are one entry, so Back skips the grid and lands on Einsteigen | ✗ D2 |
| Picture sheet on *Ansehen* (Freie Bahn), closed with X or *Weiter* | Closing **replaces** the sheet's entry, which leaves two `/view` entries. The next Back does visibly nothing | ✗ |
| Gefühle, Gedanken, Verstehen, closed by a pick, *Fertig* or X | The same: one dead `/reflect` entry per close. Every feeling picked adds one more | ✗ |
| Gefühle at level 2 or 3 | Back closes the whole sheet. The path drilled down is lost | ✗ D5 |
| First entry of a run | Leaves the exercise | as is, D3 |

**The dead entry is the lead suspect for "thrown out".** Back, or an edge swipe,
appears to do nothing, so the person does it again, and again. Each extra press
lands one layer further back than intended: into the Hören or instrument sheet,
the previous step, then the library. Ben saw it on iPhone Safari in the
Reflektieren sheets, using both the edge swipe and the back arrow. After two
feelings and one thought there are three dead entries in a row.

**Limit of the measurement.** Playwright's `goBack()` is not Safari's UI Back.
Safari can skip entries it decides were added without a tap; no emulation here
reproduces that. Final proof is a walk on a real iPhone against a local dev
server (`vite --host`, on the LAN). That is still local verification, as rule 8
asks.

### What participants wrote (PostHog survey, *Was würdest du dir anders wünschen?*)

All three were in the Reflexion experiment, whose memory router leaves the page
on any Back:

- Android Chrome, Freie Bahn, 19.11.: „Bin beim ersten Mal raus geflogen, nachdem ich das Bild im Vollbildmodus mit dem x wieder kleiner klicken wollte.“
- Windows Firefox, Harfe, 20.11.: „die linkeste saite der harfe könnte weiter weg vom linken rand des bildschirms angebracht werden, damit man beim spielen keine versehentlichen befehle an sein gerät gibt.“
- iPhone Safari, Harfe, 27.11.: „Bildschirm geht zurück wenn man an linker Saite zupft.“

The first matches the X row above. In the app, X does not leave, but it does
leave a dead entry. The other two are the edge swipe, D8.

## The rule — L16 · Back is one step

Written once, in `packages/design-system/docs/10-layout.md`, and mirrored in
Storybook and the docs site (see Documentation).

1. **Every layer a person can see is one history entry:** a step, an open
   sheet, a level inside a sheet.
2. **Opening a layer pushes**, from the tap that opens it.
3. **Closing a layer goes back one entry**, whichever way it closes: the X,
   Escape, the scrim, a choice that ends the sheet, the sheet's own *Fertig*.
   It never *replaces*. A replace leaves an entry behind that shows the same
   screen: a dead Back.
   - The one exception is a cold deep link (`location.key === 'default'`).
     Nothing of ours is behind it, so closing replaces instead, as
     `useCloseOverlay` already does.
4. **A step that opens with its sheet pushes the step, then the sheet.** Back
   from the sheet then lands on the step (D2).
5. **Moving on from inside a sheet is a forward step from the sheet.** Back
   from the next step reopens the sheet (D4).
6. **So Back always does exactly what the sheet's own close does:** the browser
   arrow, the iPhone's edge swipe and Android's system back alike.
7. **Left as is, on purpose:** the first entry of a run leaves (D3), and the
   in-app *Zurück* pushes (D6).
8. **The edge (D8, decided — see the last section):** while an instrument's
   sheet is up, a touch that starts in the left 24 px is cancelled, so Safari
   does not read a strum from the edge as Back. Its back arrow still is Back.

## Changes

### 1 · One way to close a sheet (`apps/web/src/lib`)

`useCloseOverlay` already holds the rule for overlay routes. Generalise it to
the query-token sheets: one helper that closes a layer by `navigate(-1)` and
replaces only on a cold deep link. Then replace the four hand-written copies:

- `Session.tsx` `setSheetOpen(false)`: the card sheet on *Auswählen* and *Ansehen*. Today it replaces.
- `Session.tsx` `setReflectSheet(null)`: Gefühle, Gedanken, Verstehen. Today it replaces.
- `SessionListen.tsx` `leaveImmersive`: already goes back.
- `SessionPlay.tsx` `close`: already goes back.

**Audit every call site** that closes a sheet and then does something else in
the same press. A back navigation is asynchronous (it arrives as a popstate),
so close-and-then-navigate would race. *Weiter* inside a sheet already only
navigates (`SessionListen` says why).

### 2 · *Auswählen* pushes the grid, then the sheet (D2)

`go('select')` pushes `/select`, waits for that navigation to settle, then
pushes `/select?focus`. The wait matters: a data-router navigation cancels one
still pending, and the grid entry would vanish. Drop the "REPLACE when a step
opens its own sheet on arrival" branch of `setSheetOpen`; its comment records
why it was there.

Choosing a card closes the sheet by going back (change 1). The person lands on
the grid with the card marked. Re-check the three races the long comment above
`go()` records, with a reload on each entry.

### 3 · The Gefühle drill-down in history (D5)

**The design system first (rule 1).** `DrillDown` is uncontrolled today. It
reports `onDepthChange` but cannot be told its path. Give it a controlled mode,
`path` plus `onPathChange`, and keep the uncontrolled default for every other
caller. Add a story for the controlled mode.

**Then `FeelingsSheet`:**

- Each descent pushes an entry carrying the path in `location.state`. That
  survives a reload, and keeps `?focus-feelings` the valueless mode token Ben
  asked for.
- The in-sheet back row and the browser's Back both go back one entry.
- A pick that ends the sheet goes back `depth + 1` entries, to `/reflect`.
- *Weiteres Gefühl festhalten*, which restarts at level 1, goes back `depth`
  entries, to the sheet's own first entry.

### 4 · Documentation (D7)

- `packages/design-system/docs/10-layout.md`: new **L16 · Back is one step**.
  `verify-layout.mjs` checks L0…Ln has no gaps, so L16 passes as the next number.
- Storybook `stories/layout/Layout.mdx`: the rule in "The rules at a glance"
  and a section of its own. The rule as text: Storybook's iframe has no app
  router to demonstrate it with.
- `Lightbox.stories.tsx` and `DrillDown.stories.tsx` docs: one line each. In
  Musie the open state, and the path, is a history entry; see L16.
- `apps/docs/design/layout.md`: the rule, and "Sixteen written rules" becomes
  seventeen. Also update its mermaid diagram.
- `apps/web/OPEN-QUESTIONS.md`: a log entry with D1–D8, appended.

### 5 · Tests

- `apps/web/e2e/back.spec.ts`, grown from the probes. For every sheet: Back
  closes it and nothing else; after X, a pick, *Fertig* or *Weiter* there is no
  dead entry; *Auswählen*'s Back lands on the grid; Gefühle's Back goes up one
  level. Plus a WebKit copy (`back.webkit.spec.ts`), because the webkit project
  only runs `*.webkit.spec.ts`.
- A unit test of the close helper: a cold link replaces, otherwise it goes back.
- `pnpm check`, then a real-iPhone walk by Ben on the LAN dev server, edge swipe
  and arrow both.

## The edge is the system's (D8, decided: the instruments keep it)

On iPhone, a touch that starts at the left edge and moves right is Safari's
Back. A web page cannot switch that off. Android's system back is the same from
either edge. A harp strum that starts at the edge is exactly that touch, as two
participants found.

The app's harp puts its outer strings 28–64 px in (`instruments/harp/geometry.ts`
`PAD`), about 49 px on a 393 px phone. A touch zone around each string reaches
nearer the edge than that.

**Options:**

1. **Leave it.** After this plan, the accidental Back only closes the
   instrument sheet. *Weiterspielen* reopens it, and a forward swipe restores it.
2. **Keep touch input out of the edge zones.** Ignore any touch that starts
   within a set distance of the left or right edge. Draw nothing playable there.
   This changes the instruments' layout, not their locked sound
   (`sources.test.ts`).

**Decided, 2026-11-30.** Neither option above: Ben asked whether the swipe could
be switched off on the harp, a cancelled `touchstart` in the left 24 px was
tried there on his iPhone („klappt super“), and it now holds on all three
instruments while their sheet is up (`instruments/engine/edgeGuard.ts`).

## Out of scope

- The experiments, D1. Reflexion's memory router leaves the page on any Back.
- First entry of a run (D3), the in-app *Zurück* (D6), reopening after *Weiter* (D4).
