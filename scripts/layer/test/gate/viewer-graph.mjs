// Gate (3.11 pilots, G5.5): importing the library or the kit must not load the document viewer. The FileViewer export
// is a wrapper that imports the viewer on first render (src/lib/file-viewer/lazy.tsx). A static import of the viewer
// made Vite's dev server send about 1 MB of viewer code to a page that used Button only, and made
// `next dev --webpack` answer 500, since the viewer's Markdown renderer reads `document` when it loads.
// Two checks on the built package:
// 1. Graph: nothing that dist/index.js or dist/kit/index.js imports statically (at any depth) is a viewer file. The
//    viewer files are every dist/file-viewer/*.js but the wrapper, and the chunk that holds the pdf.js worker
//    address. Controls: that chunk exists, and dist/file-viewer/index.js, the viewer itself, does reach it.
// 2. Import: in Node with no DOM, `import()` of both entries resolves, and nothing rejects in the half second after.
//    That is what a server render does, and it also catches an import of the viewer the library starts by itself
//    (a "preload"), which the graph cannot see. CSS and SVG imports are stubbed (css-stub-loader.mjs, beside this).
// usage: node viewer-graph.mjs <package folder>
import { readFileSync, readdirSync } from "node:fs";
import { register } from "node:module";
import { dirname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const dist = resolve(process.argv[2], "dist");
const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && e.name.endsWith(".js"))
  .map((e) => join(e.parentPath ?? e.path, e.name));
const pdfChunk = files.filter((f) => readFileSync(f, "utf8").includes("unpkg.com/pdfjs-dist"));
const viewerDir = join(dist, "file-viewer") + sep;
const viewer = new Set([...pdfChunk, ...files.filter((f) => f.startsWith(viewerDir) && f !== join(viewerDir, "lazy.js"))]);

// Static imports and re-exports only: `import("...")` has no `from` and no bare-string form after `import `. A
// statement may follow the end of a block comment on its line (a banner a minifier kept).
const STATIC = /(?:^|[;\n}]|\*\/)\s*(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?["']([^"']+)["']/g;
const reaches = (entry) => {
  const seen = new Set([entry]);
  for (const f of seen)
    for (const m of readFileSync(f, "utf8").matchAll(STATIC))
      if (m[1].startsWith(".") && m[1].endsWith(".js")) seen.add(resolve(dirname(f), m[1]));
  return [...seen].filter((f) => f !== entry && viewer.has(f));
};
const names = (list) => list.map((f) => relative(dist, f)).join(", ");

const fails = [];
if (pdfChunk.length === 0) fails.push("no dist file holds the pdf.js worker address, so this gate found no viewer chunk");
if (!reaches(join(dist, "file-viewer/index.js")).some((f) => pdfChunk.includes(f)))
  fails.push("control: dist/file-viewer/index.js does not reach the pdf.js chunk");
const entries = ["index.js", "kit/index.js"];
for (const entry of entries) {
  const hit = reaches(join(dist, entry));
  if (hit.length) fails.push(`dist/${entry} statically reaches the viewer (${names(hit)})`);
}

register("./css-stub-loader.mjs", import.meta.url);
const rejected = [];
process.on("unhandledRejection", (e) => rejected.push(String(e?.message ?? e).split("\n")[0]));
for (const entry of entries) {
  try {
    await import(pathToFileURL(join(dist, entry)).href);
  } catch (e) {
    fails.push(`import of dist/${entry} with no DOM throws: ${String(e?.message ?? e).split("\n")[0]}`);
  }
}
await new Promise((done) => setTimeout(done, 500));
if (rejected.length) fails.push(`after importing the entries with no DOM, a promise rejected: ${rejected.join("; ")}`);

if (fails.length) {
  console.error(fails.join("\n"));
  process.exit(1);
}
console.log(`viewer-graph: dist/index.js and dist/kit/index.js reach none of ${viewer.size} viewer files statically, and import with no DOM`);
