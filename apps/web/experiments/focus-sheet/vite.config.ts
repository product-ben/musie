/**
 * Experiment „Fokus-Sheet“ (Ben, 2026-11-26; built as „Vollbild“): the listen
 * step's overview, and the new focus sheet (Figma page 30) with a picture to
 * play with. Its own Vite build, outside the app's route table, the way
 * Reflexion and Duett are built (Reflexion's vite.config.ts says why).
 *
 * It renders the app's REAL `SessionListen` for the overview; `apps/web/src`
 * is not edited. The focus sheet is the experiment's own (`src/Hoeren.tsx`).
 *
 * VERSIONS (rule 10): this source builds the CURRENT version only. Each older
 * one is a static snapshot of its build in apps/web/public, beside it —
 * 261127-1218 (fullscreen, one random effect) is the first.
 *
 * THE SHIM RULE is Reflexion's: `src/shims/<path with / as __>.ts` replaces
 * `apps/web/src/<path>` for every importer outside `src/shims/`, and a shim can
 * still `export * from` the real module to keep what it does not override.
 *
 * dev:   pnpm --filter web experiment:focus-sheet:dev  → http://localhost:5184/
 * build: chained into `pnpm --filter web build` → dist/experiments/focus-sheet/261130-1149/index.html
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, mergeConfig } from 'vite';
import type { Plugin } from 'vite';
import appConfig from '../../vite.config';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(HERE, '../..');
const APP_SRC = path.join(APP_ROOT, 'src');
const SHIMS = path.join(HERE, 'src', 'shims');
/** The version folder (CLAUDE.md rule 10: /experiments/<name>/<yymmdd-hhmm>/). The effect pages
    live beside it in apps/web/public, at the same path — see src/effect.ts. */
const STAMP = '261130-1149';
const OUT = path.join(APP_ROOT, 'dist', 'experiments', 'focus-sheet', STAMP);

function shimTable(): Map<string, string> {
  const table = new Map<string, string>();
  for (const file of fs.readdirSync(SHIMS)) {
    const match = /^(.+)\.tsx?$/.exec(file);
    if (match !== null) table.set(match[1].split('__').join('/'), path.join(SHIMS, file));
  }
  return table;
}

function shims(): Plugin {
  return {
    name: 'focus-sheet-shims',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (importer === undefined || importer.startsWith(SHIMS)) return null;
      if (!source.startsWith('.') && !source.startsWith('/')) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (resolved === null || !resolved.id.startsWith(APP_SRC)) return null;
      const rel = path.relative(APP_SRC, resolved.id).replace(/\.(ts|tsx)$/, '');
      return shimTable().get(rel) ?? null;
    },
  };
}

/**
 * THE OVERVIEW'S WAY ON, PATCHED AT BUILD TIME — src/reflect.ts says why.
 * The real `SessionListen` keeps its button disabled until the minimum is
 * met; here it reads the page's flag, and both states carry Ben's label.
 * Exact text or a failed build: a silent miss would test the wrong thing.
 */
const LISTEN_STEP = path.join(APP_SRC, 'components', 'SessionListen.tsx');
const REFLECT_MODULE = path.join(HERE, 'src', 'reflect.ts');
const CTA = `        <Button
          variant={met ? 'primary' : 'secondary'}
          disabled={!met}
          wrap
          onClick={onAdvance}
        >
          {met ? t('session.listen.start') : t('session.listen.startLocked')}
        </Button>`;
const CTA_PATCHED = `        <Button
          variant={met ? 'primary' : 'secondary'}
          disabled={!met && !focusSheetReflectEarly()}
          wrap
          onClick={onAdvance}
        >
          {met || focusSheetReflectEarly() ? FOCUS_SHEET_REFLECT_LABEL : t('session.listen.startLocked')}
        </Button>`;

/* In `load`, not `transform`: the app's React plugin is a `pre` transform too
   and runs first, so by `transform` the JSX is already compiled — measured,
   the guard fired on the first try. `load` reads the file before anyone. */
function reflectEarly(): Plugin {
  return {
    name: 'focus-sheet-reflect-early',
    enforce: 'pre',
    load(id) {
      if (id.split('?')[0] !== LISTEN_STEP) return null;
      this.addWatchFile(LISTEN_STEP);
      const code = fs.readFileSync(LISTEN_STEP, 'utf8');
      if (!code.includes(CTA)) {
        this.error('focus-sheet: the overview button in SessionListen.tsx changed — update CTA in vite.config.ts');
      }
      const header = `import { reflectEarly as focusSheetReflectEarly, REFLECT_LABEL as FOCUS_SHEET_REFLECT_LABEL } from ${JSON.stringify(REFLECT_MODULE)};\n`;
      return header + code.replace(CTA, CTA_PATCHED);
    },
  };
}

/** The variants' own folders — the same list as SUBPAGES in src/variant.ts.
    One built page, copied into each; the page reads its variant from the path. */
const SUBPAGES = ['harfe', 'text'];

function subpages(): Plugin {
  return {
    name: 'focus-sheet-subpages',
    apply: 'build',
    closeBundle() {
      const built = path.join(OUT, 'index.html');
      if (!fs.existsSync(built)) return;
      const html = fs.readFileSync(built, 'utf8');
      for (const page of SUBPAGES) {
        fs.mkdirSync(path.join(OUT, page), { recursive: true });
        fs.writeFileSync(path.join(OUT, page, 'index.html'), html);
      }
    },
  };
}

export default defineConfig(({ command }) =>
  mergeConfig(appConfig, {
    root: HERE,
    envDir: APP_ROOT,
    /* Dev serves at the site root so /assets and /experiments/reflexion/media
       resolve exactly as on musie.org; the build lives under its own folder. */
    base: command === 'build' ? `/experiments/focus-sheet/${STAMP}/` : '/',
    publicDir: command === 'build' ? false : path.join(APP_ROOT, 'public'),
    plugins: [shims(), reflectEarly(), subpages()],
    server: { port: 5184, strictPort: true },
    preview: { port: 5185 },
    build: {
      outDir: OUT,
      /* The app's build ran first and owns dist/. */
      emptyOutDir: false,
    },
  }),
);
