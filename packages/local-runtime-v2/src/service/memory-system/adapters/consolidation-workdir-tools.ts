/**
 * §5.6 INCREMENTAL 정리 agent의 파일 도구.
 *
 * 경계가 곧 보안 모델이다. 도구는 작업 디렉터리 안의 상대 Markdown 파일 경로만 받으며
 * (`createConsolidationWorkdir`의 명명 제약과 일치), 경로 탐색, 절대 경로,
 * Markdown이 아닌 파일은 모두 거부한다. 실패는 isError 도구 결과로 반환하고 던지지 않는다.
 */
import { lstat, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';

import { Type, type TSchema } from '@sinclair/typebox';
import { isMemoryPath, readFileWindow } from '../orchestration/memory-files.js';

/** 내부 정리 agent가 쓸 수 있는 단일 도구: typebox 매개변수 schema + 경계가 바인딩된 실행기. */
export interface MemoryAgentToolDefinition {
  readonly name: string;
  readonly description: string;
  /** typebox schema. 하위 모델 인프라가 Provider에 그대로 전달한다. */
  readonly parameters: TSchema;
  execute(args: Record<string, unknown>): Promise<{
    readonly text: string;
    readonly isError?: boolean;
  }>;
}

/** 파일 하나의 덮어쓰기 상한: 모델의 폭주 출력을 막는다. 정상 산출물은 이 값보다 훨씬 작다. */
const MAX_WRITE_BYTES = 2 * 1024 * 1024;

async function resolveSafePath(
  workDir: string,
  name: unknown,
  allowMissing = false,
): Promise<string | undefined> {
  if (!isMemoryPath(name) || !name.endsWith('.md')) return undefined;
  const base = resolve(workDir);
  const full = resolve(join(base, name));
  if (!full.startsWith(base + sep)) return undefined;
  const parts = name.split('/');
  let current = base;
  try {
    const root = await lstat(base);
    if (!root.isDirectory() || root.isSymbolicLink()) return undefined;
    for (let i = 0; i < parts.length; i++) {
      current = join(current, parts[i]!);
      const final = i === parts.length - 1;
      if (!(await isSafeEntry(current, final, allowMissing))) return undefined;
    }
    return full;
  } catch {
    return undefined;
  }
}

async function isSafeEntry(path: string, final: boolean, allowMissing: boolean): Promise<boolean> {
  try {
    const stat = await lstat(path);
    if (stat.isSymbolicLink()) return false;
    return final ? stat.isFile() : stat.isDirectory();
  } catch (error) {
    return final && allowMissing && (error as NodeJS.ErrnoException).code === 'ENOENT';
  }
}

async function listFiles(root: string, prefix = ''): Promise<string[]> {
  const names: string[] = [];
  for (const entry of await readdir(join(root, prefix), { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) names.push(...(await listFiles(root, path)));
    else if (entry.isFile() && entry.name.endsWith('.md')) names.push(path);
  }
  return names.sort();
}

type ToolOutcome = Awaited<ReturnType<MemoryAgentToolDefinition['execute']>>;

/** 산출물 두 개만 쓸 수 있고 나머지 입력 파일은 읽기 전용이다. */
async function resolveArtifact(
  workDir: string,
  name: unknown,
): Promise<{ readonly full: string; readonly name: string } | { readonly error: ToolOutcome }> {
  if (name !== 'MEMORY.md' && name !== 'memory_summary.md') {
    return { error: { text: 'Only the two memory artifacts are writable.', isError: true } };
  }
  const full = await resolveSafePath(workDir, name, true);
  if (!full) return { error: { text: `Invalid file name: ${name}`, isError: true } };
  return { full, name };
}

/** 산출물의 현재 본문을 읽는다. 파일이 아직 없으면 빈 값으로 보고, 그 밖의 읽기 실패는 undefined를 반환한다. */
async function readExisting(full: string): Promise<string | undefined> {
  try {
    return await readFile(full, 'utf8');
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? '' : undefined;
  }
}

async function saveArtifact(
  full: string,
  name: string,
  content: string,
  verb: string,
): Promise<ToolOutcome> {
  if (Buffer.byteLength(content, 'utf8') > MAX_WRITE_BYTES) {
    return { text: 'Content exceeds the per-file write limit.', isError: true };
  }
  try {
    await writeFile(full, content, 'utf8');
    return { text: `${verb} ${name}.` };
  } catch {
    return { text: `Failed to write ${name}.`, isError: true };
  }
}

export function createConsolidationWorkdirTools(
  workDir: string,
): readonly MemoryAgentToolDefinition[] {
  return [
    {
      name: 'list_files',
      description: 'List all files in the consolidation working directory.',
      parameters: Type.Object({}, { additionalProperties: false }),
      async execute() {
        try {
          const names = await listFiles(workDir);
          return { text: names.length > 0 ? names.join('\n') : '(empty)' };
        } catch {
          return { text: 'Working directory is not readable.', isError: true };
        }
      },
    },
    {
      name: 'read_file',
      description:
        'Read up to 200 lines of a working file. Use next_line_offset to continue; null means end of file.',
      parameters: Type.Object(
        { path: Type.String(), line_offset: Type.Optional(Type.Integer({ minimum: 1 })) },
        { additionalProperties: false },
      ),
      async execute(args) {
        const full = await resolveSafePath(workDir, args.path);
        if (!full) return { text: `Invalid file name: ${String(args.path)}`, isError: true };
        try {
          const result = readFileWindow(
            String(args.path),
            await readFile(full, 'utf8'),
            args.line_offset as number | undefined,
            64 * 1024,
          );
          return result.status === 'ok'
            ? { text: JSON.stringify(result.result) }
            : { text: result.message, isError: true };
        } catch {
          return { text: `File not found: ${String(args.path)}`, isError: true };
        }
      },
    },
    {
      name: 'write_file',
      description:
        'Overwrite one file in the working directory with the given content. ' +
        'Only MEMORY.md and memory_summary.md need to be produced.',
      parameters: Type.Object(
        {
          path: Type.String({ description: 'File name, e.g. MEMORY.md' }),
          content: Type.String(),
        },
        { additionalProperties: false },
      ),
      async execute(args) {
        const target = await resolveArtifact(workDir, args.path);
        if ('error' in target) return target.error;
        if (typeof args.content !== 'string') {
          return { text: 'content must be a string.', isError: true };
        }
        return saveArtifact(target.full, target.name, args.content, 'Wrote');
      },
    },
    {
      name: 'edit_file',
      description:
        'Replace one exact, unique snippet of MEMORY.md or memory_summary.md. ' +
        'old_string must appear exactly once; new_string may be empty to delete it. ' +
        'Prefer this over rewriting the whole file for incremental changes.',
      parameters: Type.Object(
        {
          path: Type.String({ description: 'File name, e.g. MEMORY.md' }),
          old_string: Type.String({ description: 'Exact text to replace, copied from the file.' }),
          new_string: Type.String(),
        },
        { additionalProperties: false },
      ),
      async execute(args) {
        const target = await resolveArtifact(workDir, args.path);
        if ('error' in target) return target.error;
        const { old_string: oldText, new_string: newText } = args;
        if (typeof oldText !== 'string' || !oldText || typeof newText !== 'string') {
          return { text: 'old_string must be non-empty text and new_string text.', isError: true };
        }
        const current = await readExisting(target.full);
        if (!current) return { text: `${target.name} is empty or missing.`, isError: true };
        const first = current.indexOf(oldText);
        if (first < 0) return { text: 'old_string was not found.', isError: true };
        if (current.indexOf(oldText, first + oldText.length) >= 0) {
          return {
            text: 'old_string appears more than once; include more surrounding text.',
            isError: true,
          };
        }
        const next = current.slice(0, first) + newText + current.slice(first + oldText.length);
        return saveArtifact(target.full, target.name, next, 'Edited');
      },
    },
  ];
}
