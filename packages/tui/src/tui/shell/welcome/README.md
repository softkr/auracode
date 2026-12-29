# Welcome UI maintenance

Welcome separates design assets, layout, and terminal mechanics. Designers generally only need to edit this directory.

- `design.ts` holds the copy: the tips and how many of them are shown.
- `moon-jar.ts` draws the jar in thin horizontal lines, lit from the upper left, from the theme's two wordmark colors.
- `frame.ts` places the jar and the words. It is pure and takes its styling from the caller, because the app and the early first frame both use it.
- `component.ts` feeds the current state to `frame.ts`. It does not own theme detection or the runtime lifecycle.

Welcome and `/changelog` share the local changelog bundled with the package. `CHANGELOG.md` is the English default and fallback; `CHANGELOG.ko.md` is the Korean version. A system locale with language `ko` selects Korean; other languages select English. For each release, keep version headings synchronized and provide at least three entries per language. The first start after an update shows the first entry of that version.

The jar appears from 72 columns and 24 rows on true-color terminals; everywhere else the words stand alone. The jar is deliberately not a perfect circle: a real moon jar is two bowls joined at the belly. Keep it still, keep it the only picture, and show the product name once.

## The early first frame

`src/tui/first-frame.ts` draws the same welcome before the app has loaded, from colors and model names that the previous run stored in `first-frame.json` in the data directory. Nothing is drawn early with arguments, a profile, fullscreen mode, Windows, or a terminal without true color. Do not import app modules from `first-frame.ts`, `frame.ts`, `moon-jar.ts`, `design.ts`, `shell/horizon.ts` or `theme/tone.ts`: each one would delay the first screen.

Shared colors live in `src/tui/theme/palettes.ts`; the line above the prompt lives in `src/tui/shell/horizon.ts`. Initial theme detection and rendering gates belong to infrastructure in `src/tui/theme/render-binding.ts` and `src/tui/renderer/interactive-renderer.ts`. Do not add startup sequencing to `component.ts`.

Validate copy, colors, and artwork visually. For responsive layout, visibility, or state changes in this standalone repository, run the relevant tests from the repository root:

```bash
bun --bun vitest run --config vitest.oss.config.mjs packages/tui/test/unit/tui-shell-chrome.test.ts packages/tui/test/unit/tui/shell
```
