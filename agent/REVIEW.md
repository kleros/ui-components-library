# Reviewing a pull request in an app on @kleros/ui-components-library

Go through this list on every pull request that touches UI. Each "no" is a change to request. The commands compare the
branch with `main`: use the pull request's base branch if it is another.

## 1. The setup was made by `create` or `init`, not by hand
- `package.json` has `"ui:check": "kleros-ui check"` and `"ui:baseline": "kleros-ui baseline"`, and its build runs the
  check first: `kleros-ui check --build && ` in front of the build in an app `create` made, `kleros-ui check && ` in
  front of the build in an app `init` set up (after its code generator, if it has one).
- `kleros-ui.json` is at the app root, with `cssEntry` and `components` (and `theme` when the app has a theme).
- The lint config: an existing app keeps its own `eslint.config.*`, with init's `kleros-ui.eslint.config.mjs` (`.mts` for a TypeScript config) beside it. In an app `create` made, the `eslint.config.*` starts with `// Managed by kleros-ui init:`.
- The JS entry imports `@kleros/ui-components-library/style.css` first, then the Tailwind entry.
- The Tailwind entry is the starter's four lines: the `tailwindcss` import, the library's `theme.css` import, `@source`
  and the `dark` variant, plus `@import "./theme.css";` when the app has a theme. `@source` is the library's folder as
  seen from the entry: `../../node_modules/@kleros/ui-components-library` in a workspace that hoists it. In an existing
  app, ask only about CSS the pull request adds to the entry.

Fix: `npx -p @kleros/ui-components-library kleros-ui create` for a new app; for an existing one,
`npx -p @kleros/ui-components-library kleros-ui init` and the steps in `agent/EXISTING-APPS.md`.

## 2. `ui:check` passes
- Run `npm run ui:check` on the branch. It prints `ui:check passed`.
- On a pull request from outside the team, run it only in a CI job that has no secrets (on GitHub, a `pull_request`
  job, not `pull_request_target`) or in a throwaway container: the check runs the branch's own scripts, ESLint configs
  and Tailwind plugins.
- The app's CI runs `npm run ui:check` on every pull request.
- In an existing app, `kleros-ui-baseline.json` does not grow. Ask why if it does.

Fix: what each message names.

## 3. Tokens are redefined only in the theme file
- No `--klerosUIComponents*` or `--color-klerosUIComponents*` value is set outside the file that `kleros-ui.json`
  names under `"theme"` (default `src/theme.css`). `ui:check` finds one in a stylesheet. Only the review finds one set
  from code (a `style` object or `style.setProperty`) or by a class (`[--klerosUIComponentsPrimaryBlue:...]`).
- Run this in the app's folder (where `kleros-ui.json` is). It lists every added line outside the theme file that
  names a token, other than inside `var()` or Tailwind's `bg-(--...)` form. A comment or a `getPropertyValue` read is
  fine. It cannot see a name built in code (`"--" + name`). It reads the theme path from `main`, so a pull request
  that adds or moves the theme file shows that file's lines: check them as the theme.
  ```sh
  theme=$(git show main:./kleros-ui.json 2>/dev/null | node -e 'try { const t = JSON.parse(require("fs").readFileSync(0, "utf8")).theme; if (typeof t === "string") console.log(t) } catch {}')
  [ -f "$theme" ] && git ls-files --error-unmatch -- ":(literal)$theme" >/dev/null 2>&1 || theme=src/theme.css
  git diff main...HEAD -- . ":(exclude,literal)$theme" | awk '/^\+/ { s = $0; gsub(/(var\([[:space:]]*|-\()--(color-)?klerosUIComponents[A-Za-z]+/, "", s); if (s ~ /--(color-)?klerosUIComponents/) print }'
  ```
- A change to the theme file says its contrast was checked, in light and in dark (4.5:1 for text).

Fix: move the value into the theme file. `npx -p @kleros/ui-components-library kleros-ui theme` writes one.

## 4. New components are needed and registered
- No part already does the job of a new folder under `src/components/`: not a component of the library, the kit or the
  app under another name, and not one that only lacks a prop. `agent/AGENTS.md` (Workflow, step 2) checks this before
  the two tests of the next line, so state or an effect does not turn a second copy of a part into a component.
- Each new folder is then missing or repeated, as that step says: it has state, an effect, a ref, keyboard or focus
  handling, ARIA wiring, a react-aria overlay or an SVG of its own, or the same two or more parts and elements, in the
  same order, are rendered from two or more files. One rendered once that only arranges parts, a wrapper that only
  passes props to one part, or one part with the same props or classes in several files is not a component.
- Each new folder has an entry in `kleros-ui.json` `components`, with `"intent"` words that someone would search for.
- The same two or more parts and elements, in the same order, rendered from two or more files are one named component,
  not copied markup.
- `ui:check` prints no note of components outside `src/components/`. It lists each one there that draws its own SVG or
  that two or more files render: judge each as a new folder, by the lines above.

Fix: move a component that is not needed back into the file that renders it, then delete its folder and its entry in
`kleros-ui.json` `components`: `ui:check` does not notice an entry whose folder is gone. Otherwise
`npx -p @kleros/ui-components-library kleros-ui new <Name> --kind ui|data|form --intent "words"`, or fill the entry's
`intent` array.

## 5. No raw controls
- New code uses the library's parts, not `<button>`, `<input>`, `<select>`, `<textarea>`, `<dialog>`, `<progress>`,
  `<table>` or `<details>`, and `Copiable`, not `navigator.clipboard`. This lists the added lines with one of those tags:
  ```sh
  git diff main...HEAD -- '*.tsx' '*.jsx' | grep -E '^\+.*<(button|input|select|textarea|dialog|progress|table|details)([[:space:]/>]|$)'
  ```
- Ask why for each `eslint-disable` or `/* eslint <rule>: "off" */` comment the branch adds, a reason after ` -- `
  included. This lists them:
  ```sh
  git diff main...HEAD -- '*.ts' '*.tsx' '*.mts' '*.cts' '*.js' '*.jsx' '*.mjs' '*.cjs' | grep -E '^\+.*(eslint-(disable|enable)|/\*[[:space:]]*eslint([[:space:]]|$))'
  ```

Fix: the component the lint message names (`agent/CATALOG.md` lists them all).

## What the check cannot see
- The right part for each role: no hand-built stat tile, table, header, footer, link or disclosure where
  `agent/CATALOG.md` has one.
- The look, in light and in dark (`agent/LOOK.md`).
- Keyboard use: Tab reaches every control in order, and each one works with Enter or Space.
