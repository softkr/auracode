import { defineConfig } from "vitest/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readExtraction } from "./scripts/lib/release-metadata.mjs";
import { packageExportEntries } from "./scripts/lib/package-exports.mjs";
import { allSuiteFiles } from "./scripts/lib/vitest-suites.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const { packageRoots } = readExtraction(root);
const alias = packageExportEntries(root, packageRoots).map(
  ({ specifier, file }) => ({
    find: new RegExp(`^${specifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`),
    replacement: path.join(root, file),
  }),
);
// Bun replaces `undici` with a partial shim. The CLI bundles the real package, so test that one.
alias.push({ find: /^undici$/, replacement: path.join(root, "node_modules/undici/index.js") });
export default defineConfig({
  resolve: { alias },
  test: {
    environment: "node",
    // Bun reports `__esModule` on every namespace, so Vitest would unwrap real ES modules.
    deps: { interopDefault: false },
    include: allSuiteFiles(root),
  },
});
