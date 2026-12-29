#!/usr/bin/env bash
# Build the current commit and install it on this Mac as a standalone copy:
#
#   bun run deploy:mac
#
# On `main` the checkout is first fast-forwarded to origin/main. The installed command
# does not depend on the checkout afterwards. User data in ~/.aura is not touched.

set -euo pipefail

readonly PACKAGE="@softkr/auracode"
# Bun's global manifest refers to the archive by path, so it has to outlive this script.
readonly ARCHIVES="$HOME/.local/share/aura-code"

log() { printf '==> %s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }

[ "$(uname -s)" = Darwin ] || die "this script installs on macOS only"
command -v git >/dev/null || die "git is required"
command -v bun >/dev/null || die "Bun is required: https://bun.sh"

cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain --untracked-files=no)" ] || die "commit or stash your changes first"

if [ "$(git branch --show-current)" = main ]; then
  log "updating main"
  git pull --quiet --ff-only origin main
fi
revision="$(git rev-parse --short=12 HEAD)"
version="$(bun -p 'require("./package.json").version')"
log "building $version ($revision)"
bun install --frozen-lockfile --silent
staging="$(mktemp -d)"
trap 'rm -rf "${staging:?}"' EXIT
if ! AURA_RELEASE_TAG="v$version" bun run --silent build >"$staging/build.log" 2>&1; then
  cat "$staging/build.log" >&2
  die "the build failed; nothing was installed"
fi

bun scripts/package-cli-release.mjs "v$version" "$staging/package" >/dev/null
archive="aura-code-$version.tar.gz"

log "checking the package in a temporary folder"
BUN_INSTALL="$staging/trial" bun add --global --silent "$staging/package/$archive"
[ "$("$staging/trial/bin/aura" --version)" = "$version" ] || die "the package does not start; nothing was installed"

log "installing"
mkdir -p "$ARCHIVES/$revision"
cp "$staging/package/$archive"* "$ARCHIVES/$revision/"
global_bin="$(bun pm bin --global)"
# A command linked to a checkout has to go first, or Bun would install into that checkout.
if [ -L "$(dirname "$(readlink -f "$global_bin")")/install/global/node_modules/$PACKAGE" ]; then
  (cd dist && bun unlink --silent)
fi
bun add --global --silent "$ARCHIVES/$revision/$archive"
[ "$("$global_bin/aura" --version)" = "$version" ] || die "aura does not start after the installation"
# The version alone cannot tell two builds of the same release apart.
grep -q "\"$(git rev-parse HEAD)\"" "$(dirname "$(readlink -f "$global_bin/aura")")/release.json" ||
  die "aura was not replaced by this build"

for old in "$ARCHIVES"/*/; do
  [ "$old" = "$ARCHIVES/$revision/" ] || rm -rf "${old:?}"
done

log "installed Aura Code $version ($revision)"
log "archive for other Macs: $ARCHIVES/$revision/$archive"
case ":$PATH:" in
  *":$global_bin:"*) ;;
  *) log "add $global_bin to your PATH to use it" ;;
esac
log "restart aura if it is running"
