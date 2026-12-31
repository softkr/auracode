# Changelog

## Unreleased

- New Autonomous mode: `/permission autonomous` keeps working through tool approvals, questions, and Plan reviews until you quit.
- The first screen appears at once: Aura Code draws it before the app has loaded, and keeps what you type meanwhile.
- New look: the Aura logo and name, drawn in fine dots, on the welcome screen, and the colors of Korean ceramics in place of bright green.
- Steps line up as a quiet table: what was done, to what, and the numbers.
- One slow light above the prompt replaces the spinner; `tui.motion: off` keeps it still.
- A calmer foot of the screen: the welcome no longer repeats the model and folder below the prompt, the rows there line up with your text, and starting up no longer flickers.
- Panels lost their boxes: a line in the logo colors, the title, the content, and the keys. A request for your approval has an ochre line. Full-screen panels line up with your text too, and a short list keeps its keys next to it.
- One word for each key and one sign for each state, everywhere: `Esc close`, `Esc back`, `● current`, and the same permission names in the picker and the status line.
- Clearer content: an approval says why it asks in one sentence and names the rule it would save (`Ctrl+E` shows the full reason), a failed edit no longer says it edited, results of code runs show their text, and reports no longer repeat their title or show internal ids.
- Fewer keys: `/permission ask`, `/plan on` and the like run with one Enter, and a mistyped command is pointed out before it goes to the model as a message.
- The welcome screen says what is wrong with the setup and which command fixes it, and a ChatGPT model is no longer reported as replaced by itself.
- A default model from the built-in catalog is no longer reported as unavailable, and the line about it above the prompt is gone.

## 0.8.5 · 2026-12-28

- First release of Aura Code: an interactive terminal agent, `aura exec`, and `aura acp`, running on Bun.
- Connect your own model provider with `aura provider add`, or sign in with ChatGPT (Codex).
- `web_search` works without an account through Exa; set `EXA_API_KEY` for a higher limit.
- Install plugins from a repository with `aura plugin add <url>`.
