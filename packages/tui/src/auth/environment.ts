import { join } from 'node:path';
import {
  getRuntimeBuildEnv,
  readExplicitBetaFeatureFromFile,
  resolveBetaFeature,
  type MavisBuildEnv,
  type MavisRegion,
} from '@mavis/config';
import {
  resolveProductBuildIdentity,
  type ProductBuildIdentity,
} from '@mavis/shared/product-build-identity';

export type TuiBuildEnvironment = 'test' | 'staging' | 'prod';
export type TuiBuildVariant = 'standard' | 'internal';
export type AuraDataEnvironment = TuiBuildEnvironment | 'dev';

declare const __TUI_BUILD_ENV__: TuiBuildEnvironment | undefined;
declare const __TUI_BUILD_VARIANT__: TuiBuildVariant | undefined;

export interface ResolveAuraAuthEnvironmentOptions {
  readonly embeddedBuildEnvironment?: TuiBuildEnvironment;
  readonly embeddedBuildVariant?: TuiBuildVariant;
  readonly runtimeRegion?: MavisRegion;
  readonly runtimeBuildEnv?: MavisBuildEnv;
}

export interface AuraAuthEnvironment {
  readonly region: MavisRegion;
  readonly buildEnv: MavisBuildEnv;
}

let startupBuildEnvironment: TuiBuildEnvironment | undefined;

export function setAuraStartupBuildEnvironment(
  environment: TuiBuildEnvironment | undefined,
): void {
  startupBuildEnvironment = environment;
}

export function resolveAuraBuildIdentity(
  options: ResolveAuraAuthEnvironmentOptions = {},
): ProductBuildIdentity {
  const embeddedBuildEnvironment =
    options.embeddedBuildEnvironment ?? readEmbeddedBuildEnvironment();
  const embeddedBuildVariant = options.embeddedBuildVariant ?? readEmbeddedBuildVariant();
  const runtimeBuildEnv = options.runtimeBuildEnv ?? getRuntimeBuildEnv();

  return resolveProductBuildIdentity({
    buildEnv: embeddedBuildEnvironment ?? normalizeRuntimeBuildEnvironment(runtimeBuildEnv),
    internalBuild: embeddedBuildVariant === 'internal',
  });
}

/**
 * The advisor ships in internal and test packages only.
 * Like Codex OAuth, the package identity decides: the process env does not carry the
 * internal-package flag, so the config file's resolved value cannot tell them apart.
 */
export function isAuraInternalFeatureReleased(
  feature: 'advisor',
  buildIdentity: Pick<ProductBuildIdentity, 'isInternalBuild'> &
    Partial<Pick<ProductBuildIdentity, 'buildEnv'>> = resolveAuraBuildIdentity(),
): boolean {
  return resolveBetaFeature(feature, undefined, {
    ...(buildIdentity.buildEnv ? { buildEnv: buildIdentity.buildEnv } : {}),
    internalBuild: buildIdentity.isInternalBuild,
  });
}

/**
 * The advisor as this process offers it: the package rollout is the ceiling, and an explicit
 * `beta.advisor: false` in config.yaml turns it off. The embedded Runtime projection and the TUI
 * entry share it, so a visible `/advisor` never disagrees with what the action can do.
 */
export function isAuraAdvisorAvailable(
  configured: boolean | undefined,
  buildIdentity: Pick<ProductBuildIdentity, 'isInternalBuild'> &
    Partial<Pick<ProductBuildIdentity, 'buildEnv'>> = resolveAuraBuildIdentity(),
): boolean {
  return isAuraInternalFeatureReleased('advisor', buildIdentity) && configured !== false;
}

/**
 * The explicit `beta.advisor` from config.yaml, read from the raw document so a resolved default
 * never passes for the user's own choice. An absent, unreadable or shapeless config leaves the
 * package rollout in charge; only an explicit `false` turns the advisor off.
 */
export function readAuraAdvisorConfigured(dataDir: string): boolean | undefined {
  try {
    return readExplicitBetaFeatureFromFile(join(dataDir, 'config.yaml'), 'advisor');
  } catch {
    return undefined;
  }
}

export function resolveAuraAuthEnvironment(
  options: ResolveAuraAuthEnvironmentOptions = {},
): AuraAuthEnvironment {
  const buildIdentity = resolveAuraBuildIdentity(options);

  return {
    region: options.runtimeRegion ?? 'cn',
    buildEnv: startupBuildEnvironment ?? buildIdentity.buildEnv ?? 'test',
  };
}

export function resolveAuraDataEnvironment(
  embeddedBuildEnvironment: TuiBuildEnvironment | undefined = readEmbeddedBuildEnvironment(),
): AuraDataEnvironment {
  return startupBuildEnvironment ?? embeddedBuildEnvironment ?? 'dev';
}

function readEmbeddedBuildEnvironment(): TuiBuildEnvironment | undefined {
  if (typeof __TUI_BUILD_ENV__ === 'undefined') return undefined;
  return __TUI_BUILD_ENV__;
}

function readEmbeddedBuildVariant(): TuiBuildVariant | undefined {
  if (typeof __TUI_BUILD_VARIANT__ === 'undefined') return undefined;
  return __TUI_BUILD_VARIANT__;
}

function normalizeRuntimeBuildEnvironment(environment: MavisBuildEnv): MavisBuildEnv {
  return environment === 'dev' ? 'test' : environment;
}
