/**
 * Back is one step — L16, in WebKit: the engine on every iPhone, where it was
 * reported. The walks are `backWalks.ts`; Chromium runs the first four in
 * `back.spec.ts`. The edge guard needs touch, so it runs as an iPhone.
 */
import { devices, test } from '@playwright/test';
import {
  backThroughListen, backThroughReflect, backThroughSelect, backThroughView, instrumentKeepsItsEdge,
} from './backWalks';

test.describe('back is one step (WebKit)', () => {
  test.setTimeout(180_000);

  test('Hören, and the dialog on Einsteigen', async ({ page }) => backThroughListen(page, 'de'));
  test('Auswählen: Back from the walk lands on the grid', async ({ page }) => backThroughSelect(page, 'de'));
  test('Ansehen: the × leaves no dead entry', async ({ page }) => backThroughView(page, 'de'));
  test('Reflektieren: a level is one Back, a close is a step back', async ({ page }) => backThroughReflect(page, 'de'));
});

/* `defaultBrowserType` is a project-level option and may not be set inside a
   file; the rest of the device is what makes this an iPhone. */
const { defaultBrowserType: _project, ...iphone } = devices['iPhone 15'];
void _project;

test.describe('an instrument keeps its left edge (WebKit, as an iPhone)', () => {
  test.use(iphone);
  test.setTimeout(120_000);

  for (const [name, cta] of [['Harfe', 'Zur Harfe'], ['Kalimba', 'Zur Kalimba'], ['Marimba', 'Zur Marimba']]) {
    test(name, async ({ page }) => instrumentKeepsItsEdge(page, 'de', name, cta));
  }
});
