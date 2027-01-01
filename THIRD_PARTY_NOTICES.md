# Third-party notices

- **MiniMax Code**: Aura Code is based on [MiniMax Code](https://github.com/MiniMax-AI/minimax-code), MIT. The original copyright notice and license text are in [MiniMax Code license](#minimax-code-license) below.
- **Pi**: `third_party/pi-mono` and derived terminal code, MIT. Full notices are in `third_party/pi-mono/LICENSE` and `packages/tui/THIRD_PARTY_NOTICES.md`. Local modifications are recorded in `third_party/pi-mono/LOCAL_CHANGES.md`.
- **Sandbox Runtime**: `third_party/sandbox-runtime`, Apache-2.0. See its README, LICENSE, and upstream.json for the upstream version, source revision, fork changes, and native build instructions.
- **models.dev**: the bundled provider / model catalog snapshot, MIT; notices are in `packages/tui/THIRD_PARTY_NOTICES.md`.
- **QuickJS / quickjs-emscripten and Mediabunny**: WebAssembly QuickJS sandbox runtime (MIT) and media container audio-stripping library (MPL-2.0); notices and source links are in `packages/tui/THIRD_PARTY_NOTICES.md`.
- **Stream loop & BYOK key-rotation safeguards**: derived MIT-licensed portions in `packages/agent-core` and `packages/local-runtime-v2`; full notices are in `packages/agent-core/THIRD_PARTY_NOTICES.md` and `packages/local-runtime-v2/THIRD_PARTY_NOTICES.md`.
- **Lark CLI skills**: `packages/local-runtime/assets/skills/lark-tools/cli-skills` is adapted from [larksuite/cli](https://github.com/larksuite/cli), MIT, and translated into Korean. The full notice is in `packages/local-runtime/assets/skills/lark-tools/LICENSE`.
- **Anthropic skills**: `packages/local-runtime/assets/skills/xlsx/scripts/office` is copied from [anthropics/skills](https://github.com/anthropics/skills) at commit `719bc4d770751e89b8937629f83a2f87bcdef070`, Copyright Anthropic, PBC, Apache-2.0, except `pack.py` and `unpack.py`, which are first-party. Parts of `xlsx/scripts/recalc.py` and of the `pptx` skill are adapted from the same project and modified. The license text is in `packages/local-runtime/assets/skills/xlsx/scripts/office/LICENSE`.
- **Bundled assets**: LICENSE, NOTICE, and file-level declarations in each asset directory retain their original attribution.
- **npm dependencies**: versions and declared licenses are recorded in `release/dependency-licenses.json`; `bun.lock` is authoritative for dependency resolution and integrity.

The root MIT license does not replace these materials' separate licenses or copyright notices.

## MiniMax Code license

Aura Code contains substantial portions of MiniMax Code, distributed under the MIT License below.

MIT License

Copyright (c) 2026 MiniMax Code

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
