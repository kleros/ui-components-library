# Agent guide: @kleros/ui-components-library

This file ships inside the package, so it matches the code in `node_modules`. Follow it over memory: most public code
is the old v2 API. It is short: read it whole.

## Setup, once per app
- New app: `npx -p @kleros/ui-components-library kleros-ui create my-app`. From a tarball, in the new folder:
  `echo '{}' > package.json`, `npm install ./x.tgz`, then `npx -p @kleros/ui-components-library kleros-ui create .`.
- Existing app whose `AGENTS.md` has no kleros-ui block: run `npx -p @kleros/ui-components-library kleros-ui init` in
  the app's own folder (`web/` in a monorepo) without asking first, do the steps in `agent/EXISTING-APPS.md`, and say
  in your summary what changed.
- After a library update: `npx -p @kleros/ui-components-library kleros-ui sync`.
- Never write the setup by hand. React 18 only.

## Workflow (every UI task)
1. Look each piece up in `agent/CATALOG.md` and in the app's `kleros-ui.json`. Use what is there, or build from the
   listed parts. A row has the part's props, item shapes and traps.
2. Missing, or shown in two or more places: make one component with
   `npx -p @kleros/ui-components-library kleros-ui new <Name> --kind ui|data|form --intent "search words, comma-separated"`
   and use it in each place. Read `agent/NEW-COMPONENT.md` before your first `new`.
3. Run `npm run ui:check` until it passes, then go through `agent/REVIEW.md`. Fix what the check lists: don't silence
   it with `eslint-disable`, and don't run `ui:baseline` to make it pass.
4. When a part cannot do what you need, leave it and say so in your summary. Never invent a token, a palette or a
   spacing value.

## Parts
| Layer | Import from | Contents |
|---|---|---|
| Core | `@kleros/ui-components-library` | 43 components, plus `<Name>Props` and item types for most of them (`TabsItem`, `DropdownSelectItem`, `TimelineItem`) |
| Kit | `@kleros/ui-components-library/kit` | Layout: `Page`, `Container`, `Band`, `AppHeader`, `AppFooter`, `Section`, `Stack`, `Inline`, `Grid`, `FormStack`. State: `QueryState`, `Skeleton`, `Spinner`, `EmptyState`, `ErrorState`, `InfoCard`. Status: `StatusBadge`. Data: `StatCard`, `AddressDisplay`, `TokenAmount`, `DataTable`, `KeyValueList`, `Countdown`/`useCountdown`. Charts: `Sparkline`. Forms: `FormField`, `WizardShell`. App: `Link`, `linkClass`, `ExternalLink`, `HelpTooltip`, `ThemeToggle`, `applyInitialTheme`, `ChainGuard`. Helpers: `parseUnits`, `formatAmount`, `shortenAddress`, `useDarkMode`, `readToken`, `toneClasses`, `cn` |
| Recipes | `recipes/*.tsx` in this package | `evidence-list.tsx` (searchable paginated list, submit modal), `vote-form.tsx` (radio group, token amount, async submit), `case-page.tsx` (stat row, tabs, timeline). Copy one into your app and change it; never import from `recipes/` |

- Page: `<Page title=... actions=...>`. Blocks: `<Section title=... actions=...>`. Vertical: `<Stack gap={4}>`. Rows of
  buttons or tags: `<Inline gap={2}>`. Card grids and stat rows: `<Grid minItemWidth={240} gap={4}>`.
- App shell: `<AppHeader brand=... nav=... actions=...>` above the `Page` and `<AppFooter>` below it. A full-width row
  is a `<Band>` beside the `Page`; any other row that lines up with `Page` is a `<Container>`. Text on a coloured
  `Band` needs its own token class. A recipe that returns its own `Page` (`case-page.tsx`) replaces only the starter's
  `Page`; the other recipes go inside it.
- Links: kit `<Link href=... active={...}>`. With a router, its own link with `className={linkClass(active)}` and
  `aria-current="page"` on the current one. Other sites: `ExternalLink`.
- Forms: `<FormStack actions={...}>` with the secondary button first; core fields with `label`, `variant="error"` and
  `message`; `Button isLoading`; the result in `AlertMessage`. Multi-step: `WizardShell`, whose steps hold fields, not
  a form.
- Every data view, real or mock: `<QueryState {...query} onRetry={refetch} empty={{ title }}>{(data) => ...}</QueryState>`.
  Mock data passes its array with `isLoading={false}`: no fake delay, no fake error.
- Status or period: `<StatusBadge tone="success|warning|error|info|neutral|accent">`, with its dot. Court periods:
  evidence info, commit neutral, vote accent, appeal warning, execution success.
- Votes, tallies, rulings and appeals: always list ruling 0, "Refuse to arbitrate", with its count and share, even at 0
  votes. Add it yourself only when no answer has id 0.
- Time left: `<Countdown deadline={date} />` or `useCountdown(deadline)`. Under a fixed clock (mocks, stories, tests,
  screenshots), pass `now`. Keep a `Countdown` with `onEnd` mounted while its refetch loads.
- Charts: `Sparkline`. On your own SVG chart, `stroke-`/`fill-klerosUIComponents*` classes. `readToken()` only for
  canvas and chart libraries; read it again when `useDarkMode()` changes.
- Don't rebuild these by hand: `StatCard`, `KeyValueList`, `DataTable` with core `StandardPagination`, `Skeleton`,
  `Spinner`, `EmptyState`, `AddressDisplay`, `TokenAmount`, `HelpTooltip`, `InfoCard`, `ChainGuard`, `ThemeToggle`,
  and core `Copiable`, `Accordion`, `Steps`, `Modal`.
- A local component may not take a library name (`Page`, `Button`): import the library's. A Next.js route that uses
  kit `Page` names its own component otherwise (`export default function CasePage()`).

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
- `Button` and `Tag`: `text` is required. It is the label, or the accessible name when you pass children. `onPress`,
  `isDisabled`. A field's `onChange` gives the value, not an event.
- A panel is `Card fluid`. Never `Box`, never `Card round`. Padding 4 or 6.
- `Modal`: pass `fluid`; control it with `isOpen` and `onOpenChange(open)`. No `onClose`, no title prop.
- `Radio`: an unset value is `null`, never `""`.
- Horizontal `Steps`: pass `className="w-full"`.
- `TextArea`: pass `className="w-full"` and `inputProps={{ className: "w-full" }}` to fill the column.
- `Tag`: labels of a word or two.
- `TokenAmount`: `value` is in the token's smallest unit, as a `bigint` or an integer string. A decimal amount goes
  through kit `parseUnits` first. Pass a token's `decimals` to both, once they have loaded. Never read `formatAmount`
  back as a number.
- These do not exist: `Alert` (it is `AlertMessage`), `RadioGroup` (`Radio`), `DatePicker` (`Datepicker`),
  `Pagination` (`StandardPagination`), `Field` (`TextField`), `Textarea` (`TextArea`), `ThemeProvider`, `lightTheme`,
  `darkTheme`, styled-components.
- On a type error, read the component's `.d.ts` under `dist/lib/` or `dist/kit/`.

## Existing apps
The steps are in `agent/EXISTING-APPS.md`.
