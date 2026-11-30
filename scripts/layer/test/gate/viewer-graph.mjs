// Gate (3.11 pilots, G5.5): importing the library or the kit must not load the document viewer. In the built package,
// nothing that dist/index.js or dist/kit/index.js imports statically (at any depth) is the viewer's chunk: the
// FileViewer export is a wrapper that imports the viewer on first render (src/lib/file-viewer/lazy.tsx). A static
// import of it made Vite's dev server send about 1 MB of viewer code to a page that used Button only, and made
// `next dev --webpack` answer 500, since the viewer reads `document` when it loads.
// The viewer's chunk is the one dist file that holds the pdf.js worker address. Controls: that chunk exists, and
// dist/file-viewer/index.js, the viewer itself, does reach it.
// usage: node viewer-graph.mjs <package folder>
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const dist = resolve(process.argv[2], "dist");
const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && e.name.endsWith(".js"))
  .map((e) => join(e.parentPath ?? e.path, e.name));
const viewer = new Set(files.filter((f) => readFileSync(f, "utf8").includes("unpkg.com/pdfjs-dist")));

// Static imports and re-exports only: `import("...")` has no `from` and no bare-string form after `import `.
const STATIC = /(?:^|[;\n}])\s*(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?["']([^"']+)["']/g;
const reaches = (entry) => {
  const seen = new Set([entry]);
  for (const f of seen)
    for (const m of readFileSync(f, "utf8").matchAll(STATIC))
      if (m[1].startsWith(".") && m[1].endsWith(".js")) seen.add(resolve(dirname(f), m[1]));
  return [...seen].filter((f) => viewer.has(f));
};

const fails = [];
if (viewer.size === 0) fails.push("no dist file holds the pdf.js worker address, so this gate found no viewer chunk");
if (reaches(join(dist, "file-viewer/index.js")).length === 0) fails.push("control: dist/file-viewer/index.js does not reach the viewer chunk");
for (const entry of ["index.js", "kit/index.js"]) {
  const hit = reaches(join(dist, entry));
  if (hit.length) fails.push(`dist/${entry} statically reaches the viewer chunk (${hit.map((f) => relative(dist, f)).join(", ")})`);
}
if (fails.length) {
  console.error(fails.join("\n"));
  process.exit(1);
}
console.log(`viewer-graph: dist/index.js and dist/kit/index.js do not statically reach ${[...viewer].map((f) => relative(dist, f)).join(", ")}`);
