# Agent guide: @kleros/ui-components-library

This file ships inside the package, so it matches the code in `node_modules`. Follow it over memory: most public code
is the old v2 API. It is short: read it whole.

## Setup, once per app
- New app: `npx -p @kleros/ui-components-library kleros-ui create my-app`. From a tarball, in the new folder:
  `echo '{}' > package.json`, `npm install ./x.tgz`, then `npx -p @kleros/ui-components-library kleros-ui create .`.
- Existing app whose `AGENTS.md` has no kleros-ui block: run `npx -p @kleros/ui-components-library kleros-ui init` in
  the app's own folder (`web/` in a monorepo) without asking first, do the steps in `agent/EXISTING-APPS.md`, and say
  in your summary what changed.
- After a library update: `npx -p @kleros/ui-components-library kleros-ui sync`, then
  `npx -p @kleros/ui-components-library kleros-ui init`.
- Never write the setup by hand. React 18 only.
- Tests in Vitest: its config needs
  `test: { environment: "jsdom", server: { deps: { inline: ["@kleros/ui-components-library"] } } }`. Without `inline`,
  importing the library or its kit fails with `Unknown file extension ".css"`.

## Workflow (every UI task)
1. Look each piece up in `agent/CATALOG.md` and in the app's `kleros-ui.json`. A row has the part's props, item shapes
   and traps. Build the screen from those parts in the file that renders it: parts laid out with classes are page code,
   however long. Split a long screen into functions in the same file, not into components.
2. Make a component only for a piece that is missing or repeated. Parts are the library's components, the kit's and
   the app's own. Plain HTML (`div`, `span`, `h2`) is elements, and react-aria's components are building blocks.
   A part that does the same job, under another name or without a prop you need, can do it: use it, and say in your
   summary what it lacked. Check this before both tests below. A part that does another job (a block where you need a
   line, a select where you need a menu of actions) cannot.
   - Missing: no part, alone or combined, can do it, because it needs behaviour of its own or an SVG it draws itself.
     Behaviour is only this list: state, an effect, a ref, keyboard or focus handling, ARIA that ties elements together
     (a generated id, a live region), or an overlay or menu built on react-aria because no part has one. With either, it
     is a component even when used once or in one file.
   - Repeated: the same two or more parts and elements, in the same order, rendered from two or more files. Data,
     props and children may differ. Repeated inside one file, it is a function in that file. Count files after
     moving the pieces that are not components into the files that render them.

   Everything else is page code, in particular: a piece used once that only arranges parts; one part, building block or
   element with the same props or classes in several places (write them in each place); a wrapper that only passes
   props, fixed or computed, to one part. Shared logic, such as a URL, a number format or a hook, is a plain function or
   hook. Name in your summary the parts you checked, then run
   `npx -p @kleros/ui-components-library kleros-ui new <Name> --kind ui|data|form --intent "search words, comma-separated"`
   and use it in each place. Read `agent/NEW-COMPONENT.md` before your first `new`.
3. Run `npm run ui:check` until it passes, then go through `agent/REVIEW.md`. Fix what the check lists: don't silence
   it with `eslint-disable`, and don't run `ui:baseline` to make it pass. On a type error, read the component's
   `.d.ts` under `dist/lib/` or `dist/kit/`.
4. When a part cannot do what you need, leave it and say so in your summary. Never invent a token, a palette or a
   spacing value.

## Parts
| Layer | Import from | Contents |
|---|---|---|
| Core | `@kleros/ui-components-library` | 43 components, plus `<Name>Props` and item types for most of them (`TabsItem`, `DropdownSelectItem`, `TimelineItem`), and `formatBigNumber` (a number as display text: fixed decimal places, rounding, `FormatOptions` separators) |
| Kit | `@kleros/ui-components-library/kit` | Layout: `Page`, `Container`, `Band`, `AppHeader`, `AppFooter`, `Section`, `Stack`, `Inline`, `Grid`, `FormStack`. State: `QueryState`, `Skeleton`, `Spinner`, `EmptyState`, `ErrorState`, `InfoCard`. Status: `StatusBadge`. Data: `StatCard`, `AddressDisplay`, `TokenAmount`, `DataTable`, `KeyValueList`, `Countdown`/`useCountdown`. Charts: `Sparkline`. Forms: `FormField`, `WizardShell`. App: `Link`, `linkClass`, `ExternalLink`, `HelpTooltip`, `ThemeToggle`, `applyInitialTheme`, `ChainGuard`. Helpers: `parseUnits`, `formatAmount`, `shortenAddress`, `useDarkMode`, `readToken`, `toneClasses`, `cn` |
| Recipes | `recipes/*.tsx` in this package | `evidence-list.tsx` (searchable paginated list, submit modal), `vote-form.tsx` (radio group, token amount, async submit), `case-page.tsx` (stat row, tabs, timeline; it returns its own `Page`, which replaces the starter's; the other two go inside the starter's). Copy one into your app and change it; never import from `recipes/` |

## Styling: Tailwind only
- Tailwind utility classes in `className`, the kit's layout parts and the library's components. Nothing else: no
  stylesheet besides the Tailwind entry as `create` wrote it and one theme file, no `<style>` block, stylesheet link or
  `style` attribute in `index.html`, no CSS modules, no CSS-in-JS.
- Colour, spacing, radius and type: the tokens and steps in `agent/LOOK.md`.
- A fixed size is a scale class (`w-64`, `max-w-2xl`, `w-1/2`), never brackets (`w-[317px]`, `[margin-top:13px]`).
  Inline `style` only for a size computed at runtime.
- Page background, text colour and colour scheme: classes on `<html>` and `<body>` in `index.html`.
- Never override a library component from CSS. Use its `className` or `inputProps`.
- An existing app's old CSS and styled-components code stay until a ticket is about that file.

## Themes
- An app's own colours: run `npx -p @kleros/ui-components-library kleros-ui theme` once, then edit the `src/theme.css`
  it writes. Uncomment a token's line and set its value.
- Set a token on `:root` and on `:root.dark`: one set only on `:root` keeps the library's dark value.
- Never set a token anywhere else: not in another stylesheet, not from code (a `style` object or `style.setProperty`),
  not from a class (`[--klerosUIComponentsPrimaryBlue:...]`).
- One theme per app, for the whole page.
- Check text contrast in light and in dark (4.5:1). The library's own light theme has gaps
  (kleros/ui-components-library#120).

## Traps
`tsc` and the lint do not catch these.
- An app with a wallet: a "wrong network" message alone leaves the user stuck. Put the kit's `ChainGuard` around what
  needs the wallet (it has the connect and the switch button), or add a switch button of your own.
- Votes, tallies, rulings and appeals: always list ruling 0, "Refuse to arbitrate", with its count and share, even at 0
  votes. Add it yourself only when no answer has id 0.
- Court periods as `StatusBadge` tones: evidence info, commit neutral, vote accent, appeal warning, execution success.
