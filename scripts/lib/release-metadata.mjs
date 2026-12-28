import { readFileSync } from "node:fs";
import path from "node:path";

// Canonical locations of the machine-read release contracts. These are build and
// verification inputs, not documentation: `release/extraction.json` pins the
// package scope, `release/public-source.json` is the reviewed file
// inventory, and `release/dependency-licenses.json` records declared dependency
// licenses. Import these constants instead of repeating the literal paths.
export const extractionPath = "release/extraction.json";
export const inventoryPath = "release/public-source.json";
export const dependencyLicensesPath = "release/dependency-licenses.json";

// Dependencies of WebAssembly bindings that no supported platform installs.
const uninstalledWasmPackages = new Set([
  "@emnapi/core",
  "@emnapi/runtime",
  "@emnapi/wasi-threads",
  "@napi-rs/wasm-runtime",
  "@tybys/wasm-util",
]);

// Compares `bun.lock` with the license record. The record comes from an
// installed tree, so packages bound to another OS or CPU may be absent.
export function dependencyLicenseViolations(lock, record) {
  const locked = new Set();
  const required = new Set();
  for (const [id, ...details] of Object.values(lock.packages)) {
    const name = id.slice(0, id.indexOf("@", 1));
    if (id.startsWith(`${name}@workspace:`)) continue;
    locked.add(id);
    if (!details.some((detail) => detail?.os || detail?.cpu) && !uninstalledWasmPackages.has(name))
      required.add(id);
  }
  const recorded = new Set(
    record.packages.flatMap(({ name, versions }) => versions.map((version) => `${name}@${version}`)),
  );
  return [
    ...[...required].filter((id) => !recorded.has(id)).map((id) => `${dependencyLicensesPath}: missing ${id}`),
    ...[...recorded].filter((id) => !locked.has(id)).map((id) => `${dependencyLicensesPath}: ${id} is not in bun.lock`),
  ];
}

function readJson(root, relative) {
  return JSON.parse(readFileSync(path.join(root, relative), "utf8"));
}

export function readExtraction(root) {
  return readJson(root, extractionPath);
}

export function readInventory(root) {
  return readJson(root, inventoryPath);
}
