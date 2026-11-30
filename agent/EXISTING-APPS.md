# Existing apps: setup

For an app that already exists; a new app comes from `create`. The rules in `agent/AGENTS.md` hold here too. Do the
steps in order, in the app's own folder (`web/` in a monorepo, never the workspace root).

1. `npx -p @kleros/ui-components-library kleros-ui init`. From here the app's build runs `ui:check` first and stops
   until it passes. Add `npm run ui:check` as a CI step for any other `build*` script init names.
2. Tailwind 4.1.17 or later and the lint's Tailwind plugin:
   `npm install -D tailwindcss@^4.1.17 @tailwindcss/vite@^4.1.17 eslint-plugin-better-tailwindcss@^4.10.0`
   (`yarn add -D` in a Yarn workspace). Tailwind 3 or 4.0: move to 4.1.17 or later. An app that had no Tailwind also
   adds it to its Vite config: `import tailwindcss from "@tailwindcss/vite";` and `tailwindcss()` in `plugins`.
3. Create `src/index.css` with the starter's four lines when the app has no Tailwind entry (a CSS file with
   `@import "tailwindcss"`); otherwise give that entry the same four. `@source` is the library's folder as seen from
   the file: `../node_modules/...` in a single package, `../../node_modules/...` from `web/src` in a workspace that
   hoists the library (Court).
   ```css
   @import "tailwindcss";
   @import "@kleros/ui-components-library/theme.css";
   @source "../../node_modules/@kleros/ui-components-library";
   @custom-variant dark (&:where(.dark, .dark *));
   ```
   An entry that is not `src/index.css`: put its path in `"cssEntry"` in `kleros-ui.json` and run init again.
4. In the JS entry (`src/main.tsx`; Court: `src/app.tsx`), import the library's CSS first, then the Tailwind entry,
   then the app's own CSS. Never import `style.css` from a CSS file, and drop any separate `theme.css` import.
   ```ts
   import "@kleros/ui-components-library/style.css";
   import "./index.css";
   import "./styles/base-elements.css"; // the app's own CSS, after
   ```
5. Dark mode: an app with its own switch keeps it, as long as it sets the `dark` class on `<html>`. Don't add
   `applyInitialTheme()` there.
6. `npm run ui:baseline`, then `npm run ui:check`. The baseline records the app's existing lint errors, CSS rules and
   styled-components uses, and the check fails only on new ones. Fix what it still lists: setup problems are never
   baselined.

## Also
- Old CSS and styled-components code stay until a ticket is about that file.
- After a library update: `npx -p @kleros/ui-components-library kleros-ui sync`, then `npm run ui:baseline` once.
- TypeScript: the starter uses `"moduleResolution": "bundler"`. With `"node"`, set `"esModuleInterop": true`. `node16`
  and `nodenext` are not supported. On TS2550 for `.at()` or `.replaceAll()`, set
  `"target": "es2022", "lib": ["dom", "es2022"]`.
- Next.js: set `transpilePackages: ["@kleros/ui-components-library"]` in `next.config`.
- The lint config: init writes `kleros-ui.eslint.config.mjs` (`.mts` for a TypeScript config), which only `ui:check`
  and `ui:baseline` use. Leave the app's own `eslint.config.*` as it is.
  - init warned that it found no TypeScript parser: add `typescript-eslint` as a devDependency, delete
    `kleros-ui.eslint.config.mjs` and run init again.
  - The app's flat config is in a folder above (a monorepo root): import it in `kleros-ui.eslint.config.mjs` and put
    it in front of what `app` holds: `import root from "../eslint.config.mjs";` and
    `const app = [...[await root].flat(), /* init's entry, if any */];`. Keep the TypeScript parser entry init wrote.
    Restate any root block whose `files` or `ignores` name the app's folder (`web/src/**`) with patterns from the
    app's folder (`src/**`).
  - A `.eslintrc*` is not carried over.
- Folders linted: `src/`; with no `src/` (a Next.js `app/` router), those of `app/`, `pages/`, `components/`, `lib/`,
  `hooks/` and `utils/` that exist. For other folders, set `"lintDirs"` in `kleros-ui.json` (`["app", "lib"]`) and run
  init again.

## Old `eslint-disable` comments
**Apps whose `eslint-disable` comments name `no-restricted-syntax` or `no-restricted-imports`.** The lint preset
reports its restrictions as `kleros-ui/no-restricted-syntax` and `kleros-ui/no-restricted-imports`, and the core
`no-restricted-syntax` and `no-restricted-imports` stay the app's own rules. So an `eslint-disable` comment that names
`no-restricted-syntax` does not silence the preset (ESLint calls it unused, and `--fix` deletes it). `ui:check` prints
a note for each one, with the id to write instead (`kleros-ui/no-restricted-syntax`); a baseline with no `"version"`
(recorded before the preset used these ids) keeps such errors from failing until `npm run ui:baseline` runs again. For
a block comment (`/* eslint-disable no-restricted-syntax */`), write the `kleros-ui/` id in its `eslint-enable` too
(the note names that line): an enable that still names the core id does not end the disable, which then runs to the
end of the file. The notes come from ESLint's report of unused `eslint-disable` comments, so an app whose lint config
sets `reportUnusedDisableDirectives` to `"off"` gets none, and those errors fail: find the comments, their
`eslint-enable` lines included, with `grep -rnE 'eslint-(disable|enable).*[^/]no-restricted-' src`.
