// Start here. Copy a recipe from node_modules/@kleros/ui-components-library/recipes/ for a whole screen. App keeps the
// app shell (kit AppHeader and AppFooter) around one kit Page, the page's <main>: a screen that returns its own Page
// (case-page.tsx) goes in place of this Page, between AppHeader and AppFooter, never inside it. Parts of a screen
// (vote-form.tsx, evidence-list.tsx) go inside this Page.
import { Button } from "@kleros/ui-components-library";
import { AppFooter, AppHeader, EmptyState, ExternalLink, Inline, Link, Page, Stack, ThemeToggle } from "@kleros/ui-components-library/kit";

export default function App() {
  // A full-height column, so AppFooter sits at the bottom of a short page.
  return (
    <Stack gap={0} className="min-h-screen">
      <AppHeader brand="Kleros PoC" nav={<Link href="/" active>Home</Link>} actions={<ThemeToggle />} />
      <Page title="Home">
        <Stack gap={4}>
          <EmptyState title="Nothing here yet" description="Ask your agent for the first screen." />
          {/* Page and Stack stretch their children, so the button sits in an Inline row at its own width. */}
          <Inline>
            <Button text="Hello" onPress={() => alert("hi")} />
          </Inline>
        </Stack>
      </Page>
      <AppFooter>
        <span>Kleros PoC</span>
        <ExternalLink href="https://docs.kleros.io">Kleros docs</ExternalLink>
      </AppFooter>
    </Stack>
  );
}
