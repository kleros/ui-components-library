// Gate: what the lint preset's colour rule reports, run with this repo's own ESLint on one line of code at a time, with
// ESLint's parser and with typescript-eslint's.
// - A colour is reported wherever it is written: an attribute, an arbitrary class, a gradient, a template, a function's
//   argument, a data URI in a link.
// - A reference is not a colour, though its id may be hex letters (#face, #dec, #add1): url(#id), a link's target
//   (href, a router Link's to, location.hash), a selector, and an id with a hyphen (#fade-left).
// The preset is the pack's. The pack has no ESLint beside it, so the preset loads with the stand-in, and the options it
// sets for kleros-ui/no-restricted-syntax run under ESLint's own rule of that name.
// usage: node preset-colours.mjs <eslint/index.mjs> <repo root>
import "./eslint-stand-in.mjs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [preset, repo] = process.argv.slice(2).map((p) => resolve(p));
const load = createRequire(join(repo, "package.json"));
const { Linter } = load("eslint");
const parsers = { espree: undefined, "typescript-eslint": load("@typescript-eslint/parser") };
const { default: klerosUI } = await import(pathToFileURL(preset).href);
const ID = "kleros-ui/no-restricted-syntax";
const blocks = klerosUI({}).filter((c) => c.rules?.[ID]);

// A line of code, and how many colours it has.
const colours = {
  '<path fill="#abc" />': 1,
  '<path fill="#fade" stroke="#000000" />': 2,
  '<path fill="url(#face) #abc" />': 1,
  '<path fill="url(#sky) #abcdef" />': 1,
  '<p className="p-2 bg-[#abcdef]/50 text-sm" />': 1,
  '<p className="bg-linear-to-r from-[#abc] to-[#def]" />': 1,
  'const css = "linear-gradient(#abc, #def)"': 1,
  'const css = "linear-gradient(90deg,#abc 0%,#def 100%)"': 1,
  'const css = "linear-gradient(#123, #456)"': 1,
  'const css = "1px solid #abc"': 1,
  'const css = "fill:#123456"': 1,
  'const range = "#abc-#def"': 1,
  "const css = `#abc${alpha}`": 1,
  "const css = `1px solid #abc ${rest}`": 1,
  'const css = "rgb(1, 2, 3)"': 1,
  'const stops = { from: "#abc", to: "#def" }': 2,
  '<Bar to="#abc" />': 1,
  '<a href={swatch("#abc")} />': 1,
  '<a href={open ? swatch("#abc") : "#face"} />': 1,
  "<a href=\"data:image/svg+xml,<svg style='fill:#abc'/>\" />": 1,
};
const references = [
  ...["face", "dec", "bead", "fade", "add1", "1234", "123456", "fade-left"].map((id) => `<path fill="url(#${id})" />`),
  '<g filter="url(#face)" clipPath="url(#dead)" mask="url(#beef)" markerEnd="url(#ace)" />',
  '<path fill={"url( #face )"} />',
  "<path fill={`url(#face)`} />",
  "<path fill={`url(#face-${id})`} />",
  "<path fill={`url(#face${id})`} />",
  'const paint = { filter: "url(#face)" }',
  '<path className="fill-[url(#face)]" />',
  '<use href="#face" />',
  '<use xlinkHref="#face" />',
  '<use xlink:href="#face" />',
  '<a href="#face" />',
  '<a href="#123456" />',
  '<a href="#fade-in" />',
  '<a href="#/cafe" />',
  '<a href="/docs#face" />',
  '<a href={"#face"} />',
  "<a href={`#face`} />",
  "<a href={`#face${id}`} />",
  "<a href={`${base}#face`} />",
  '<a href={open ? "#face" : "#dead"} />',
  '<Link href="#face" />',
  '<Link to="#face" />',
  '<NavLink to={{ hash: "#face" }} />',
  'const items = [{ label: "Faces", href: "#face" }]',
  'location.hash = "#face"',
  'const open = location.hash === "#face"',
  'document.querySelector("#face")',
  'const id = "#fade-left"',
  "const id = `#face-${n}`",
  '<g id="face" aria-labelledby="face" />',
];

const fails = [];
if (blocks.length !== 2) fails.push(`${blocks.length} config blocks set ${ID}, not 2 (the preset's own and the route files')`);
const linter = new Linter({ configType: "flat" });
for (const [i, block] of blocks.entries())
  for (const [name, parser] of Object.entries(parsers)) {
    const languageOptions = { ...(parser && { parser }), parserOptions: { ecmaFeatures: { jsx: true } } };
    const config = [{ files: ["**/*.tsx"], languageOptions, rules: { "no-restricted-syntax": block.rules[ID] } }];
    const check = (code, want) => {
      const messages = linter.verify(code, config, "src/a.tsx");
      const got = messages.find((m) => m.fatal)?.message ?? messages.filter((m) => m.message.startsWith("Colour literal")).length;
      if (got !== want) fails.push(`${code}: ${want} expected, got ${got} (${name}, block ${i + 1})`);
    };
    for (const [code, want] of Object.entries(colours)) check(code, want);
    for (const code of references) check(code, 0);
  }

if (fails.length) {
  for (const f of fails) console.error(`preset-colours: ${f}`);
  process.exit(1);
}
console.log("preset-colours: colours reported, url(#id), link targets and selectors not");
