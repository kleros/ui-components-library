import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Button, Card, Switch, Tooltip } from "@kleros/ui-components-library";
import { cn } from "./cn.js";
import { Spinner } from "./feedback.js";

export interface ExternalLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: React.ReactNode;
  /** The trailing arrow icon; false hides it (a link whose design has its own icon, or none). @default true */
  arrow?: boolean;
}

/**
 * Link that opens in a new tab with `rel="noopener noreferrer"` and a trailing arrow icon (`arrow={false}` hides it).
 * Underlined at rest, so in running text it is told apart by more than its colour (in the dark theme PrimaryBlue is
 * close to the text colour). The arrow is an inline SVG in the link's colour (a text glyph turned into a colour emoji
 * with some fonts), hidden from screen readers, so the link's name is its text alone. `target` and `rel` can be
 * overridden through props.
 * @example <ExternalLink href="https://docs.kleros.io">Docs</ExternalLink>
 */
export function ExternalLink({ href, children, arrow = true, className, ...props }: Readonly<ExternalLinkProps>) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn("text-klerosUIComponentsPrimaryBlue underline", className)} {...props}>
      {children}
      {arrow && (
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="ml-1 inline size-[0.75em] align-baseline"
        >
          <path d="M3 13 13 3M5 3h8v8" />
        </svg>
      )}
    </a>
  );
}

// Full static class strings so Tailwind can detect them. The active link keeps its colour and weight (bold would shift
// the nav items after it) and gains an underline, so the current page is not shown by colour alone.
const LINK =
  "text-klerosUIComponentsPrimaryBlue rounded-base hover:underline focus-visible:outline-klerosUIComponentsPrimaryBlue focus-visible:outline-2 focus-visible:outline-offset-2";
const LINK_ACTIVE = `${LINK} underline underline-offset-4`;

/**
 * The classes of kit `Link`, for a router's own link component, so the kit takes no router dependency.
 * @param active the link points at the current page: adds the active look (set `aria-current="page"` too; React
 *   Router's NavLink does that itself).
 * @example <NavLink to="/cases" className={({ isActive }) => linkClass(isActive)}>Cases</NavLink>
 */
export function linkClass(active = false): string {
  return active ? LINK_ACTIVE : LINK;
}

export interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  /** The link points at the current page: sets `aria-current="page"` and the active look (underlined). @default false */
  active?: boolean;
}

/**
 * In-app link (a styled `a`), for nav items and links between screens; `active` marks the current page (aria-current="page"). With a router, use its Link with `linkClass(active)` and `aria-current="page"` on the current one.
 * PrimaryBlue, underlined on hover and when active, with a focus ring. For a link to another site use `ExternalLink`.
 * @intent link, in-app link, nav link, navigation link, menu link, current page, active link, router link, anchor
 * @example <Link href="#/cases" active={route === "cases"}>Cases</Link>
 */
export function Link({ active = false, className, ...props }: Readonly<LinkProps>) {
  return <a aria-current={active ? "page" : undefined} className={cn(linkClass(active), className)} {...props} />;
}

export interface HelpTooltipProps {
  /** The help text. */
  text: string;
  /**
   * The label the "?" sits next to. Plain text (strings and numbers) also names the "?" for screen readers,
   * "About <label>"; any other content gives it the name "More information".
   */
  children: React.ReactNode;
  place?: "top" | "bottom" | "left" | "right";
}

// The label's text when it is strings and numbers only, else "".
function plainText(label: React.ReactNode): string {
  const parts = React.Children.toArray(label);
  return parts.every((p) => typeof p === "string" || typeof p === "number") ? parts.join("").trim() : "";
}

// A label of words only: plain text, alone or in one of these tags with no style of its own. It can wrap like a
// sentence, with the "?" after its last word. Any other label (an icon beside text, say) stays a flex row.
const TEXT_TAGS = new Set<unknown>(["strong", "b", "em", "i", "span"]);
function isWords(label: React.ReactNode): boolean {
  if (!React.isValidElement<React.HTMLAttributes<HTMLElement>>(label)) return plainText(label) !== "";
  const { children, className, style } = label.props;
  return TEXT_TAGS.has(label.type) && !className && !style && plainText(children) !== "";
}

/**
 * A label followed by a "?" that shows help on hover, focus or a tap (core `Tooltip`). A second tap, or a tap elsewhere,
 * closes it.
 * The "?" is named after the label ("About Coherence", or "More information" when the label is not plain text) and
 * carries the help text as its description.
 * When a plain-text label wraps, the "?" stays beside its last word. To style such a label, put the classes on the
 * element around the `HelpTooltip`.
 * @example <HelpTooltip text="Share of your votes that matched the final ruling.">Coherence</HelpTooltip>
 */
export function HelpTooltip({ text, children, place = "top" }: Readonly<HelpTooltipProps>) {
  const plain = plainText(children);
  const words = isWords(children);
  const [open, setOpen] = useState(false);
  const mark = useRef<HTMLSpanElement>(null);
  const isTouch = useRef(false);

  // A finger has no hover to end, so a tap anywhere else closes the help.
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.pointerType === "touch" && !mark.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside, true);
    return () => document.removeEventListener("pointerdown", closeOutside, true);
  }, [open]);

  // inline-flex: the core wrapper is a block div, whose line box would set the "?" on the baseline, below the label's
  // centre. After words it hangs from the top of the last line, half the spare line height down: the centre too.
  // The name says what the "?" explains; the help text stays its description.
  const trigger = (
    <Tooltip
      text={text}
      place={place}
      isOpen={open}
      onOpenChange={setOpen}
      wrapperProps={{
        className: cn("inline-flex", words && "-ms-4 mt-[calc((1lh-1rem)/2)] align-top"),
        "aria-label": plain ? `About ${plain}` : "More information",
        "aria-description": text,
        // react-aria closes a tooltip as a press starts and opens none for a touch. Here the press leaves it as it was,
        // and the click decides: a tap opens or closes it, a mouse click keeps it open.
        onPointerDown: (event) => {
          isTouch.current = event.pointerType === "touch";
          setOpen(open);
        },
        onClick: () => setOpen(isTouch.current ? !open : true),
      }}
    >
      {/* The ::after makes the 16px circle a 24px target. */}
      <span
        ref={mark}
        className="border-klerosUIComponentsSecondaryText text-klerosUIComponentsSecondaryText relative inline-flex size-4 items-center justify-center rounded-full border text-xs leading-none after:absolute after:-inset-1.25 after:content-['']"
      >
        ?
      </span>
    </Tooltip>
  );
  return (
    <span className="inline-flex min-h-4 items-center gap-1">
      {words ? (
        // The padding holds the gap and the place of the "?", which moves back into it. A line never breaks between a
        // word and its padding, so the "?" is never alone on a line.
        <span>
          <span className="pe-5">{children}</span>
          {trigger}
        </span>
      ) : (
        <>
          {children}
          {trigger}
        </>
      )}
    </span>
  );
}

// The `dark` class on <html> is the single source of truth: every useDarkMode call subscribes to it, so they all see a
// change made by any of them, by applyInitialTheme or by other code. Nothing is persisted.
function subscribeDark(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}
const readDark = () => document.documentElement.classList.contains("dark");
const serverDark = () => false;
const setDarkClass = (dark: boolean) => {
  document.documentElement.classList.toggle("dark", dark);
};

/**
 * Reads and sets the `.dark` class on `<html>`, which is how the core library switches theme.
 * The value follows the class: every component that calls it (and `ThemeToggle`) re-renders when the class changes,
 * whoever changes it. The setter only changes the class; nothing is persisted. A server render, and hydration,
 * read false.
 */
export function useDarkMode(): [boolean, (dark: boolean) => void] {
  const dark = useSyncExternalStore(subscribeDark, readDark, serverDark);
  return [dark, setDarkClass];
}

/**
 * Sets the starting theme before the first render: `?theme=light` or `?theme=dark` in the URL wins, else the system setting. Call it once in `main.tsx`.
 * It reads the query from `window.location.search`; without `theme=light|dark` there it follows
 * `prefers-color-scheme: dark`. It adds or removes the `dark` class on `document.documentElement` and returns the theme
 * it applied. Without a window (a server render) it changes nothing and returns "light". Call it before
 * `createRoot(...).render(...)`, so the first render is already in that theme: `ThemeToggle` and `useDarkMode` follow
 * the class, so they show the same theme. A module script (Vite's `main.tsx`) can run after the browser's first paint,
 * so the starter's `index.html` also applies the same rule in an inline script in `<head>`; change the two together.
 * @intent initial theme, dark mode, light mode, system theme, prefers-color-scheme, theme query parameter, theme on load
 * @example
 * import { applyInitialTheme } from "@kleros/ui-components-library/kit";
 * applyInitialTheme();
 * createRoot(document.getElementById("root")!).render(<App />);
 */
export function applyInitialTheme(): "light" | "dark" {
  if (typeof window === "undefined" || typeof document === "undefined") return "light";
  const asked = new URLSearchParams(window.location.search).get("theme");
  const dark =
    asked === "dark" ||
    (asked !== "light" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  return dark ? "dark" : "light";
}

/**
 * Light/dark switch (core `Switch`) wired to the `.dark` class on `<html>`. No provider or theme object is needed.
 * It follows the class (through `useDarkMode`), so it stays in step with other code that changes it. Call
 * `applyInitialTheme()` in `main.tsx` first, so the page starts from `?theme=` or the system setting.
 * The word "Dark" is a label of the switch: clicking it toggles the theme too.
 * @example <ThemeToggle />
 */
export function ThemeToggle({ className }: Readonly<{ className?: string }>) {
  const [dark, setDark] = useDarkMode();
  // The core Switch fixes its own children (the track), so the word labels its input through the id it passes on.
  const id = useId();
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm", className)}>
      <label htmlFor={id} className="text-klerosUIComponentsSecondaryText cursor-pointer">
        Dark
      </label>
      <Switch id={id} aria-label="Dark mode" isSelected={dark} onChange={setDark} />
    </span>
  );
}

export interface ChainGuardProps {
  /** From your wallet hook, e.g. wagmi `useAccount().isConnected`. */
  isConnected: boolean;
  /** Current chain id, e.g. wagmi `useAccount().chainId`. */
  chainId?: number;
  /**
   * True while the wallet is still connecting or reconnecting, e.g. wagmi
   * `useAccount().isConnecting || useAccount().isReconnecting`. Until the wallet is connected on the required chain, a
   * loading state then replaces the connect or switch prompt, so neither flashes while the connection settles.
   * @default false
   */
  isConnecting?: boolean;
  requiredChainId: number;
  /** e.g. "Arbitrum One". */
  chainName: string;
  /** Opens your wallet modal (e.g. Reown AppKit `open()`). */
  onConnect: () => void;
  /** e.g. `() => switchChain({ chainId: requiredChainId })`. */
  onSwitchChain: () => void;
  children: React.ReactNode;
  className?: string;
}

/**
 * Renders `children` only when a wallet is connected on the right chain; otherwise a connect or switch prompt, or,
 * while `isConnecting`, a loading spinner in the same card.
 * Wallet-agnostic: pass state and actions from wagmi/AppKit, so the library does not depend on them.
 * @example
 * <ChainGuard isConnected={isConnected} isConnecting={isConnecting || isReconnecting} chainId={chainId}
 *   requiredChainId={42161} chainName="Arbitrum One"
 *   onConnect={() => open()} onSwitchChain={() => switchChain({ chainId: 42161 })}>
 *   <StakeForm />
 * </ChainGuard>
 */
export function ChainGuard({ isConnected, isConnecting = false, chainId, requiredChainId, chainName, onConnect, onSwitchChain, children, className }: Readonly<ChainGuardProps>) {
  if (isConnected && chainId === requiredChainId) return <>{children}</>;
  if (isConnecting) {
    return (
      <Card className={cn("flex h-auto w-full flex-col items-center gap-3 p-6 text-center", className)}>
        <Spinner label="Connecting wallet" />
      </Card>
    );
  }
  return (
    <Card className={cn("flex h-auto w-full flex-col items-center gap-3 p-6 text-center", className)}>
      <p className="text-klerosUIComponentsPrimaryText">
        {isConnected ? `Switch your wallet to ${chainName} to continue.` : "Connect a wallet to continue."}
      </p>
      {isConnected ? (
        <Button text={`Switch to ${chainName}`} onPress={onSwitchChain} />
      ) : (
        <Button text="Connect wallet" onPress={onConnect} />
      )}
    </Card>
  );
}
