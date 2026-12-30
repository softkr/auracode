# Install Aura Code

Aura Code is built from source. There is no published npm package, desktop app, or
installer. The npm name `aura-code` belongs to an unrelated project; do not install it.

## Install from source

You need Git and Bun 1.5.0 or later. The first installation needs access to public npm.
Releases are checked on Linux and macOS with Bun 1.5.0. Windows builds have not been tested with Bun.

```bash
git clone https://github.com/softkr/auracode.git
cd auracode
bun install --frozen-lockfile
bun run build
(cd dist && bun link)
aura --version
```

`bun link` creates an `aura` command in Bun's global `bin` directory (`bun pm bin -g` prints
it). Add that directory to your `PATH` if the command is not found. The command runs the
build output in your checkout, so keep the checkout in place.

To run a build without installing the command, use `bun run aura` in the checkout, or
`bun --no-env-file --config=/dev/null /absolute/path/to/auracode/dist/cli.js` from another
project. The two options stop Bun from loading that project's `.env` and `bunfig.toml`, which can
run code; the installed `aura` command already sets them.

On Windows, check out the repository on a local NTFS volume outside cloud-synced folders and
run `bun scripts/check-windows-source-location.mjs` before `bun install`. Workspace links need
NTFS junctions, which FAT32/exFAT volumes and network shares cannot create.

Workspace and local-build manifests are `private: true` to prevent accidental publishing,
except the TypeScript SDK (`packages/code-sdk`), which has its own checked release process.

## Install on this Mac without depending on the checkout

On macOS, run this from the checkout instead of `bun link`:

```bash
bun run deploy:mac
```

It updates `main`, builds the current commit, checks that the package starts in a temporary
folder, and installs it as a standalone copy. Later builds or branch switches in the checkout
do not change the installed `aura` until you run the command again. Uncommitted changes stop
it. User data is not touched.

The command prints the path of the archive it installed. To install the same build on another
Mac with Bun, copy the archive to a folder where it can stay and run
`bun add --global /path/to/aura-code-X.Y.Z.tar.gz`. Runtime dependencies are downloaded from
public npm. To remove the command, run `bun remove --global @softkr/auracode`.

## Install a GitHub release archive

When a CLI release is available on [GitHub Releases](https://github.com/softkr/auracode/releases),
download `aura-code-X.Y.Z.tar.gz` and the matching `.sha256` file. The archive contains the
built CLI; no source build is needed. Runtime dependencies are still downloaded from public npm.

```bash
# Linux; on macOS use: shasum -a 256 -c aura-code-X.Y.Z.tar.gz.sha256
sha256sum -c aura-code-X.Y.Z.tar.gz.sha256
bun add --global ./aura-code-X.Y.Z.tar.gz
aura --version
```

To remove it, run `bun remove --global @softkr/auracode`. User data remains in place.

## Configuration and data

Sign in with ChatGPT (Codex) using `/login` in the TUI, add a provider with `aura provider add`, or
use `/provider`. See the [model examples](examples.md#2-choose-your-own-model).

The default user data directory is `~/.aura`. A selected profile uses `~/.aura-<profile>`. A non-empty `AURA_DATA_DIR`, then a non-empty `MAVIS_DATA_DIR`,
overrides the default. The default is defined in
[`data-dir.ts`](../packages/tui/src/runtime/data-dir.ts).

To locate data safely:

1. Identify the launcher you actually use with `command -v aura` and run `aura --version`.
2. Check whether `AURA_DATA_DIR`, `MAVIS_DATA_DIR`, or a profile is set, and apply the order above.
   Inspect file names and permissions locally, without printing `config.yaml` or session contents.
3. Changing an override does not migrate existing data. Redact personal path components when
   requesting help, and do not attach configuration files.

For tests, set `AURA_DATA_DIR` to a temporary directory to keep normal sessions separate:
`export AURA_DATA_DIR=/path/to/test-profile`.

## macOS terminal shortcuts: Ghostty Option+M

In the composer, `Alt+M` (`Option+M` on macOS) cycles permission modes through Ask, Auto, and Full access. Its binding ID is `composer.cycle-permission`. `Shift+Tab` toggles **Plan mode**, a separate setting. You can also use `/permission` to choose a permission mode, including [Autonomous mode](tui-capabilities.md#autonomous-mode), which the shortcut skips, and `/permission status` to inspect it without an Option shortcut.

If `Option+M` inserts `µ` instead, the terminal is sending text rather than the expected Alt shortcut. Aura Code preserves literal `µ` as text; it cannot safely infer a permission change from that character. The terminal must forward the modifier, or you can choose another binding.

### Configure Ghostty's Option key

Ghostty's [`macos-option-as-alt`](https://ghostty.org/docs/config/reference#macos-option-as-alt) default is **keyboard-layout dependent** when unset, not always `false`. The current reference lists U.S. Standard and U.S. International as defaulting to `true`; other layouts default to `false`. Check the active macOS input source and the configuration loaded by your installed Ghostty version.

Set this in your Ghostty configuration to send both Option keys as Alt:

```ini
macos-option-as-alt = true
```

Use `left` or `right` instead of `true` to reserve only that Option key for shortcuts and retain Unicode composition on the other side. Use the configured side when testing `Option+M`.

Follow Ghostty's [configuration locations and precedence](https://ghostty.org/docs/config#file-location): macOS-specific files load after XDG files, and later settings can override earlier ones. Inspect the loaded setting from the same Ghostty installation, without `--default`:

```bash
ghostty +show-config | awk '/^macos-option-as-alt[[:space:]]*=/'
```

If `ghostty` is not on `PATH`, use the executable inside your installed app bundle, typically `/Applications/Ghostty.app/Contents/MacOS/ghostty`. An empty or omitted value is not proof of `false`; unset behavior depends on the layout. After editing, reload Ghostty's configuration from its menu (default `Cmd+Shift+,`) and open a new terminal. This is separate from Aura Code's `/reload` command.

### Keep Option for text and customize Aura Code instead

While idle, open `/hotkeys`, select `composer.cycle-permission`, press `Enter`, press `Ctrl+X`, then press `Enter` to save. `Ctrl+X` is unused by the current default Aura Code bindings; check any custom terminal or multiplexer bindings too. Do not choose `Ctrl+M`: terminals commonly encode it identically to `Enter`.

Alternatively, merge this entry into `<data-dir>/tui/keybindings.json`, preserving any existing entries:

```json
{
  "composer.cycle-permission": "ctrl+x"
}
```

For the default profile this is `~/.aura/tui/keybindings.json`; [profiles and data-directory overrides](#configuration-and-data) change the path. Create the `tui` directory if needed. After editing the file, run `/reload` while idle with no pending interaction or queued message, or restart Aura Code. This replaces `Alt+M`; use `["alt+m", "ctrl+x"]` as the value to retain both bindings. `/hotkeys` shows the effective binding.

### Verify the result

With an idle composer and no open picker or permission prompt, note `/permission status`, press the configured shortcut, and check the status again. The mode should advance without inserting text. Restore your intended permission mode through `/permission` afterward. Confirm that `Shift+Tab` still toggles Plan mode and that pasting `µ` still inserts text.

If it still fails, record `aura --version`, Ghostty's version, active keyboard layout, which Option key you pressed, the setting above, the effective `/hotkeys` entry, and whether tmux or SSH is involved. Compare with a direct Ghostty session. Aura Code supports both legacy ESC-prefixed Alt input and extended keyboard reports; a shell's raw-key display alone does not establish what Ghostty sends after the TUI negotiates its keyboard protocol.

## Update or remove

`aura update` prints the update steps; it does not change anything. In your checkout, save your
changes and run:

```bash
git pull && bun install && bun run build
```

To uninstall, run `bun unlink` in the checkout's `dist` directory, then remove the checkout.
User data remains in place. See [Uninstall](../README.md#uninstall) for optional data deletion.
