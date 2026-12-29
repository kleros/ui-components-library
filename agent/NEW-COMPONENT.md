# Adding a component

Only for a piece that is missing or repeated, as `agent/AGENTS.md` (Workflow, step 2) says. A piece used once that only
lays out parts stays in the file that renders it.

1. `npx -p @kleros/ui-components-library kleros-ui new <Name> --kind ui|data|form --intent "search words, comma-separated"`
   (PascalCase). It writes `src/components/<Name>/` and the component's entry in `kleros-ui.json`. A part that only
   lays out data its parent's `QueryState` holds is `--kind ui`.
2. Fill in `<Name>.tsx`. Edit the scaffold, don't replace it:
   - keep `export interface <Name>Props` with JSDoc on every prop;
   - keep `className` and pass it to the root part. On a root that is not a kit layout part, merge it last with `cn`
     (`import { cn } from "@kleros/ui-components-library/kit"`);
   - build from library parts and Tailwind classes only (`agent/AGENTS.md`, "Styling: Tailwind only", and
     `agent/LOOK.md`); react-aria for any new interaction;
   - `--kind data`: keep `QueryState`. Mock data passes `isLoading={false}`;
   - `--kind form`: keep `FormStack` and `Button isLoading`, and show the result with `AlertMessage`.
3. Only in an app with Storybook: fill in the stories `new` wrote (Default, Dark and each state). Keep the Dark
   story's `render`. A preview decorator that sets the theme class on `<html>` must leave it alone for that story.
   Without Storybook, write no stories.
4. Keep the entry's `intent` words current: what someone would search for.
5. `npm run ui:check` must pass. When a second app needs the same component, propose it for the kit.
