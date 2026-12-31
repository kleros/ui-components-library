// Gate (3.11 pilots, 25 Nov 2026): what the pilots wrote that the lint preset let through, read from the config it
// builds. run.sh has no ESLint, so, as review-preset.mjs does, the preset is copied next to a stand-in for
// eslint-plugin-better-tailwindcss (an empty plugin), which makes it emit its Tailwind class rules, and each class is
// tested against their patterns the way that plugin tests them (as a RegExp). The classes ran with ESLint 9.39.5 and
// the real plugin 4.11.0 in a create app when the rules were added.
// - arbitrary (G2.3, B77): an arbitrary size or position (w-[317px], h-[70vh], top-[3px], translate-x-[5px]) and an
//   arbitrary property ([margin-top:13px]) are flagged, as the app block's "no arbitrary values" says; scale sizes,
//   min-[...]: and max-[...]: variants and custom properties ([--x:...]) pass.
// - near-copies (G2.6, B64): kleros-ui/no-restricted-syntax points a raw <details> to Accordion (not <summary> too: one
//   report per disclosure) and navigator.clipboard to Copiable, in the preset's own block and in its Next.js route-file
//   block. role="alert" (kit FormField's error and core AlertMessage's error use it) and a raw <main> (a Next.js
//   layout's shell) are not reported. The selectors ran with ESLint 9.39.5 on a create app's files when they were
//   added; this gate has no ESLint.
// usage: node preset-pilots.mjs <eslint/index.mjs> <empty work folder> arbitrary|near-copies
import "./eslint-stand-in.mjs";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [preset, work] = process.argv.slice(2, 4).map((p) => resolve(p));
const mode = process.argv[4];
const stand = join(work, "node_modules/eslint-plugin-better-tailwindcss");
mkdirSync(join(work, "eslint"), { recursive: true });
mkdirSync(stand, { recursive: true });
copyFileSync(preset, join(work, "eslint/index.mjs"));
writeFileSync(join(stand, "package.json"), JSON.stringify({ name: "eslint-plugin-better-tailwindcss", type: "module", exports: "./index.js" }));
writeFileSync(join(stand, "index.js"), "export default { rules: {} };\n");
const { default: klerosUI } = await import(pathToFileURL(join(work, "eslint/index.mjs")).href);

const fails = [];
const config = klerosUI({});

if (mode === "arbitrary") {
  const restrict = config.flatMap((c) => c.rules?.["better-tailwindcss/no-restricted-classes"]?.[1]?.restrict ?? []);
  if (!restrict.length) fails.push("no Tailwind class patterns: the stand-in plugin did not load");
  const hits = (cls) => restrict.filter((r) => new RegExp(r.pattern).test(cls)).map((r) => r.message.split(":")[0]);
  const SIZE = "Arbitrary size or position";
  const PROP = "Arbitrary property";
  const flagged = {
    "w-[317px]": SIZE, "h-[70vh]": SIZE, "top-[3px]": SIZE, "translate-x-[5px]": SIZE, "size-[1em]": SIZE, "w-[90vw]": SIZE,
    "max-h-[80vh]": SIZE, "min-w-[200px]": SIZE, "max-w-[calc(100vw-2rem)]": SIZE, "inset-[3px]": SIZE, "left-[3px]": SIZE,
    "w-[300px]": SIZE, "-top-[3px]": SIZE, "md:w-[300px]": SIZE, "w-(--sidebar)": SIZE, "!w-[90vw]": SIZE, "h-[45px]!": SIZE,
    "[margin-top:13px]": PROP, "[box-shadow:0_0_0_1px_#62358a]": PROP, "hover:[margin-top:13px]": PROP, "[&>p]:[margin-top:13px]": PROP,
  };
  for (const [cls, want] of Object.entries(flagged)) {
    const got = hits(cls);
    if (got.length !== 1 || got[0] !== want) fails.push(`${cls} is not flagged once as ${want} (got ${JSON.stringify(got)})`);
  }
  const clean = [
    "w-64", "w-full", "w-1/2", "max-w-2xl", "h-screen", "min-h-0", "min-w-0", "size-6", "top-4", "inset-0", "-translate-x-1/2",
    "translate-x-full", "min-[400px]:w-64", "max-[600px]:h-full", "[&>svg]:size-4", "[@media(min-width:400px)]:w-64",
    "supports-[display:grid]:grid", "data-[state=open]:block", "[--kit-grid-lone:0px]",
    "[--klerosUIComponentsPrimaryBlue:var(--klerosUIComponentsSecondaryBlue)]", "justify-end", "text-end", "ring-[3px]",
    "fill-[url(#face)]", "stroke-[url(#sky)]", // an SVG gradient, not a colour
  ];
  for (const cls of clean) if (hits(cls).length) fails.push(`${cls} is flagged (${hits(cls).join(", ")})`);
} else if (mode === "near-copies") {
  const ID = "kleros-ui/no-restricted-syntax";
  const mainAt = config.findIndex((c) => c.rules?.["kleros-ui/no-styled-components"]);
  const route = config.find((c, i) => i > mainAt && c.rules?.[ID]);
  const want = [
    ['JSXOpeningElement[name.name="details"]', "Raw <details>: use Accordion "],
    ["MemberExpression[property.name='clipboard']:matches([object.name='navigator'], [object.property.name='navigator'])", "navigator.clipboard: use Copiable "],
  ];
  // Matched loosely, so a rewritten selector for any of these still fails the gate.
  const not = [
    ["<summary>", (r) => /name\.name=["']summary["']/.test(r.selector)],
    ["a raw <main>", (r) => /name\.name=(?:["']main["']|\/[^/]*\bmain\b)/i.test(r.selector) || /^Raw <main>/i.test(r.message)],
    ['role="alert"', (r) => /\brole\b|['"]alert['"]/.test(r.selector) || /^role="alert"/.test(r.message)],
  ];
  for (const [name, block] of [["the preset's own block", config[mainAt]], ["the route-file block", route]]) {
    const syntax = (block?.rules?.[ID] ?? []).slice(1);
    if (!syntax.length) fails.push(`${name} has no ${ID}`);
    for (const [selector, message] of want)
      if (!syntax.some((r) => r.selector === selector && r.message.startsWith(message))) fails.push(`${name} lacks ${selector} (${message}...)`);
    for (const [what, hit] of not) if (syntax.some(hit)) fails.push(`${name} reports ${what}`);
  }
} else fails.push(`unknown mode ${JSON.stringify(mode)}`);

if (fails.length) {
  for (const f of fails) console.error(`preset-pilots ${mode}: ${f}`);
  process.exit(1);
}
console.log(`preset-pilots ${mode}: as expected`);
