# Contributing

Pull requests are welcome. Use [Conventional Commits](https://conventionalcommits.org) for commit messages
(`feat: ...`, `fix: ...`); a commit hook checks them.

## Local setup

```bash
git clone https://github.com/kleros/ui-components-library.git
cd ui-components-library
yarn install
yarn start   # Storybook on port 6006
yarn build   # the library and the agent layer
```

## Checks

```bash
yarn check-types   # TypeScript
yarn check-style   # ESLint
yarn test:unit     # unit tests
yarn test:stories  # Storybook story tests in Chromium
yarn test:layer    # the agent layer's gates (kit, CLI, guide, lint preset, starter)
```

- `agent/catalog.json` and `agent/CATALOG.md` are generated and committed. After you change
  `scripts/layer/seed.json`, a kit component's `@intent` JSDoc or the version in `package.json`, run
  `node scripts/layer/gen-catalog.mjs` (or `yarn build`) and commit both. CI fails when they are out of date.
- `yarn test:layer [pack.tgz]` runs on a pack, or packs the repo first. It needs Node 22.15 or later (23.5 or later
  on Node 23), bash 4 or later, GNU sed and GNU coreutils first in `PATH`, and network on its first run (an `npm ci`
  in `scripts/layer/test/tools`). On macOS: `brew install bash gnu-sed coreutils`, then put Homebrew's `bin` and the
  `gnubin` folders first in `PATH`. CI runs it on Node 22 for pull requests from branches of this repository; fork
  pull requests skip it, like the other build and test workflows.
- After an interrupted `yarn pack`, run `node scripts/pack-manifest.mjs restore`. `prepack` takes the `prepare`
  script out of `package.json` and only `postpack` puts it back; `restore` puts back only `prepare` and keeps any
  other change.

## Visual regression (Chromatic)

[Chromatic](https://www.chromatic.com/) snapshots every story and compares it with the accepted baseline
([`.github/workflows/chromatic.yml`](.github/workflows/chromatic.yml)).

- **Pull requests to `main`:** Storybook is built and uploaded. Visual changes don't fail the job; Chromatic adds a
  "UI Tests" check, and someone accepts or denies the changes in the Chromatic app. A newer run cancels the older one.
- **Pushes to `main`:** the build is accepted automatically and becomes the new baseline.
- **TurboSnap** (`onlyChanged: true`): only stories affected by the changed files are snapshotted again, so the
  checkout uses `fetch-depth: 0`. A change in `.storybook/` snapshots every story.
- **Setup:** add the project token as the repository secret `CHROMATIC_PROJECT_TOKEN`.
- **Forks and Dependabot** get no secrets, so the job is skipped for their pull requests. A maintainer can push the
  branch to this repository for a Chromatic build. The workflow does not use `pull_request_target`, which would run
  untrusted code with the token.
- **Light and dark:** each story is captured in both modes ([`.storybook/modes.ts`](.storybook/modes.ts)). The modes
  set the Storybook `theme` global, which overrides a story's `themeUI` arg when set.

Keeping snapshots stable: Chromatic pauses CSS animations on their first frame, and stories opt out only where that
frame or the current time gives a wrong snapshot.

- The progress stories use `chromatic: { pauseAnimationAtEnd: true }` (their first frame is an empty bar).
- The Datepicker stories pass a fixed `defaultValue` and `minValue` (the component defaults to now).
- The File Viewer stories load fixtures from `src/stories/fixtures`, and the pdf.js worker comes from
  react-doc-viewer's own copy (mapped to `/pdfjs` in `.storybook/main.ts`), so nothing is fetched from a CDN.
  `FileViewer` (pdf.js canvas output isn't pixel-stable), `FailedResponseServerError`, `FailedResponseNotFound` and
  `DocumentSwitching` (not yet checked for stability) have `chromatic: { disableSnapshot: true }`.
- The `Internal/A11y Self Test` and `Internal/Trusted Event Filter Self Test` stories run only under the Vitest story
  runner, so they are excluded and hidden from the sidebar and docs.

Plays outside Vitest: Chromatic runs each play without Vitest's `act()`, so a play that reads a React update at once
can pass `yarn test:stories` and fail in Chromatic. `yarn test:storybook-plays` (after `yarn build-storybook`) renders
every story in both themes and fails on any render or play error. It drops trusted cursor events like the story tests
do, so plays that need hover to survive a real cursor are not covered. CI runs it after the story tests.

Run it locally:

```bash
yarn dlx chromatic --project-token=<CHROMATIC_PROJECT_TOKEN> --only-changed
```

## Publishing

1. Bump the version in `package.json`.
2. Clean build: `yarn clean && yarn build`.
3. Commit: `git add -u && git commit -m "chore: release"`.
4. Tag: `version=v$(jq -r .version package.json) && git tag -m $version $version`.
5. Push both: `git push && git push --tags`.
6. npm: `export YARN_NPM_AUTH_TOKEN=<npm token>`, then `yarn npm publish --access public`. For a prerelease add
   `--tag beta`: without a tag the version becomes `latest`.
7. GitHub Packages: `npm login --registry https://npm.pkg.github.com --auth-type legacy` (your GitHub username and a
   personal access token), then `npm publish --registry https://npm.pkg.github.com`.
