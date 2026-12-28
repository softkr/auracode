# Contributing

This repository contains the standalone Aura Code TUI, headless CLI, and ACP source. Start with the [architecture](docs/architecture.md), [capability coverage](docs/tui-capabilities.md), and [installation guide](docs/installation.md).

Thanks for your interest in contributing. For now, we only accept code and documentation contributions from repository collaborators. If you are not a collaborator but have an idea or proposal, please [open an issue](https://github.com/softkr/auracode/issues/new/choose) so we can discuss it.

Repository collaborators should submit pull requests from feature branches; do not push directly to the default branch. Describe user-visible changes, checks you ran, live-service or platform validation you did not run, and documentation impact. Preserve real author identities and existing copyright notices.

The [PR template](.github/PULL_REQUEST_TEMPLATE.md) records checks, untested boundaries and permission to contribute under the existing applicable licenses. CODEOWNERS routes reviews; required checks and approvals must also be enabled in repository settings.

## Documentation language

English is the primary language for project documentation, examples, issue templates, and contributor guidance. Write new documentation and commit messages in English. Keep `README.md` in English and `README_ZH.md` as its Simplified Chinese translation, with reciprocal language links. Update both when their shared content changes. Additional translations are optional and must be clearly labeled and linked from the English source.

Preserve original third-party license text. Localized product strings, multilingual examples, and bundled runtime prompts / skill resources retain the languages required by their behavior; changing them is a runtime-content change, not a documentation translation.

## Local validation

Repository development skills are available under [`.agents/skills`](.agents/skills):

| Skill | Use |
| --- | --- |
| [cli-guide](.agents/skills/cli-guide/SKILL.md) | Navigate TUI, exec, ACP and their runtime boundary |
| [cross-layer-drift-sweep](.agents/skills/cross-layer-drift-sweep/SKILL.md) | Check renames, defaults and contracts across consumers |
| [testing-workflow](.agents/skills/testing-workflow/SKILL.md) | Select focused checks and the required delivery gates |
| [verify-all-runtime-sinks](.agents/skills/verify-all-runtime-sinks/SKILL.md) | Verify alternate runtime paths, caches and artifacts |
| [retro](.agents/skills/retro/SKILL.md) | Turn demonstrated failures into focused guidance improvements |

These are contributor workflows, separate from bundled product skills. They are
adapted to this distribution's paths and verification contracts; workflow changes
should update the relevant skill alongside its source of truth.

```bash
bun install --frozen-lockfile
bun run verify
```

GitHub Actions starts automatically only for release tags. Pull requests and pushes to `main` run no checks on GitHub, so run `bun run verify` locally before opening a pull request and report the result.

`bun run verify` runs the complete gate list in the same order as the `Source verification` workflow, which maintainers start from the Actions page to check Linux, macOS and Windows with Bun 1.5.0. The Linux job runs the full profile; the macOS job uses `bun run verify --profile platform`, which omits only the duplicate TypeScript compiler check. Windows runs the focused `bun run verify --profile windows` contract; the profile is Windows-only and fails closed elsewhere. It checks source inventory, release tooling, build boundaries, artifacts, and Windows-specific tests without running the full capability suite. Gates that depend on platform behaviour are selected by platform rather than skipped silently; run `bun run verify --list`, `bun run verify --profile platform --list`, or `bun run verify --profile windows --list` to inspect each plan. Individual gates remain available as their own scripts, such as `bun run typecheck` or `bun run test:byok`, while you iterate.

`bun run lint` (or `bun run lint:tui`) checks TUI source and tests with the Airbnb, TypeScript, import and Prettier rules. Errors fail verification; formatting, unused variables and explicit `any` remain warnings, The scripts use `--quiet` to keep existing warning debt out of CI logs; omit it when invoking ESLint directly to inspect warnings. The audited Pi engine retains its narrow style exceptions; its public facade uses the normal rules. Vendored Pi test copies are excluded. Full, platform, archive and Windows verification include this gate; docs and package-installation profiles do not.

The workflow writes per-gate timing and exit metadata to the Job Summary and a seven-day `verification-<os>-<attempt>` artifact. For a local report, set `AURA_VERIFY_REPORT_DIR` to a directory outside the repository. Reports distinguish `PASS`, `FAIL`, intentional `SKIP`, and `NOT_RUN` after a failure. JSON is checkpointed before and after each gate; a cancelled run may leave `RUNNING`, which is not a pass. If installation fails before verification starts, no verification report is available. Reports do not collect command output, environment variables, or runtime data; read the corresponding gate's job log for failure details, including the existing bounded BYOK timeout diagnostics. CI jobs have a 15-minute verification limit and a 10-minute release-audit limit.

Existing README files, `CONTRIBUTING.md`, `.github/PULL_REQUEST_TEMPLATE.md`, Markdown under `docs/`, and media directly under `docs/assets/` use the `docs` profile when they are the only changed paths. That profile checks the source inventory and generated paths, exports the committed source, and tests release tooling. Mixed changes, unknown paths, and any `release/` inventory change need the full profile. Manually started workflows always run the full checks. The `Release audit` workflow scans the history, the source snapshot and the built distribution for secrets.

`Bun compatibility` runs on demand against macOS and Linux. Windows remains excluded from this matrix; the Windows contract is a focused check, not a substitute for the full compatibility matrix. Dispatch it on the selected branch for changes to supported Bun versions, native dependencies or compatibility-sensitive verification tooling, and before a source release. Dependabot proposes weekly Actions and npm updates, grouping Actions and development-tool minor/patch updates. External Actions use reviewed full commit SHAs, while local actions and reusable workflows come from the same checked-out revision.

Source candidates are requested independently through the `Source candidate` workflow; releases do not produce them. Its Linux/macOS archive validation is described in [Releasing](docs/releasing.md). `CLI release` builds installable tar.gz packages from version tags and validates the same archive before attaching it to a GitHub Release. Its `package` verification profile tests installation of an existing archive; it does not replace full source verification.

Source export reports separate archive creation, extraction, inventory validation, hashing, and cleanup timings in `export.json`. Windows uses native `tar` after complete archive preflight; other systems use the JavaScript extractor. The preflight rejects traversal, links, duplicate entries and Git metadata before writing files. A machine without native `tar` falls back to it. Set `AURA_SOURCE_EXTRACTOR=node` or `native` when comparing extractors locally.

Test files are declared in `test/vitest-suites.json`, grouped by the gate that runs them. Add a test file there instead of adding a path to `package.json` or to the Vitest config. Do not describe protocol fixtures or offline tests as live-model acceptance.

`tsconfig.standalone.json` path mappings are generated from the package scope in `release/extraction.json` and each package's `exports`. After adding a package or an export subpath, run `bun run gen:tsconfig`; `bun run check:tsconfig` fails when the committed mapping has drifted.

Review added or removed files before running `bun scripts/source-inventory.mjs --write`. Updating the inventory must not bypass checks for private protocols, internal addresses, credentials, or third-party licensing. Before a source release, also scan the complete Git history with Gitleaks; see the [release process](docs/releasing.md).

## Performance checks

Run the `Performance` workflow from the Actions page, or `scripts/perf/run.mjs`
locally, for the changes below. Select the `full` suite, which covers startup,
100-round and 300-round long-history tests.

| Change | Required suite |
| --- | --- |
| Performance optimization, including CPU, memory, startup or throughput fixes | `full` |
| History construction/serialization, token estimation/caching, session storage, streaming or the tool execution loop | `full` |
| Large runtime refactors spanning multiple components, or runtime dependency changes affecting these paths | `full` |
| Other changes, including documentation-only edits and mechanical changes outside runtime paths | None |

File count alone does not make a change a large runtime refactor. Before merging,
record a passing `full` result for the latest PR head and intended base in the
PR's Validation section. Failed, cancelled or inconclusive runs do not satisfy
this requirement. If the base changes after measurement, rerun against the
updated base. See [Performance CI](docs/performance-ci.md) for manual dispatch,
runner configuration and raw evidence.

## Capability boundaries

Preserve BYOK, ChatGPT (Codex) sign-in, MCP and its OAuth support, plugins, Skills, sessions, and sandboxing. Do not solve standalone-build problems by removing capabilities. Do not add features that depend on a vendor account service, or telemetry.

Do not commit account data, logs, sessions, API keys, or real user content. Use temporary data directories and synthetic inputs for tests. Do not attach unredacted diagnostic bundles to issues; follow the [security reporting process](SECURITY.md).
