/**
 * Back is one step — L16. The walks and the reason they exist are in
 * `backWalks.ts`; this file runs them in Chromium.
 *
 * German only, as `instruments.spec.ts` is: the subject is history, not copy,
 * and the Kalimba's button is German content.
 */
import { test } from '@playwright/test';
import {
  backThroughListen, backThroughReflect, backThroughSelect, backThroughView,
} from './backWalks';

test.describe('back is one step', () => {
  test.skip(({ locale }) => locale !== 'de-DE', 'German only — see the header');
  test.setTimeout(180_000);

  test('Hören, and the dialog on Einsteigen', async ({ page }) => backThroughListen(page, 'de'));
  test('Auswählen: Back from the walk lands on the grid', async ({ page }) => backThroughSelect(page, 'de'));
  test('Ansehen: the × leaves no dead entry', async ({ page }) => backThroughView(page, 'de'));
  test('Reflektieren: a level is one Back, a close is a step back', async ({ page }) => backThroughReflect(page, 'de'));
});
