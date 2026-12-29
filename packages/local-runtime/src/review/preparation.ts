import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { isKoreanLocale } from '../utils/locale.js';
import type { ReviewPreferencesService } from './preferences.js';
import type { ReviewChangedFile, ReviewChangedRange, ReviewMode, ReviewTrigger } from './types.js';

const execFileAsync = promisify(execFile);

export interface PreparedReviewContext {
  reviewRunId: string;
  workspace: string;
  responseLanguage: 'ko' | 'en';
  revisionStatus: 'available' | 'partial' | 'unavailable';
  changedFiles?: Map<string, ReviewChangedFile>;
  warnings?: Array<{ code: 'git_state_failed' | 'revision_failed'; path?: string }>;
}

export interface PreparedReview {
  mode: ReviewMode;
  trigger: ReviewTrigger;
  responseLanguage: 'ko' | 'en';
  reviewPrompt: string;
  displayPrompt: string;
  request: string;
  context: PreparedReviewContext;
}

export interface ReviewPromptTemplates {
  readonly reviewer: string;
  readonly candidates: string;
}

export const REVIEW_PROMPT_KEYS = {
  reviewer: 'workflow/code-review/reviewer-system.md',
  candidates: 'workflow/code-review/review-candidates.md',
} as const;

export class ReviewPreparationService {
  constructor(
    private readonly deps: {
      preferences: ReviewPreferencesService;
      configGetter: () => { review?: { mode?: unknown } };
      localeGetter: () => string;
    },
  ) {}

  async prepare(
    input: {
      workspace: string;
      trigger: ReviewTrigger;
      request: string;
      requestedMode?: ReviewMode;
    },
    promptTemplates: ReviewPromptTemplates,
  ): Promise<PreparedReview> {
    const responseLanguage = isKoreanLocale(this.deps.localeGetter()) ? 'ko' : 'en';
    const mode = input.requestedMode ?? resolveConfiguredMode(this.deps.configGetter());
    const [templates, userRules, gitContext] = await Promise.all([
      Promise.resolve(promptTemplates),
      this.deps.preferences.get(),
      collectChangedLines(input.workspace),
    ]);
    const context: PreparedReviewContext = {
      reviewRunId: `review_${randomUUID()}`,
      workspace: input.workspace,
      responseLanguage,
      ...gitContext,
    };
    const responseLanguageInstruction = buildResponseLanguageInstruction(responseLanguage);
    const customRules = userRules.trim()
      ? [
          '',
          '## User review rules',
          '',
          'Apply these user-authored rules when they do not conflict with the reviewer instructions above:',
          '<user-review-rules>',
          escapeClosingTag(userRules, 'user-review-rules'),
          '</user-review-rules>',
        ].join('\n')
      : '';
    return {
      mode,
      trigger: input.trigger,
      responseLanguage,
      reviewPrompt:
        [
          templates.reviewer.trim(),
          templates.candidates.trim(),
          `## Required response language for this run\n\n${responseLanguageInstruction}`,
        ].join('\n\n') + customRules,
      displayPrompt: input.request,
      request: input.request,
      context,
    };
  }
}

export function resolveBuiltinReviewPromptDir(): string {
  return resolve(dirname(fileURLToPath(import.meta.url)), '../../assets/prompts/code-review');
}

export async function loadBuiltinReviewPromptTemplates(
  promptDir: string,
): Promise<ReviewPromptTemplates> {
  const [reviewer, candidates] = await Promise.all([
    loadReviewPrompt(promptDir, 'reviewer-system.md'),
    loadReviewPrompt(promptDir, 'review-candidates.md'),
  ]);
  return { reviewer, candidates };
}

function resolveConfiguredMode(config: { review?: { mode?: unknown } }): ReviewMode {
  return config.review?.mode === 'inline' ? 'inline' : 'subagent';
}

function buildResponseLanguageInstruction(language: 'ko' | 'en'): string {
  return language === 'ko'
    ? '이번 리뷰에서 사용자에게 보이는 모든 텍스트는 반드시 한국어로 작성해야 합니다. 이 요구는 summary, 각 finding의 title과 content, 보고할 문제가 없을 때의 일반 텍스트 결론에 적용됩니다. 코드 식별자, 파일 경로, 원본 오류 텍스트는 원문을 유지할 수 있습니다.'
    : 'All user-facing review text for this run must be written in English. This applies to the summary, every finding title and content, and the ordinary-text conclusion when there are no reportable issues; code identifiers, file paths, and original error text may remain unchanged.';
}

async function collectChangedLines(
  workspace: string,
): Promise<Pick<PreparedReviewContext, 'revisionStatus' | 'changedFiles' | 'warnings'>> {
  try {
    const [{ stdout: trackedOutput }, { stdout: untrackedOutput }] = await Promise.all([
      execGit(workspace, ['diff', '--name-status', '-z', 'HEAD', '--']),
      execGit(workspace, ['ls-files', '--others', '--exclude-standard', '-z']),
    ]);
    const tracked = parseNameStatus(trackedOutput);
    const untracked = splitNul(untrackedOutput);
    const changedFiles = new Map<string, ReviewChangedFile>();
    const warnings: Array<{ code: 'revision_failed'; path: string }> = [];

    for (const file of tracked) {
      const path = file.path;
      try {
        const { stdout } = await execGit(workspace, [
          'diff',
          '--unified=0',
          '--no-color',
          'HEAD',
          '--',
          path,
        ]);
        changedFiles.set(path, {
          ...file,
          ranges: parseChangedLineRanges(stdout),
        });
      } catch {
        changedFiles.set(path, { ...file, ranges: [] });
        warnings.push({ code: 'revision_failed', path });
      }
    }
    for (const path of untracked) {
      try {
        const text = await readFile(resolve(workspace, path), 'utf8');
        const lineCount = countTextLines(text);
        changedFiles.set(path, {
          path,
          status: 'added',
          ranges:
            lineCount > 0 ? [{ side: 'new', kind: 'added', startLine: 1, endLine: lineCount }] : [],
        });
      } catch {
        changedFiles.set(path, { path, status: 'added', ranges: [] });
        warnings.push({ code: 'revision_failed', path });
      }
    }
    return {
      revisionStatus: warnings.length > 0 ? 'partial' : 'available',
      changedFiles,
      ...(warnings.length > 0 ? { warnings } : {}),
    };
  } catch {
    return {
      revisionStatus: 'unavailable',
      warnings: [{ code: 'git_state_failed' }],
    };
  }
}

export function parseChangedLineRanges(diff: string): ReviewChangedRange[] {
  const ranges: ReviewChangedRange[] = [];
  const hunk = /^@@\s+-(\d+)(?:,(\d+))?\s+\+(\d+)(?:,(\d+))?\s+@@/gmu;
  for (const match of diff.matchAll(hunk)) {
    const oldStart = Number(match[1]);
    const oldCount = match[2] === undefined ? 1 : Number(match[2]);
    const newStart = Number(match[3]);
    const newCount = match[4] === undefined ? 1 : Number(match[4]);
    if (oldCount > 0) {
      ranges.push({
        side: 'old',
        kind: newCount > 0 ? 'modified' : 'deleted',
        startLine: oldStart,
        endLine: oldStart + oldCount - 1,
      });
    }
    if (newCount > 0) {
      ranges.push({
        side: 'new',
        kind: oldCount > 0 ? 'modified' : 'added',
        startLine: newStart,
        endLine: newStart + newCount - 1,
      });
    }
  }
  return ranges;
}

function parseNameStatus(output: string): ReviewChangedFile[] {
  const values = splitNul(output);
  const files: ReviewChangedFile[] = [];
  for (let index = 0; index < values.length; ) {
    const code = values[index++] ?? '';
    const firstPath = values[index++] ?? '';
    if (!code || !firstPath) break;
    if (code.startsWith('R') || code.startsWith('C')) {
      const path = values[index++] ?? '';
      if (!path) break;
      files.push({
        path,
        previousPath: firstPath,
        status: 'renamed',
        ranges: [],
      });
      continue;
    }
    files.push({
      path: firstPath,
      status: code === 'A' ? 'added' : code === 'D' ? 'deleted' : 'modified',
      ranges: [],
    });
  }
  return files;
}

async function execGit(workspace: string, args: string[]): Promise<{ stdout: string }> {
  const result = await execFileAsync('git', args, {
    cwd: workspace,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  return { stdout: result.stdout };
}

function splitNul(value: string): string[] {
  return value.split('\0').filter(Boolean);
}

function countTextLines(value: string): number {
  if (!value) return 0;
  const lines = value.split(/\r\n|\n|\r/u);
  if (lines[lines.length - 1] === '') lines.pop();
  return lines.length;
}

async function loadReviewPrompt(promptDir: string, fileName: string): Promise<string> {
  const filePath = resolve(promptDir, fileName);
  try {
    return await readFile(filePath, 'utf8');
  } catch (cause) {
    throw new Error(`Failed to load built-in code review prompt: ${filePath}`, { cause });
  }
}

function escapeClosingTag(value: string, tag: string): string {
  return value.replace(new RegExp(`</${tag}>`, 'giu'), `&lt;/${tag}&gt;`);
}
