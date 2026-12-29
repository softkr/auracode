import {
  closeSync,
  createReadStream,
  fstatSync,
  lstatSync,
  openSync,
  readSync,
  readdirSync,
  realpathSync,
  statSync,
  type Stats,
} from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';
import { createInterface } from 'node:readline';
import type {
  ObservabilityPrivacyClass,
  ObservabilityUploadDefault,
} from '../observability/types.js';

function modelAccessPrivatePath(file: string): boolean {
  const normalized = file.replaceAll('\\', '/');
  return (
    /(?:^|\/)codex-auth(?:\.|$)/u.test(normalized) ||
    /(?:^|\/)model-access\/(?:auth(?:\.|\/)|data\/|\.[^/]*account-)/u.test(normalized)
  );
}

export interface DiagnosticBundleLimits {
  maxFiles: number;
  maxBytes: number;
}

export interface DiagnosticArtifact {
  name: string;
  path?: string;
  content?: Buffer | string;
  bytes: number;
  source: string;
  privacy: ObservabilityPrivacyClass;
  uploadDefault: ObservabilityUploadDefault;
}

export interface DiagnosticSourceDescription {
  label: string;
  privacy: ObservabilityPrivacyClass;
  uploadDefault: ObservabilityUploadDefault;
}

export interface DiagnosticArtifactSource {
  id: string;
  describe(): DiagnosticSourceDescription;
  collect(input: DiagnosticArtifactCollectInput): Promise<DiagnosticArtifact[]>;
}

export interface DiagnosticArtifactCollectInput {
  sinceMs: number;
  /** 선택적 마감 시각: 파일 mtime으로 판단하며, 이보다 늦은(여유 포함) 파일은 수집하지 않는다. 전달하지 않으면 제한이 없다. */
  untilMs?: number;
  nowMs: number;
  limits: DiagnosticBundleLimits;
}

export interface DiagnosticBundleManifestSource {
  id: string;
  label: string;
  privacy: ObservabilityPrivacyClass;
  uploadDefault: ObservabilityUploadDefault;
  fileCount: number;
  bytes: number;
  skipped?: string;
}

export interface DiagnosticBundleManifest {
  schemaVersion: 1;
  generatedAtMs: number;
  sinceMs: number;
  untilMs?: number;
  sources: DiagnosticBundleManifestSource[];
  artifacts: DiagnosticBundleManifestArtifact[];
  limits: DiagnosticBundleLimits;
  totalFiles: number;
  totalBytes: number;
  skippedArtifacts?: Array<{ name: string; reason: string }>;
}

export interface DiagnosticBundleManifestArtifact {
  name: string;
  source: string;
  bytes: number;
  privacy: ObservabilityPrivacyClass;
  uploadDefault: ObservabilityUploadDefault;
}

export interface DiagnosticBundleResult {
  artifacts: DiagnosticArtifact[];
  manifest: DiagnosticBundleManifest;
}

export interface FileDiagnosticArtifactSourceOptions {
  id: string;
  label: string;
  dir: string;
  match: (fileName: string, relativeName?: string) => boolean;
  prefix: string;
  recursive?: boolean;
  privacy?: ObservabilityPrivacyClass;
  uploadDefault?: ObservabilityUploadDefault;
  maxBytesPerFile?: number;
  errorContext?: ErrorContextConfig;
  /** Overrides the bundle's time window for this source; files older than this are skipped. */
  sinceMs?: number;
  /**
   * 번들 전체의 마감 시각을 덮어쓴다. `Number.POSITIVE_INFINITY`는 이 출처를 마감 시각으로 거르지 않는다는 뜻이다(예: 세션별로 파일을 고르는 출처).
   */
  untilMs?: number;
}

export interface ErrorContextConfig {
  contextLines: number;
  maxOutputBytes: number;
  fallbackRecentMs: number;
  fallbackTailBytes: number;
  errorRegex?: RegExp;
}

const DEFAULT_ERROR_LEVEL_REGEX = /^(?:ERROR|WARN|FATAL)(?:\s|$)/;

/**
 * 마감 시각을 파일 mtime으로 판단할 때 두는 여유. 일 단위 파일(예: main-YYYY-MM-DD.log)의 mtime은 그날 마지막
 * 쓰기 시각이라, 마감 시각이 그날 중간이면 이 파일에도 마감 전 내용이 있으므로 하루를 더 허용한다.
 */
const UNTIL_MTIME_GRACE_MS = 24 * 60 * 60 * 1000;

/**
 * CSI escape sequences (SGR colors, cursor movement). Log files written
 * before the disk arm started stripping ANSI (see
 * `@mavis/shared/logging/structured-logger.ts`) carry colorized level
 * tokens like `\x1b[31mERROR\x1b[39m` that no plain-text `errorRegex` can
 * match; scanning the stripped line keeps those historical files eligible
 * for error-context extraction during their remaining retention window.
 */
const ANSI_CSI_PATTERN = /\u001b\[[0-9;?]*[ -/]*[@-~]/g;

function stripAnsi(line: string): string {
  return line.includes('\u001b') ? line.replace(ANSI_CSI_PATTERN, '') : line;
}

export class FileDiagnosticArtifactSource implements DiagnosticArtifactSource {
  readonly id: string;
  private readonly label: string;
  private readonly dir: string;
  private readonly match: (fileName: string, relativeName?: string) => boolean;
  private readonly prefix: string;
  private readonly recursive: boolean;
  private readonly privacy: ObservabilityPrivacyClass;
  private readonly uploadDefault: ObservabilityUploadDefault;
  private readonly maxBytesPerFile: number | undefined;
  private readonly errorContext: ErrorContextConfig | undefined;
  private readonly sinceMs: number | undefined;
  private readonly untilMs: number | undefined;

  constructor(options: FileDiagnosticArtifactSourceOptions) {
    this.id = options.id;
    this.label = options.label;
    this.dir = options.dir;
    this.match = options.match;
    this.prefix = options.prefix;
    this.recursive = options.recursive ?? false;
    this.privacy = options.privacy ?? 'sensitive';
    this.uploadDefault = options.uploadDefault ?? 'consent-required';
    this.maxBytesPerFile = options.maxBytesPerFile;
    this.errorContext = options.errorContext;
    this.sinceMs = options.sinceMs;
    this.untilMs = options.untilMs;
  }

  describe(): DiagnosticSourceDescription {
    return {
      label: this.label,
      privacy: this.privacy,
      uploadDefault: this.uploadDefault,
    };
  }

  async collect(input: DiagnosticArtifactCollectInput): Promise<DiagnosticArtifact[]> {
    let entries: Array<{ relativeName: string; absolutePath: string }>;
    let dirRealPath: string;
    try {
      dirRealPath = realpathSync(this.dir);
      entries = this.recursive
        ? listRecursiveFiles(this.dir, this.match)
        : readdirSync(this.dir)
            .filter((name) => this.match(name, name))
            .sort()
            .map((name) => ({ relativeName: name, absolutePath: join(this.dir, name) }));
    } catch {
      return [];
    }

    const artifacts: DiagnosticArtifact[] = [];
    for (const { entry, stat } of this.newestFirst(entries, input)) {
      if (modelAccessPrivatePath(entry.absolutePath)) continue;
      try {
        const artifact = await this.collectFile(entry, stat, dirRealPath, input);
        if (artifact) artifacts.push(artifact);
      } catch {
        // Files can disappear or become unreadable while collection is running.
        continue;
      }
    }
    return artifacts;
  }

  /**
   * 시간 창 안의 일반 파일만 남기고 mtime 기준 최신순으로 정렬한다: 총량을 넘으면 가장 오래된 파일부터 버려진다.
   * 마감 시각은 UNTIL_MTIME_GRACE_MS만큼 더 허용한다.
   */
  private newestFirst(
    entries: Array<{ relativeName: string; absolutePath: string }>,
    input: DiagnosticArtifactCollectInput,
  ): Array<{ entry: { relativeName: string; absolutePath: string }; stat: Stats }> {
    const sinceMs = this.sinceMs ?? input.sinceMs;
    const latestMtimeMs =
      (this.untilMs ?? input.untilMs ?? Number.POSITIVE_INFINITY) + UNTIL_MTIME_GRACE_MS;
    const candidates: Array<{
      entry: { relativeName: string; absolutePath: string };
      stat: Stats;
    }> = [];
    for (const entry of entries) {
      try {
        const stat = lstatSync(entry.absolutePath);
        if (stat.isSymbolicLink() || !stat.isFile()) continue;
        if (stat.mtimeMs < sinceMs || stat.mtimeMs > latestMtimeMs) continue;
        candidates.push({ entry, stat });
      } catch {
        // Files can disappear or become unreadable while collection is running.
        continue;
      }
    }
    return candidates.sort(
      (left, right) =>
        right.stat.mtimeMs - left.stat.mtimeMs ||
        left.entry.relativeName.localeCompare(right.entry.relativeName),
    );
  }

  private async collectFile(
    entry: { relativeName: string; absolutePath: string },
    stat: Stats,
    dirRealPath: string,
    input: DiagnosticArtifactCollectInput,
  ): Promise<DiagnosticArtifact | undefined> {
    const path = entry.absolutePath;
    if (!isPathInside(dirRealPath, realpathSync(path))) return undefined;
    if (this.errorContext) {
      const content = await extractErrorContext(path, stat.mtimeMs, input.nowMs, this.errorContext);
      return content ? this.artifact(entry.relativeName, Buffer.from(content, 'utf-8')) : undefined;
    }
    if (this.maxBytesPerFile && stat.size > this.maxBytesPerFile) {
      return this.artifact(entry.relativeName, tailFile(path, this.maxBytesPerFile));
    }
    return {
      name: `${this.prefix}${entry.relativeName.replaceAll('\\', '/')}`,
      path,
      bytes: stat.size,
      source: this.id,
      privacy: this.privacy,
      uploadDefault: this.uploadDefault,
    };
  }

  private artifact(fileName: string, content: Buffer): DiagnosticArtifact {
    return {
      name: `${this.prefix}${fileName.replaceAll('\\', '/')}`,
      content,
      bytes: content.byteLength,
      source: this.id,
      privacy: this.privacy,
      uploadDefault: this.uploadDefault,
    };
  }
}

function listRecursiveFiles(
  root: string,
  match: (fileName: string, relativeName?: string) => boolean,
): Array<{ relativeName: string; absolutePath: string }> {
  const results: Array<{ relativeName: string; absolutePath: string }> = [];
  const visit = (dir: string, relativeDir: string): void => {
    for (const name of readdirSync(dir).sort()) {
      const absolutePath = join(dir, name);
      const relativeName = relativeDir ? `${relativeDir}/${name}` : name;
      let info;
      try {
        info = lstatSync(absolutePath);
      } catch {
        continue;
      }
      if (info.isSymbolicLink()) continue;
      if (info.isDirectory()) {
        visit(absolutePath, relativeName);
        continue;
      }
      if (!info.isFile() || !match(name, relativeName)) continue;
      results.push({ relativeName, absolutePath });
    }
  };
  const rootStat = statSync(root);
  if (!rootStat.isDirectory()) return [];
  visit(root, '');
  return results;
}

export class StaticDiagnosticArtifactSource implements DiagnosticArtifactSource {
  readonly id: string;
  private readonly label: string;
  private readonly artifacts: DiagnosticArtifact[];

  constructor(id: string, label: string, artifacts: DiagnosticArtifact[]) {
    this.id = id;
    this.label = label;
    this.artifacts = artifacts;
  }

  describe(): DiagnosticSourceDescription {
    let privacy: ObservabilityPrivacyClass = 'safe';
    if (this.artifacts.some((artifact) => artifact.privacy === 'sensitive')) {
      privacy = 'sensitive';
    } else if (this.artifacts.some((artifact) => artifact.privacy === 'masked')) {
      privacy = 'masked';
    }
    let uploadDefault: ObservabilityUploadDefault = 'include';
    if (this.artifacts.some((artifact) => artifact.uploadDefault === 'consent-required')) {
      uploadDefault = 'consent-required';
    } else if (this.artifacts.some((artifact) => artifact.uploadDefault === 'exclude')) {
      uploadDefault = 'exclude';
    }
    return { label: this.label, privacy, uploadDefault };
  }

  async collect(): Promise<DiagnosticArtifact[]> {
    return this.artifacts;
  }
}

function resolveBundleLimits(limits?: Partial<DiagnosticBundleLimits>): DiagnosticBundleLimits {
  return {
    maxFiles: limits?.maxFiles ?? 256,
    maxBytes: limits?.maxBytes ?? 512 * 1024 * 1024,
  };
}

/** 마감 시각은 전달했을 때만 수집 파라미터와 목록에 나타난다. */
function untilWindow(untilMs: number | undefined): { untilMs?: number } {
  return untilMs === undefined ? {} : { untilMs };
}

/** A source's artifacts, or none and the reason it failed. */
async function collectSource(
  source: DiagnosticArtifactSource,
  input: DiagnosticArtifactCollectInput,
): Promise<{ readonly collected: DiagnosticArtifact[]; readonly failure?: string }> {
  try {
    return { collected: await source.collect(input) };
  } catch (err) {
    return { collected: [], failure: err instanceof Error ? err.message : String(err) };
  }
}

export async function collectDiagnosticBundle(input: {
  sources: DiagnosticArtifactSource[];
  sinceMs: number;
  /** 선택적 마감 시각. 각 출처에 그대로 전달하며, 전달하지 않으면 동작이 바뀌지 않는다. */
  untilMs?: number;
  nowMs?: number;
  limits?: Partial<DiagnosticBundleLimits>;
}): Promise<DiagnosticBundleResult> {
  const limits = resolveBundleLimits(input.limits);
  const nowMs = input.nowMs ?? Date.now();
  const window = untilWindow(input.untilMs);
  const collectInput: DiagnosticArtifactCollectInput = {
    sinceMs: input.sinceMs,
    ...window,
    nowMs,
    limits,
  };
  const artifacts: DiagnosticArtifact[] = [];
  const manifestSources: DiagnosticBundleManifestSource[] = [];
  let totalBytes = 0;
  const skippedArtifacts: Array<{ name: string; reason: string }> = [];

  for (const source of input.sources) {
    const description = source.describe();
    const { collected, failure } = await collectSource(source, collectInput);
    let skipped = failure;

    const accepted: DiagnosticArtifact[] = [];
    for (const artifact of collected) {
      if (modelAccessPrivatePath(artifact.path ?? artifact.name)) {
        skippedArtifacts.push({ name: artifact.name, reason: 'private_model_access_credential' });
        continue;
      }
      if (artifacts.length + accepted.length + 1 > limits.maxFiles) {
        skipped = 'diagnostic_bundle_too_many_files';
        break;
      }
      if (totalBytes + artifact.bytes > limits.maxBytes) {
        skipped = 'diagnostic_bundle_too_large';
        skippedArtifacts.push({ name: artifact.name, reason: skipped });
        continue;
      }
      accepted.push(artifact);
      totalBytes += artifact.bytes;
    }
    artifacts.push(...accepted);
    manifestSources.push({
      id: source.id,
      label: description.label,
      privacy: description.privacy,
      uploadDefault: description.uploadDefault,
      fileCount: accepted.length,
      bytes: accepted.reduce((sum, artifact) => sum + artifact.bytes, 0),
      ...(skipped ? { skipped } : {}),
    });
  }

  return {
    artifacts,
    manifest: {
      schemaVersion: 1,
      generatedAtMs: nowMs,
      sinceMs: input.sinceMs,
      ...window,
      sources: manifestSources,
      artifacts: artifacts.map((artifact) => ({
        name: artifact.name,
        source: artifact.source,
        bytes: artifact.bytes,
        privacy: artifact.privacy,
        uploadDefault: artifact.uploadDefault,
      })),
      limits,
      totalFiles: artifacts.length,
      totalBytes,
      ...(skippedArtifacts.length > 0 ? { skippedArtifacts } : {}),
    },
  };
}

function isPathInside(root: string, child: string): boolean {
  const rel = relative(root, child);
  return rel === '' || (!!rel && !rel.startsWith('..') && !isAbsolute(rel));
}

function tailFile(path: string, maxBytes: number): Buffer {
  const fd = openSync(path, 'r');
  try {
    const { size } = fstatSync(fd);
    const readBytes = Math.min(size, maxBytes);
    const buffer = Buffer.alloc(readBytes);
    readSync(fd, buffer, 0, readBytes, Math.max(0, size - readBytes));
    if (size <= maxBytes) return buffer;
    const marker = Buffer.from('\n... [truncated to tail] ...\n', 'utf-8');
    return Buffer.concat([marker, buffer]);
  } finally {
    closeSync(fd);
  }
}

async function extractErrorContext(
  path: string,
  mtimeMs: number,
  nowMs: number,
  config: ErrorContextConfig,
): Promise<string | null> {
  const errorRegex = config.errorRegex ?? DEFAULT_ERROR_LEVEL_REGEX;
  const stream = createReadStream(path, { encoding: 'utf-8' });
  const rl = createInterface({ input: stream, crlfDelay: Number.POSITIVE_INFINITY });
  const before: Array<{ index: number; line: string }> = [];
  const output: string[] = [];
  let bytes = 0;
  let lineIndex = 0;
  let lastEmittedIndex = -1;
  let afterUntil = -1;
  let hitCount = 0;
  let truncated = false;

  const emitLine = (index: number, line: string): boolean => {
    if (index <= lastEmittedIndex) return true;
    if (lastEmittedIndex >= 0 && index > lastEmittedIndex + 1) {
      output.push('... [context skipped] ...');
    }
    bytes += Buffer.byteLength(line, 'utf-8') + 1;
    if (bytes > config.maxOutputBytes) {
      output.push('... [truncated] ...');
      truncated = true;
      return false;
    }
    output.push(line);
    lastEmittedIndex = index;
    return true;
  };

  const consumeLine = (line: string): void => {
    if (errorRegex.test(line)) {
      hitCount += 1;
      before.every((entry) => emitLine(entry.index, entry.line));
      if (!truncated) emitLine(lineIndex, line);
      afterUntil = Math.max(afterUntil, lineIndex + config.contextLines);
    } else if (lineIndex <= afterUntil) {
      emitLine(lineIndex, line);
    }
    if (truncated) return;
    before.push({ index: lineIndex, line });
    while (before.length > config.contextLines) before.shift();
    lineIndex += 1;
  };

  try {
    for await (const rawLine of rl) {
      // Match and emit the ANSI-stripped line: historical colorized files
      // stay scannable and the extracted context reads as plain text.
      consumeLine(stripAnsi(rawLine));
      if (truncated) break;
    }
  } finally {
    rl.close();
    stream.destroy();
  }

  if (hitCount === 0) {
    if (nowMs - mtimeMs > config.fallbackRecentMs) return null;
    return tailFile(path, config.fallbackTailBytes).toString('utf-8');
  }
  return output.join('\n');
}
