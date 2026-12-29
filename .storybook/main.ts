import path from "node:path";
import { fileURLToPath } from "node:url";

import type { StorybookConfig } from "@storybook/react-vite";
import { mergeConfig } from "vite";

const dirname =
  typeof __dirname !== "undefined"
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url));

const config: StorybookConfig = {
  stories: ["../src/**/*.mdx", "../src/**/*.stories.@(js|jsx|mjs|ts|tsx)"],
  staticDirs: [
    // Small local files used by stories (e.g. the file viewer), so Storybook,
    // story tests and Chromatic render the same deterministic content.
    { from: "../src/stories/fixtures", to: "/fixtures" },
    // react-doc-viewer's own pdf.js worker; it must match the bundled API version.
    { from: "../node_modules/@cyntler/react-doc-viewer/dist", to: "/pdfjs" },
  ],
  addons: [
    "@storybook/addon-essentials",
    "@storybook/addon-onboarding",
    "@chromatic-com/storybook",
    "@storybook/addon-a11y",
    "@storybook/experimental-addon-test",
  ],
  framework: {
    name: "@storybook/react-vite",
    options: {},
  },
  typescript: {
    reactDocgen: "react-docgen-typescript",
    reactDocgenTypescriptOptions: {
      propFilter: (prop) => {
        if (prop.parent) {
          const fileName = prop.parent.fileName;
          // Include props from our own code (not in node_modules)
          if (!fileName.includes("node_modules")) {
            return true;
          }
          // Exclude the DOM events and attributes every react-aria component accepts
          if (
            prop.parent.name === "GlobalDOMEvents" ||
            prop.parent.name === "GlobalDOMAttributes"
          ) {
            return false;
          }
          // Include props from react-aria-components, react-aria and react-stately
          if (
            fileName.includes("react-aria-components") ||
            fileName.includes("react-aria") ||
            fileName.includes("react-stately") ||
            fileName.includes("node_modules/@react-types")
          ) {
            return true;
          }
          // Exclude all other props from node_modules
          return false;
        }
        return true;
      },
    },
  },
  // The kit imports the library by its package name, as an app does. In this
  // repo the name is the source, so the kit's stories run against src/lib and
  // need no build. Storybook, its build and the story tests all read this.
  viteFinal: (viteConfig) =>
    mergeConfig(viteConfig, {
      resolve: {
        alias: [
          {
            find: /^@kleros\/ui-components-library\/kit$/,
            replacement: path.join(dirname, "../kit/src/index.ts"),
          },
          {
            find: /^@kleros\/ui-components-library$/,
            replacement: path.join(dirname, "../src/lib/index.ts"),
          },
          // src/lib/index.ts imports the library's stylesheet. Loaded beside storybook.css, that is a second Tailwind
          // build without the kit, and its rules come later: a library class then beats a kit class that sets the same
          // property (the Spinner's blue arc, KeyValueList's columns). Here that import gets storybook.css, so Storybook
          // has one build. Only the stylesheet import of the library's entry has this exact path.
          {
            find: /^\.\.\/styles\/global\.css$/,
            replacement: path.join(dirname, "../src/styles/storybook.css"),
          },
        ],
      },
    }),
};
export default config;
