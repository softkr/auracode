import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { writeFileAtomically } from '../../infra/file/atomic-write.js';
import { readProjectMcpConfig, type ProjectMcpDocument } from './project-config.js';
import { readRecord } from './runtime/config.js';

const TRUST_FILE = 'project-mcp-trust.json';

/** What the user reads before approving; `servers` keeps `${VAR}` references unexpanded. */
export interface ProjectMcpReview {
  readonly path: string;
  readonly trusted: boolean;
  readonly error?: string;
  readonly request?: {
    readonly root: string;
    readonly textDigest: string;
    readonly servers: Record<string, unknown>;
  };
}

/**
 * A repository-owned `.mcp.json` starts programs and contacts servers, so it stays inert until
 * the user approves its exact text for that folder. Any edit needs a new approval.
 */
export async function isProjectMcpTrusted(
  dataDir: string,
  document: ProjectMcpDocument,
): Promise<boolean> {
  if (!document.source) return false;
  return (await readTrustedDigests(dataDir))[document.root] === document.source.textDigest;
}

export async function reviewProjectMcp(
  dataDir: string,
  workspaceRoot: string,
): Promise<ProjectMcpReview> {
  const document = await readProjectMcpConfig(workspaceRoot);
  return {
    path: document.path,
    trusted: await isProjectMcpTrusted(dataDir, document),
    ...(document.error ? { error: document.error } : {}),
    ...(document.source && document.entries.length > 0
      ? { request: { root: document.root, ...document.source } }
      : {}),
  };
}

/** Approves the reviewed text, not whatever the file holds by the time the user answers. */
export async function trustProjectMcp(
  dataDir: string,
  request: NonNullable<ProjectMcpReview['request']>,
): Promise<void> {
  // shortcut: no lock, so two approvals at the same instant can lose one; add one if that is reported.
  const projects = { ...(await readTrustedDigests(dataDir)), [request.root]: request.textDigest };
  await mkdir(dataDir, { recursive: true, mode: 0o700 });
  await writeFileAtomically(
    join(dataDir, TRUST_FILE),
    `${JSON.stringify({ version: 1, projects }, null, 2)}\n`,
    { mode: 0o600 },
  );
}

/** A missing or unreadable file means nothing is approved. */
async function readTrustedDigests(dataDir: string): Promise<Record<string, unknown>> {
  try {
    const state = readRecord(JSON.parse(await readFile(join(dataDir, TRUST_FILE), 'utf8')));
    return readRecord(state?.['projects']) ?? {};
  } catch {
    return {};
  }
}
