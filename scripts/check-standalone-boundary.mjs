import { readFileSync } from "node:fs";
import { retiredBuildInputs } from "./lib/retired-sources.mjs";

// Validate the actual build dependency graph; source-inventory.mjs checks raw sources separately.
const metafile = JSON.parse(
  readFileSync(new URL("../dist/metafile.json", import.meta.url), "utf8"),
);
const violations = Object.keys(metafile.inputs).filter((input) =>
  retiredBuildInputs.some((prefix) => input.startsWith(prefix)),
);
const required = [
  'packages/local-runtime-v2/src/service/model-system/catalog/provider-presets/provider-presets.service.ts',
  'packages/local-runtime/src/web-search/local-web-search-client.ts',
];
const emitted = new Set(Object.values(metafile.outputs).flatMap(output =>
  Object.entries(output.inputs).filter(([, input]) => input.bytesInOutput > 0).map(([name]) => name)));
const missing = required.filter(input => !emitted.has(input));
if (missing.length) throw new Error(`Required TUI capabilities are absent from the built code:\n${missing.join('\n')}`);
if (violations.length)
  throw new Error(
    `Private host implementation reached the CLI build:\n${violations.join("\n")}`,
  );
console.log("Standalone build dependency boundary passed.");
