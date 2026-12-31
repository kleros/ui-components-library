<p align="center">
  <a href="https://kleros.io">
    <img alt="Kleros" src="https://github.com/kleros/court/blob/master/public/icon-512.png?raw=true" width="128">
  </a>
</p>

<h1 align="center">Kleros UI Components Library</h1>

<p align="center">
  <a href="https://conventionalcommits.org"><img src="https://img.shields.io/badge/Conventional%20Commits-1.0.0-yellow.svg" alt="Conventional Commits"></a>
  <a href="http://commitizen.github.io/cz-cli/"><img src="https://img.shields.io/badge/commitizen-friendly-brightgreen.svg" alt="Commitizen Friendly"></a>
  <a href="https://github.com/prettier/prettier"><img src="https://img.shields.io/badge/styled_with-prettier-ff69b4.svg" alt="Styled with Prettier"></a>
</p>

**AI coding agents:** read [agent/AGENTS.md](agent/AGENTS.md) before the rest of this page. It is the guide. This
README is for people.

React components for the Kleros design system, built with React 18, TypeScript, Tailwind CSS 4 and
react-aria-components. See them in [Storybook](https://kleros-v2-ui-storybook.netlify.app).

**This is v3.** v2's `styled-components`, `ThemeProvider` and `lightTheme`/`darkTheme` are gone. Check the major in
your `package.json` before you copy code from older apps.

**The kit, the `kleros-ui` command and the agent guide are in beta, as `0.0.0-ui-system.*`.** Until they are in the
stable release, write `@kleros/ui-components-library@beta` in the commands below.

## Quick start

**New app:**

```bash
npx -p @kleros/ui-components-library kleros-ui create my-app
cd my-app && npm run dev
```

**Existing app**, in the app's own folder (`web/` in a monorepo):

```bash
npm install @kleros/ui-components-library
npx -p @kleros/ui-components-library kleros-ui init
```

Then add the setup below and follow [agent/EXISTING-APPS.md](agent/EXISTING-APPS.md).

**Working with a coding agent:** `create` and `init` add a block to the app's `AGENTS.md` that sends the agent to
this package's guide. You don't need to tell it anything else.

## Setup

`create` writes this. An existing app adds it:

1. In your JS entry, before your own CSS, so your responsive classes win:

   ```ts
   import "@kleros/ui-components-library/style.css";
   ```

2. Your Tailwind entry (`src/index.css`): these four lines, plus your theme import when the app has one, and nothing else.
   Use Tailwind 4.1.17 or later:

   ```css
   @import "tailwindcss";
   @import "@kleros/ui-components-library/theme.css";
   @source "../node_modules/@kleros/ui-components-library";
   @custom-variant dark (&:where(.dark, .dark *));
   ```

Dark mode is a `dark` class on `<html>`. Your own colours go in one theme file that `kleros-ui theme` writes.

## Example

```tsx
import { useState } from "react";
import { AlertMessage, Button, TextField } from "@kleros/ui-components-library";

export function MyComponent() {
  const [name, setName] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <TextField label="Username" value={name} onChange={setName} />
      <Button text="Submit" isDisabled={!name} onPress={() => setSent(true)} />
      {sent && <AlertMessage variant="success" title="Saved" msg="Done." />}
    </div>
  );
}
```

How it differs from most React libraries: `Button` and `Tag` need `text`, handlers are `onPress` and `callback`,
disabled is `isDisabled`, and alerts are `AlertMessage` with `variant`, `title` and `msg`.

## Commands

Run the CLI commands as `npx -p @kleros/ui-components-library kleros-ui <command>`. `ui:check` and `ui:baseline` are npm scripts that `init` adds.

| Command                            | What it does                                                                                                            |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `create <dir>`                     | Makes a new app from the starter, installs it and runs `init`                                                           |
| `init`                             | Sets up an existing app: the `AGENTS.md` block, the check scripts, the lint preset, and the check in front of the build |
| `npm run ui:check`                 | Type-check, look lint, CSS scan and component registry                                                                  |
| `npm run ui:baseline`              | Records an existing app's current findings, so `ui:check` fails only on new code                                        |
| `theme`                            | Writes `src/theme.css` for the app's own colours                                                                        |
| `new <Name> --kind ui\|data\|form` | Makes a component in `src/components` and registers it                                                                  |
| `sync`                             | Rewrites the `AGENTS.md` block after a library update                                                                   |

## Requirements

- React 18. React 19 is not supported yet.
- Tailwind CSS 4: `^4.0.11` for the components, 4.1.17 or later for the kit and the lint preset.
- Next.js: add `transpilePackages: ["@kleros/ui-components-library"]` to `next.config`. Without it the build fails.
- ES modules only: use it through a bundler such as Vite or Next.js. `require()` does not work.
- The CLI runs on macOS, Linux and WSL, not on native Windows.

## More

- [agent/AGENTS.md](agent/AGENTS.md): the full guide (rules, workflow, layout, themes, traps).
- [agent/EXISTING-APPS.md](agent/EXISTING-APPS.md): the setup steps for an app that already exists.
- [agent/CATALOG.md](agent/CATALOG.md): every component, the kit and the known gaps.
- [agent/LOOK.md](agent/LOOK.md): which token goes where.
- [agent/REVIEW.md](agent/REVIEW.md): the checklist for reviewing a pull request.
- [CONTRIBUTING.md](https://github.com/kleros/ui-components-library/blob/main/CONTRIBUTING.md): working on this library, tests, visual regression and publishing.
- [CHANGELOG.md](CHANGELOG.md)

## License

MIT. See [LICENSE](LICENSE).
