/** Focused coverage for the `/status` provider section. */
import { describe, expect, it } from "vitest";

import { normalizeAccountStatus } from "../../src/runtime/adapters/normalizers.js";
import { formatTuiAccountStatus } from "../../src/tui/features/inspection/product-inspection.js";

describe("Aura Code /status provider presentation", () => {
  it.each([
    { needsProvider: true, expected: "Provider: No API key · run /provider" },
    { needsProvider: false, expected: "Provider: custom_provider:acme" },
  ])("reports whether a provider is configured: %s", ({ needsProvider, expected }) => {
    const output = formatTuiAccountStatus(
      normalizeAccountStatus({
        provider: { id: "custom_provider:acme", authMode: "api-key" },
        needsProvider,
        warnings: [],
      }),
    );

    expect(output).toContain(expected);
    expect(output).toContain("Auth: api-key");
  });
});
