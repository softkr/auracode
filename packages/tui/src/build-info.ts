import { readFileSync } from 'node:fs';

/** The oldest Bun release this code is verified with. */
export const AURA_CODE_MIN_BUN_VERSION = '1.5.0';
export const TUI_BUILD_PROFILE = 'tui';
export const AURA_CODE_PACKAGE_NAME = '@softkr/auracode';
/** The workspace package, which is the identity only when the CLI runs from source. */
const TUI_WORKSPACE_PACKAGE_NAME = '@auracode/tui';

interface PackageManifest {
  name: string;
  version: string;
}

export function resolveTuiPackageVersion(moduleUrl: string | URL = import.meta.url): string {
  return resolveTuiPackageManifest(moduleUrl).version;
}

/** True when the CLI runs from the workspace sources instead of a build. */
export function isTuiWorkspaceRun(moduleUrl: string | URL = import.meta.url): boolean {
  return resolveTuiPackageManifest(moduleUrl).name === TUI_WORKSPACE_PACKAGE_NAME;
}

function resolveTuiPackageManifest(moduleUrl: string | URL): PackageManifest {
  for (const relativePath of ['./package.json', '../package.json']) {
    try {
      const { name, version } = JSON.parse(
        readFileSync(new URL(relativePath, moduleUrl), 'utf8'),
      ) as Partial<PackageManifest>;
      if (
        (name === AURA_CODE_PACKAGE_NAME || name === TUI_WORKSPACE_PACKAGE_NAME) &&
        typeof version === 'string' &&
        version.length > 0
      ) {
        return { name, version };
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  throw new Error(`Cannot resolve ${AURA_CODE_PACKAGE_NAME} package version`);
}

export function supportsTuiBunVersion(version = process.versions.bun): boolean {
  const match = /^(\d+)\.(\d+)\./u.exec(version ?? '');
  if (!match) return false;
  const [minMajor = 0, minMinor = 0] = AURA_CODE_MIN_BUN_VERSION.split('.').map(Number);
  const major = Number(match[1]);
  return major > minMajor || (major === minMajor && Number(match[2]) >= minMinor);
}

export const AURA_CODE_VERSION = resolveTuiPackageVersion();
