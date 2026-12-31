# Welcome UI maintenance

Welcome separates design assets, layout, and terminal mechanics. Designers generally only need to edit this directory.

- `design.ts` holds the copy: the tips and how many of them are shown.
- `logo.ts` holds the logo of `docs/assets/logo.png` as Braille dots, with one set of inks for dark and one for light terminals. The drawing is sampled from the picture, and its neon tones are calmed down on purpose.
- `wordmark.ts` holds the product name in the same dots, running through the logo's colors. It stands beside the logo where 39 columns are free (terminals of 79 columns and wider); elsewhere the name is plain text.
- `frame.ts` places the logo and the words. It is pure and takes its styling from the caller, because the app and the early first frame both use it.
- `component.ts` feeds the current state to `frame.ts`. It does not own theme detection or the runtime lifecycle.

Welcome and `/changelog` share the local changelog bundled with the package. `CHANGELOG.md` is the English default and fallback; `CHANGELOG.ko.md` is the Korean version. A system locale with language `ko` selects Korean; other languages select English. For each release, keep version headings synchronized and provide at least three entries per language. The first start after an update shows the first entry of that version.

The logo appears from 72 columns and 24 rows on true-color terminals; everywhere else the words stand alone. Keep it still, keep it the only picture, and show the product name once.

## The early first frame

`src/tui/first-frame.ts` draws the same welcome before the app has loaded, from colors and model names that the previous run stored in `first-frame.json` in the data directory. Nothing is drawn early with arguments, a profile, fullscreen mode, Windows, or a terminal without true color. Do not import app modules from `first-frame.ts`, `frame.ts`, `logo.ts`, `wordmark.ts`, `design.ts`, `shell/horizon.ts`, `features/composer/copy.en.ts` or `theme/tone.ts`: each one would delay the first screen.

The line above the prompt picks up the logo's colors (`LOGO_SWEEP` in `logo.ts`) only on the welcome; in a conversation it stays plain. The status line leaves out what the welcome says itself (`resolveItemsBelowWelcome` in `shell/chrome.ts`).

Shared colors live in `src/tui/theme/palettes.ts`; the line above the prompt lives in `src/tui/shell/horizon.ts`. Initial theme detection and rendering gates belong to infrastructure in `src/tui/theme/render-binding.ts` and `src/tui/renderer/interactive-renderer.ts`. Do not add startup sequencing to `component.ts`.

Validate copy, colors, and artwork visually. For responsive layout, visibility, or state changes in this standalone repository, run the relevant tests from the repository root:

```bash
bun --bun vitest run --config vitest.oss.config.mjs packages/tui/test/unit/tui-shell-chrome.test.ts packages/tui/test/unit/tui/shell
```
