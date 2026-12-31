import React from "react";
import { cn } from "./cn.js";

/** Spacing steps the kit allows (Tailwind scale). Anything else is a design smell. */
export type Space = 0 | 0.5 | 1 | 2 | 3 | 4 | 6 | 8 | 12 | 16;

// Full static class strings so Tailwind can detect them.
const GAP: Record<Space, string> = {
  0: "gap-0",
  0.5: "gap-0.5",
  1: "gap-1",
  2: "gap-2",
  3: "gap-3",
  4: "gap-4",
  6: "gap-6",
  8: "gap-8",
  12: "gap-12",
  16: "gap-16",
};

const ALIGN = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
  stretch: "items-stretch",
  baseline: "items-baseline",
} as const;

const JUSTIFY = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end",
  between: "justify-between",
} as const;

type Align = keyof typeof ALIGN;
type Justify = keyof typeof JUSTIFY;

export interface StackProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Space between children, in Tailwind steps. @default 4 */
  gap?: Space;
  /** Cross-axis (horizontal) alignment. @default "stretch" */
  align?: Align;
}

/**
 * Vertical flex column with a fixed gap. Use it instead of hand-written `flex flex-col gap-*` or margins on children.
 * @intent stack, vertical, column, spacing, gap, layout, list of blocks
 * @example <Stack gap={6}><Header /><Body /></Stack>
 */
export function Stack({ gap = 4, align = "stretch", className, ...props }: Readonly<StackProps>) {
  return <div className={cn("flex flex-col", GAP[gap], ALIGN[align], className)} {...props} />;
}

export interface InlineProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Space between children, in Tailwind steps. @default 2 */
  gap?: Space;
  /** Cross-axis (vertical) alignment. @default "center" */
  align?: Align;
  /** Main-axis (horizontal) distribution. @default "start" */
  justify?: Justify;
}

/**
 * Horizontal row that wraps, with a fixed gap. For button rows, tag lists and label + value pairs.
 * @intent inline, row, horizontal, buttons row, toolbar, tags, wrap, spacing, gap
 * @example <Inline justify="between"><h2>Title</h2><Button text="Add" /></Inline>
 */
export function Inline({ gap = 2, align = "center", justify = "start", className, ...props }: Readonly<InlineProps>) {
  return <div className={cn("flex flex-wrap", GAP[gap], ALIGN[align], JUSTIFY[justify], className)} {...props} />;
}

export interface GridProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Minimum column width in px: as many columns of at least this width as the row holds, and the items fill the row. @default 240 */
  minItemWidth?: number;
  /** Space between cells, in Tailwind steps. @default 4 */
  gap?: Space;
}

/**
 * Responsive grid: as many columns of at least `minItemWidth` as the row holds, with the items filling the row, so no empty column is left at its end. No breakpoints needed.
 * - Fewer items than fit share the row: 4 items of `minItemWidth={200}` in a 1120 px row are 268 px each.
 * - More items wrap at the same column width; the last row can be part full.
 * - One item alone takes half the row (the width it has beside a second item), or the whole row when two do not fit (a phone), so a lone card is never stretched across a desktop page.
 * - A column is never wider than the grid, so a `minItemWidth` larger than a narrow card does not push the page sideways.
 * - In a parent that sizes it to its content (a `Stack align="start"`), the grid is still at least `minItemWidth` wide (or its parent's width, when that is narrower), so a column never shrinks to its text.
 * @intent grid, cards grid, columns, responsive, auto-fit, auto-fill, dashboard layout, stat row, two-up, side by side
 * @example <Grid minItemWidth={200}>{stats.map((s) => <StatCard key={s.label} {...s} />)}</Grid>
 */
export function Grid({ minItemWidth = 240, gap = 4, className, style, ...props }: Readonly<GridProps>) {
  // auto-fit: tracks with no item collapse, so the items share the whole row (auto-fill kept them as empty columns).
  // A lone item would then span the row, so a grid whose only element child is one item switches, through the two
  // custom properties below, to auto-fill with tracks of at least 40% of the row: two tracks fit, the item takes one.
  // `:has()` counts rendered elements, so a fragment or a component that renders several items is not taken for one.
  // The defaults are set on every Grid, so a nested grid never inherits a lone outer grid's values. Without the
  // classes (an app whose Tailwind does not scan the kit), the fallbacks give plain auto-fit.
  // While a parent sizes the grid to its content, min(100%, ...) has no width to resolve against, so the column
  // would take its text's width (78 px for minItemWidth 200). The grid's own min-width, against its parent's width,
  // keeps minItemWidth as a floor there; in a parent of definite width the grid is wider than that and it does nothing.
  return (
    <div
      className={cn(
        "grid [--kit-grid-lone:0px] [--kit-grid-repeat:auto-fit]",
        "[&:has(>:only-child)]:[--kit-grid-lone:40%] [&:has(>:only-child)]:[--kit-grid-repeat:auto-fill]",
        GAP[gap],
        className,
      )}
      style={{
        minWidth: `min(100%, ${minItemWidth}px)`,
        ...style,
        gridTemplateColumns: `repeat(var(--kit-grid-repeat, auto-fit), minmax(min(100%, max(${minItemWidth}px, var(--kit-grid-lone, 0px))), 1fr))`,
      }}
      {...props}
    />
  );
}

// A slot React would render nothing for (undefined, null, true, false, "", a list or a fragment of only those) gets
// no wrapper either, so `nav={false}` and an empty `links.map(...)` leave no empty "Main" landmark. 0 is content.
const hasSlot = (slot: React.ReactNode): boolean => {
  if (Array.isArray(slot)) return slot.some(hasSlot);
  if (React.isValidElement(slot) && slot.type === React.Fragment)
    return hasSlot((slot.props as { children?: React.ReactNode }).children);
  return slot !== undefined && slot !== null && slot !== "" && typeof slot !== "boolean";
};

export interface SectionProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** Heading text. */
  title?: React.ReactNode;
  /** Muted line under the heading and actions row, the full width of the section. */
  description?: React.ReactNode;
  /** Buttons or links shown top-right, on the heading's row and centred on it (as in `Page`'s header). */
  actions?: React.ReactNode;
}

/**
 * Titled block of a page: heading, optional description and actions, then content.
 * The heading and the actions share one row and are centred on each other, as in `Page`'s header; the description
 * goes under that row. Actions without a title still sit on the right.
 * @intent section, heading, block, panel header, title with actions, group of content
 * @example <Section title="Active cases" actions={<Button text="New" />}><DataTable ... /></Section>
 */
export function Section({ title, description, actions, children, className, ...props }: Readonly<SectionProps>) {
  const hasTitle = hasSlot(title);
  const hasActions = hasSlot(actions);
  const hasHeadingRow = hasTitle || hasActions;
  const hasDescription = hasSlot(description);
  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      {(hasHeadingRow || hasDescription) && (
        <div className="flex flex-col gap-1">
          {hasHeadingRow && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {hasTitle && (
                <h2 className="text-klerosUIComponentsPrimaryText min-w-0 text-lg font-semibold [overflow-wrap:anywhere]">{title}</h2>
              )}
              {hasActions && (
                <div className={cn("flex flex-wrap items-center gap-2", !hasTitle && "ml-auto")}>
                  {actions}
                </div>
              )}
            </div>
          )}
          {hasDescription && (
            <p className="text-klerosUIComponentsSecondaryText text-sm [overflow-wrap:anywhere]">{description}</p>
          )}
        </div>
      )}
      {children}
    </div>
  );
}

export interface PageProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  /** Page heading. */
  title?: React.ReactNode;
  /** Buttons shown top-right of the header. */
  actions?: React.ReactNode;
  /** Space between the header and the children. @default 8 */
  gap?: Space;
}

// Page's centred column (max width and gutters). Container, and through it AppHeader, AppFooter and Band, use the same
// classes, so they line up with Page.
const CONTAINER = "mx-auto w-full max-w-6xl px-4 lg:px-8";

/**
 * Page container with an optional `title` and `actions`: centred, max width, responsive gutters, vertical padding. Renders a `main` element.
 * Actions without a title still sit on the right.
 * @intent page, container, wrapper, max width, centred layout, gutters, page title, screen
 * @example <Page title="Dashboard" actions={<Button text="Stake" />}><Section title="Overview">...</Section></Page>
 */
export function Page({ title, actions, gap = 8, children, className, ...props }: Readonly<PageProps>) {
  const hasTitle = hasSlot(title);
  const hasActions = hasSlot(actions);
  return (
    <main className={cn(CONTAINER, "flex flex-col py-8", GAP[gap], className)} {...props}>
      {(hasTitle || hasActions) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {hasTitle && (
            <h1 className="text-klerosUIComponentsPrimaryText min-w-0 text-2xl font-semibold [overflow-wrap:anywhere]">{title}</h1>
          )}
          {hasActions && (
            <div className={cn("flex flex-wrap items-center gap-2", !hasTitle && "ml-auto")}>{actions}</div>
          )}
        </div>
      )}
      {children}
    </main>
  );
}

export type ContainerProps = React.HTMLAttributes<HTMLDivElement>;

/**
 * Page's centred column (same max width and gutters, no vertical padding) on a `div`, so a header, footer or band lines up with `Page`.
 * `AppHeader`, `AppFooter` and `Band` already put their content in one; use it for other full-width rows.
 * @intent container, centred column, content width, max width, gutters, line up with page, wrapper
 * @example <div className="bg-klerosUIComponentsLightBackground"><Container className="py-4">...</Container></div>
 */
export function Container({ className, ...props }: Readonly<ContainerProps>) {
  return <div className={cn(CONTAINER, className)} {...props} />;
}

export type BandProps = React.HTMLAttributes<HTMLElement>;

/**
 * Full-width `section` (a hero, a stripe, a call to action) whose content sits in a `Container`; className styles the full-width row (background, padding). Vertical padding py-8 by default. Put it beside the `Page`, not inside it. `style.css` colours every `h1`, `h2` and `p` itself: on a coloured surface (a Band, a Card) put the text token class on each of them, not on a wrapper.
 * `Page` stops at its max width, so the Band goes between `AppHeader` and `Page`.
 * @intent band, full-width section, full bleed, hero, stripe, coloured section, banner row, landing section
 * @example <Band className="bg-klerosUIComponentsLightBackground py-12"><h1>Tidewatch</h1></Band>
 */
export function Band({ children, className, ...props }: Readonly<BandProps>) {
  return (
    <section className={cn("w-full py-8", className)} {...props}>
      <Container>{children}</Container>
    </section>
  );
}

// No children: the header's content is its three slots, and children would not be rendered.
export interface AppHeaderProps extends Omit<React.HTMLAttributes<HTMLElement>, "children"> {
  /** The app's name or logo, usually a link home. */
  brand?: React.ReactNode;
  /** Links to the app's screens: kit `Link` with `active`, or a router's Link with `linkClass`. Rendered in a `nav` named "Main"; on a phone it starts the row under the brand. */
  nav?: React.ReactNode;
  /** Controls at the right end (`ThemeToggle`, a connect button): on the nav's row, or under it when it is full. */
  actions?: React.ReactNode;
}

/**
 * Site header, above the `Page` and outside it: brand, nav and actions slots (each optional) in one row, in a `Container` so it lines up with `Page`; on a phone the brand has the first row, then the nav, then the actions at the right end.
 * Renders a `header` with a bottom border. Put it above the `Page`, outside it (in App), so a screen that returns its
 * own Page keeps it.
 * A slot that is undefined, null, false, "" or an empty list or fragment renders nothing, so
 * `nav={isSignedIn && links}` leaves no empty nav landmark.
 * It takes no children: everything goes in `brand`, `nav` or `actions`.
 * Tab goes brand, nav, actions, the order they are shown in at every width. On a phone (below Tailwind's `sm`, 640 px)
 * the actions share the nav's row (with no nav, the brand's) when both fit, else they go under it.
 * @intent app header, site header, top bar, nav bar, navigation, masthead, brand, logo, menu, header with links
 * @example <AppHeader brand="Tidewatch" nav={<Link href="/" active>Home</Link>} actions={<ThemeToggle />} />
 */
export function AppHeader({ brand, nav, actions, className, ...props }: Readonly<AppHeaderProps>) {
  const hasNav = hasSlot(nav);
  const brandClass = cn("text-klerosUIComponentsPrimaryText text-lg font-semibold", hasNav && "max-sm:basis-full");
  // The slots are shown in their DOM order (brand, nav, actions), which is the Tab order, so none is moved with
  // `order`. On a phone a brand followed by a nav takes a row of its own (max-sm:basis-full); the nav and the actions
  // then wrap in that order, the actions at the right end (ml-auto): beside the nav when both fit, else under it.
  return (
    <header className={cn("border-klerosUIComponentsStroke border-b", className)} {...props}>
      <Container className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
        {hasSlot(brand) && <div className={brandClass}>{brand}</div>}
        {hasNav && (
          <nav aria-label="Main" className="flex flex-wrap items-center gap-4">
            {nav}
          </nav>
        )}
        {hasSlot(actions) && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
      </Container>
    </header>
  );
}

export type AppFooterProps = React.HTMLAttributes<HTMLElement>;

/**
 * Site footer, below the `Page` and outside it: one wrapping row of small secondary text and links (kit `Link`, `ExternalLink`), in a `Container` so it lines up with `Page`.
 * Renders a `footer` with a top border and `mt-auto`, so in a full-height column (the starter's
 * `<Stack gap={0} className="min-h-screen">`) it sits at the bottom of a short page.
 * @intent app footer, site footer, page footer, credits, footer links, copyright, bottom bar
 * @example <AppFooter><span>© Kleros</span><ExternalLink href="https://docs.kleros.io">Docs</ExternalLink></AppFooter>
 */
export function AppFooter({ children, className, ...props }: Readonly<AppFooterProps>) {
  return (
    <footer className={cn("border-klerosUIComponentsStroke text-klerosUIComponentsSecondaryText mt-auto border-t text-sm", className)} {...props}>
      <Container className="flex flex-wrap items-center gap-x-6 gap-y-2 py-6">{children}</Container>
    </footer>
  );
}

export interface FormStackProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Buttons for the end of the form, secondary first and primary last (e.g. Cancel, Save), as a fragment or in one wrapper such as kit `Inline`: right-aligned in one row; full width on a phone. */
  actions?: React.ReactNode;
}

/**
 * Vertical stack of form fields with an optional actions row (secondary button first, primary last). Use inside the core `Form` or a plain `form`; in a `WizardShell` step, pass the fields alone (the shell is the form and its FormStack).
 * Actions: pass them secondary first, primary last, as a fragment or in one wrapper (`<Inline gap={2}>`). They sit right-aligned in one row. On a phone (below Tailwind's `sm`, 640 px) they are full width: one row when they fit, otherwise one per line with the primary on top, never two rows of different widths.
 * @intent form layout, fields, form actions, submit row, vertical form, field spacing, form buttons, cancel submit
 * @example <FormStack actions={<><Button variant="secondary" text="Cancel" /><Button text="Save" type="submit" /></>}><TextField label="Name" /></FormStack>
 */
export function FormStack({ actions, children, className, ...props }: Readonly<FormStackProps>) {
  // flex-wrap-reverse: a line that wraps goes above the first, so the primary (last) is on top. max-sm:*:grow makes
  // each action fill its line on a phone. Neither fights a class the library emits (a core Button is size-fit), so the
  // layout holds whatever order the app loads the library's CSS in. Actions in one wrapper element (kit Inline, a
  // div) would grow as one block while their buttons stayed at its start, left-aligned on a phone, so the wrapper's
  // own children grow and wrap the same way. A lone Button renders a <button>, not a div, so it is not touched.
  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      {children}
      {hasSlot(actions) && (
        <div className="flex flex-wrap-reverse items-center justify-end gap-2 max-sm:*:grow max-sm:[&>div:only-child]:flex-wrap-reverse max-sm:[&>div:only-child>*]:grow">
          {actions}
        </div>
      )}
    </div>
  );
}
