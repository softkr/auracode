import { getPrimaryDataDirPath, getProfile } from '@mavis/config';
import { resolveAuraDataEnvironment, type AuraDataEnvironment } from '../auth/environment.js';
import {
  configureTuiRuntimeEnvironment,
  getTuiManagedProcessDataDir,
  isInheritedParentRuntimeManaged,
  isTuiManagedProcessDataDir,
} from '../cli/environment.js';
import {
  DEFAULT_TUI_PROFILE_NAME,
  normalizeTuiProfile,
  parseTuiProfileName,
  peekCliProfileFromArgv,
} from './profile.js';

export type TuiDefaultDataDirResolver = () => string;

export interface TuiDataDirEnvironment {
  AURA_DATA_DIR?: string;
  MAVIS_DATA_DIR?: string;
  AURA_PROFILE?: string;
  __MAVIS_RUNTIME_MANAGED?: string;
}

export interface PrepareTuiDataDirOptions {
  environment?: TuiDataDirEnvironment;
  profile?: string | null;
  homeDir?: string;
  getBuildEnv?: () => AuraDataEnvironment;
  getDefaultDataDir?: TuiDefaultDataDirResolver;
  configureRuntimeEnvironment?: typeof configureTuiRuntimeEnvironment;
}

let selectedCliProfile: string | undefined;

export function setSelectedTuiCliProfile(profile: string | undefined): void {
  selectedCliProfile =
    profile !== undefined ? parseTuiProfileName(profile, '--profile') : undefined;
}

export function readEnvironmentProfile(
  environment: TuiDataDirEnvironment = process.env,
): string | undefined {
  const auraProfile = environment.AURA_PROFILE;
  if (auraProfile !== undefined && auraProfile !== '') {
    return parseTuiProfileName(auraProfile, 'AURA_PROFILE');
  }
  return undefined;
}

function readDataDirOverride(
  environment: TuiDataDirEnvironment,
  hasExplicitCliProfile = false,
): string | undefined {
  if (isTuiManagedProcessDataDir(environment)) return undefined;
  // A child CLI spawned inside a parent Aura Code Runtime's Bash inherits __MAVIS_RUNTIME_MANAGED=1
  // at process startup alongside the parent's AURA_DATA_DIR; an explicit --profile on that child wins.
  if (hasExplicitCliProfile && isInheritedParentRuntimeManaged(environment)) return undefined;
  const auraDataDir = environment.AURA_DATA_DIR?.trim();
  if (auraDataDir) return auraDataDir;

  const mavisDataDir = environment.MAVIS_DATA_DIR?.trim();
  return mavisDataDir || undefined;
}

export function resolveActiveTuiProfile(
  explicitProfile?: string,
  environment: TuiDataDirEnvironment = process.env,
): string | undefined {
  const effectiveCli = explicitProfile !== undefined ? explicitProfile : selectedCliProfile;
  const validatedCli =
    effectiveCli !== undefined ? parseTuiProfileName(effectiveCli, '--profile') : undefined;
  const validatedEnv = validatedCli === undefined ? readEnvironmentProfile(environment) : undefined;
  if (readDataDirOverride(environment, validatedCli !== undefined)) return undefined;
  return validatedCli ?? validatedEnv;
}

export function resolveDefaultTuiDataDir(
  _buildEnv: AuraDataEnvironment,
  getPrimaryDataDir: typeof getPrimaryDataDirPath = getPrimaryDataDirPath,
  getCurrentProfile: typeof getProfile = getProfile,
  homeDir?: string,
): string {
  const currentProfile = getCurrentProfile();
  return getPrimaryDataDir(
    homeDir,
    currentProfile === DEFAULT_TUI_PROFILE_NAME ? null : currentProfile,
  );
}

function defaultTuiDataDir(): string {
  return resolveDefaultTuiDataDir(resolveAuraDataEnvironment());
}

function resolveEffectiveTuiDataDir(options: {
  readonly environment: TuiDataDirEnvironment;
  readonly explicitProfile: string | null | undefined;
  readonly homeDir?: string;
  readonly allowManagedStartupDir: boolean;
  readonly fallbackDataDir: () => string;
}): string {
  const { environment, explicitProfile, homeDir, allowManagedStartupDir, fallbackDataDir } =
    options;
  const override = readDataDirOverride(environment, explicitProfile !== undefined);
  if (override) return override;
  if (explicitProfile !== undefined) {
    return getPrimaryDataDirPath(homeDir, normalizeTuiProfile(explicitProfile, '--profile'));
  }
  const envProfile = readEnvironmentProfile(environment);
  if (envProfile !== undefined) {
    return getPrimaryDataDirPath(homeDir, normalizeTuiProfile(envProfile, 'AURA_PROFILE'));
  }
  if (allowManagedStartupDir) {
    const managed = getTuiManagedProcessDataDir(environment);
    if (managed) return managed;
  }
  return fallbackDataDir();
}

export function getTuiDataDirPath(
  environment: TuiDataDirEnvironment = process.env,
  getDefaultDataDir: () => string = defaultTuiDataDir,
  argv?: readonly string[],
): string {
  const cliProfile =
    selectedCliProfile ??
    (argv !== undefined
      ? peekCliProfileFromArgv(argv)
      : environment === process.env
        ? peekCliProfileFromArgv(process.argv.slice(2))
        : undefined);
  return resolveEffectiveTuiDataDir({
    environment,
    explicitProfile: cliProfile,
    allowManagedStartupDir: getDefaultDataDir === defaultTuiDataDir,
    fallbackDataDir: getDefaultDataDir,
  });
}

export function resolveTuiDataDir(
  getDefaultDataDir: TuiDefaultDataDirResolver = defaultTuiDataDir,
  environment: TuiDataDirEnvironment = process.env,
): string {
  return getTuiDataDirPath(environment, getDefaultDataDir);
}

export async function prepareTuiDataDir(options: PrepareTuiDataDirOptions = {}): Promise<string> {
  const environment = options.environment ?? process.env;
  const effectiveExplicit = options.profile !== undefined ? options.profile : selectedCliProfile;
  const buildEnv = (options.getBuildEnv ?? resolveAuraDataEnvironment)();
  const dataDir = resolveEffectiveTuiDataDir({
    environment,
    explicitProfile: effectiveExplicit,
    homeDir: options.homeDir,
    allowManagedStartupDir: options.homeDir === undefined,
    fallbackDataDir:
      options.getDefaultDataDir ??
      (() =>
        resolveDefaultTuiDataDir(buildEnv, getPrimaryDataDirPath, getProfile, options.homeDir)),
  });

  (options.configureRuntimeEnvironment ?? configureTuiRuntimeEnvironment)({
    dataDir,
  });
  return dataDir;
}
