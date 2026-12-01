/**
 * ── BACK IS ONE STEP — L16, Ben 2026-11-30 ────────────────────────────────
 *
 * The browser's Back, inside an exercise, goes to the previous screen and no
 * further: it closes the sheet on top, goes up one level inside the feelings
 * drill-down, dismisses a dialog — and only then steps back through the run.
 * `packages/design-system/docs/10-layout.md` L16 is the rule;
 * `apps/web/src/lib/layers.ts` is the code.
 *
 * ── WHAT WENT WRONG, AND WHY NOTHING CAUGHT IT ────────────────────────────
 * Reported from an iPhone (Ben, 2026-11-30): "the browser native back throws
 * people out of the exercise". Measured on `main` (f8138b6) with these walks
 * as probes: the reflect sheets and the card sheet closed by REPLACING their
 * history entry, which left a second entry showing the same step. The next
 * Back did visibly nothing, every feeling picked added another, and people
 * who pressed again landed one layer further back each time. The Gefühle
 * drill-down's levels were not entries at all, so Back closed the whole sheet.
 * No walk pressed Back inside a session, which is why none of it was seen.
 *
 * ── SO THE ASSERTION IS ALWAYS THE NEXT BACK ──────────────────────────────
 * "No dead entry" cannot be read off a screen. It can only be shown by
 * pressing Back once more and checking that something changed — which is
 * what every block below ends with.
 *
 * Shared by `back.spec.ts` (Chromium) and `back.webkit.spec.ts` (WebKit, the
 * engine on every iPhone). `page.goBack()` is not Safari's own Back button —
 * Safari may skip entries it decides were added without a tap — so a walk on
 * a real iPhone is still the last word (`docs/plans/back-gesture.md`).
 */
import { expect, type Page } from '@playwright/test';
import { enterCode, label, reachTheLibrary, startExercise, withLocale } from './support';
import type { Locale } from './support';

/** On this step, with no sheet open. */
async function onStep(page: Page, step: string) {
  await expect(page).toHaveURL(new RegExp(`/session/[0-9a-f-]+/${step}(\\?|$)`), { timeout: 15_000 });
  await expect(page).not.toHaveURL(/focus/);
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 15_000 });
}

/** A sheet is open over this step. */
async function onSheet(page: Page, step: string) {
  await expect(page).toHaveURL(new RegExp(`/session/[0-9a-f-]+/${step}\\?.*focus`), { timeout: 15_000 });
  await expect(page.getByRole('dialog')).toHaveCount(1, { timeout: 15_000 });
}

/** Hören and the dialog on Einsteigen: the two layers that were already right, kept right. */
export async function backThroughListen(page: Page, locale: Locale) {
  await withLocale(page, locale);
  await reachTheLibrary(page, locale);
  await startExercise(page, locale);
  await onStep(page, 'intro');

  /* *Session schließen?* is a layer too: Back dismisses it and stays. */
  await page.getByRole('button', { name: label(locale, 'session.close'), exact: true }).click();
  await expect(page.getByRole('dialog', { name: label(locale, 'session.close.title') })).toBeVisible();
  await page.goBack();
  await onStep(page, 'intro');

  await page.getByRole('button', { name: label(locale, 'common.continue'), exact: true }).click();
  await onStep(page, 'scan');
  await enterCode(page, locale, 'MC-06');
  await onStep(page, 'listen');

  await page.getByRole('button', { name: new RegExp(label(locale, 'session.listen.track')) }).first().click();
  await onSheet(page, 'listen');

  await page.goBack();
  await onStep(page, 'listen');
  await page.goBack();
  await onStep(page, 'scan');
  await page.goBack();
  await onStep(page, 'intro');
}

/** Auswählen: the walk opens over the grid, and Back lands on the grid (D2). */
export async function backThroughSelect(page: Page, locale: Locale) {
  await withLocale(page, locale);
  await reachTheLibrary(page, locale);
  await startExercise(page, locale);
  await onStep(page, 'intro');

  await page.getByRole('radio', { name: label(locale, 'session.intro.cards.digital'), exact: true }).click();
  await page.getByRole('button', { name: label(locale, 'session.intro.deal', { count: '5' }), exact: true }).click();
  await onSheet(page, 'select');

  await page.goBack();
  await onStep(page, 'select');
  await expect(page.getByRole('radiogroup', { name: label(locale, 'session.select.gridLabel') })).toBeVisible();

  /* And the ×: it closes by going back, so the next Back leaves the step. */
  await page.getByRole('button', { name: label(locale, 'session.select.lookAgain'), exact: true }).click();
  await onSheet(page, 'select');
  await page.getByRole('button', { name: label(locale, 'session.cards.close'), exact: true }).click();
  await onStep(page, 'select');
  await page.goBack();
  await onStep(page, 'intro');
}

/**
 * Ansehen (Freie Bahn): one Back from the step is the intro. The picture
 * sheet this walk used to open and close with its × is gone (focus sheet,
 * second round, 2026-11-30): the card is shown on the step itself, so there
 * is no layer to leave a dead entry behind.
 */
export async function backThroughView(page: Page, locale: Locale) {
  await withLocale(page, locale);
  await reachTheLibrary(page, locale);
  await startExercise(page, locale, locale === 'de' ? 'Freie Bahn' : 'Free Rein');
  await onStep(page, 'intro');
  await page.getByRole('radio', { name: label(locale, 'session.intro.cards.digital'), exact: true }).click();
  await page.getByRole('button', { name: label(locale, 'session.intro.drawRandom'), exact: true }).click();
  await onStep(page, 'view');
  await expect(page.getByRole('button', { name: label(locale, 'session.view.expand'), exact: true })).toHaveCount(0);

  await page.goBack();
  await onStep(page, 'intro');
}

/** The quickest way to Reflektieren: the Kalimba, which has no listening gate. German content. */
async function toReflect(page: Page, locale: Locale) {
  await withLocale(page, locale);
  await reachTheLibrary(page, locale);
  await page.getByRole('radio', { name: label(locale, 'exercises.view.list'), exact: true }).click();
  await expect(page.getByRole('button', { name: /^entspannen/ })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('switch', { name: label(locale, 'exercises.showAll'), exact: true }).click();
  await page.getByRole('radiogroup', { name: label(locale, 'exercises.legend') })
    .getByRole('radio', { name: /Kalimba/ }).click();
  await onStep(page, 'intro');
  await page.getByRole('button', { name: label(locale, 'common.continue'), exact: true }).click();
  await onStep(page, 'play');
  await page.getByRole('button', { name: 'Zur Kalimba', exact: true }).click();
  await onSheet(page, 'play');

  const canvas = page.locator('canvas.musie-instrument__canvas');
  await expect(canvas).toBeVisible({ timeout: 10_000 });
  const box = await canvas.boundingBox();
  if (box === null) throw new Error('no canvas');
  for (const fx of [0.3, 0.5, 0.42]) {
    const x = box.x + box.width * fx;
    const y = box.y + box.height * 0.5;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 25, y, { steps: 3 });
    await page.mouse.up();
    await page.waitForTimeout(300);
  }
  await page.getByRole('button', { name: new RegExp(`^${label(locale, 'session.play.timer.pause')}`) }).click();
  /* The way on from inside the sheet (focus sheet, 2026-11-30): while the
     minimum runs it sits in the instruction, behind „Was sollte ich machen?“. */
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: label(locale, 'session.focus.instructionShow'), exact: true }).click();
  await sheet.getByRole('button', { name: label(locale, 'session.focus.reflect'), exact: true }).click();
  await onStep(page, 'reflect');
}

/** Reflektieren: a feelings level is one Back, and no sheet or dialog leaves a dead entry. */
export async function backThroughReflect(page: Page, locale: Locale) {
  await toReflect(page, locale);
  const firstLevel = page.getByRole('radiogroup', { name: label(locale, 'reflect.feelings.sheet.headline') });

  /* ── A LEVEL IS ONE BACK (D5) ─────────────────────────────────────────── */
  await page.getByRole('button', { name: label(locale, 'reflect.feelings.cta'), exact: true }).click();
  await expect(page).toHaveURL(/focus-feelings/);
  await expect(firstLevel).toBeVisible();
  await page.getByRole('radio').first().click();
  await expect(firstLevel).toHaveCount(0);

  await page.goBack();
  await expect(page).toHaveURL(/focus-feelings/);
  await expect(firstLevel).toBeVisible();

  /* ── A PICK THAT ENDS THE SHEET GOES BACK OUT OF IT ─────────────────────
     Two levels down, then the stop: three entries closed in one press. The
     next Back is the step before — the Kalimba's sheet, which is where
     *Weiter* was pressed (D4) — and not a second /reflect. */
  await page.getByRole('radio').first().click();
  await page.getByRole('radio').first().click();
  await onStep(page, 'reflect');
  await page.goBack();
  await onSheet(page, 'play');
  await page.goForward();
  await onStep(page, 'reflect');

  /* ── GEDANKEN'S *Fertig* IS A STEP BACK TOO ──────────────────────────── */
  await page.getByRole('button', { name: label(locale, 'reflect.thoughts.cta'), exact: true }).click();
  await expect(page).toHaveURL(/focus-thoughts/);
  await page.getByRole('button', { name: label(locale, 'reflect.thoughts.sheet.done'), exact: true }).click();
  await onStep(page, 'reflect');
  await page.goBack();
  await onSheet(page, 'play');
  await page.goForward();
  await onStep(page, 'reflect');

  /* ── AND THE DIALOG IS A LAYER ─────────────────────────────────────────
     Nothing written yet, so saving asks first; Back dismisses the question
     and stays on the step. */
  await page.getByRole('button', { name: label(locale, 'reflect.save'), exact: true }).click();
  await expect(page.getByRole('dialog', { name: label(locale, 'reflect.incomplete.title') })).toBeVisible();
  await page.goBack();
  await onStep(page, 'reflect');
}

/**
 * ── AN INSTRUMENT KEEPS ITS LEFT EDGE — D8, Ben 2026-11-30 ────────────────
 * While an instrument's sheet is up, a touch that STARTS in the left 24 px is
 * cancelled, so Safari does not read a strum from the edge as its back swipe
 * (`src/instruments/engine/edgeGuard.ts`). That Safari then really keeps
 * still was measured on Ben's iPhone; what a walk can hold is the part that
 * could quietly break: the guard is there with the sheet, only at the edge,
 * and gone with the sheet. Needs a touch device — `back.webkit.spec.ts`
 * runs it as an iPhone.
 */
export async function instrumentKeepsItsEdge(page: Page, locale: Locale, name: string, cta: string) {
  await withLocale(page, locale);
  await reachTheLibrary(page, locale);
  await page.getByRole('radio', { name: label(locale, 'exercises.view.list'), exact: true }).click();
  await expect(page.getByRole('button', { name: /^entspannen/ }).first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole('switch', { name: label(locale, 'exercises.showAll'), exact: true }).click();
  await page.getByRole('radiogroup', { name: label(locale, 'exercises.legend') })
    .getByRole('radio', { name: new RegExp(name) }).click();
  await onStep(page, 'intro');
  await page.getByRole('button', { name: label(locale, 'common.continue'), exact: true }).click();
  await onStep(page, 'play');

  /* Read AFTER the page's own listeners: a bubbling one on window sees the
     verdict the guard, capturing on document, has already given. */
  await page.evaluate(() => {
    const w = window as unknown as { seen: string[] };
    w.seen = [];
    window.addEventListener('touchstart', (event) => {
      w.seen.push(`${Math.round(event.changedTouches[0].clientX)}:${event.defaultPrevented}`);
    });
  });
  const seen = () => page.evaluate(() => (window as unknown as { seen: string[] }).seen.splice(0));

  await page.touchscreen.tap(10, 400);
  expect(await seen(), 'no guard before the sheet').toEqual(['10:false']);

  await page.getByRole('button', { name: cta, exact: true }).click();
  await onSheet(page, 'play');
  /* UNTIL THE INSTRUMENT REACHES THE EDGE. The sheet grows out of the button
     that opened it, and while it grows the scrim is what lies under x = 10 —
     a tap there closes the sheet, as a tap on a scrim does. Measured: on the
     Kalimba the walk's first tap landed in that window and the sheet closed
     under it. */
  await expect.poll(
    () => page.evaluate(() => document.elementFromPoint(10, 400)?.tagName ?? null),
    { timeout: 10_000 },
  ).toBe('CANVAS');
  await page.touchscreen.tap(10, 400);
  await page.touchscreen.tap(150, 400);
  expect(await seen(), 'the edge is guarded, the rest is not').toEqual(['10:true', '150:false']);

  /* CLOSED BY BACK — L16's own way out, and the only one a walk can take on
     every instrument: the Kalimba moves while it plays, so its × never holds
     still long enough for Playwright to call it clickable. */
  await page.goBack();
  await onStep(page, 'play');
  await page.touchscreen.tap(10, 400);
  expect(await seen(), 'the guard goes with the sheet').toEqual(['10:false']);
}
