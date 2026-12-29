/**
 * LocalGrepTool —— `grep` 도구의 desktop 구현(cloud/cloud-grep.ts에 대응):
 * host 중립 CoreGrepTool(`../core-tools/grep-tool.ts`)에 물리 fs와 내장
 * ripgrep을 바인딩한 얇은 래퍼. argv 조립 등 순수 함수는 원래 경로에서 계속 내보낸다.
 */

import { bindTool } from '@mavis/agent-core/tools';

import { CoreGrepTool } from '../core-tools/grep-tool.js';
import { LocalGrepToolDef } from './builtin-defs.js';
import { localCoreToolHost } from './local-core-tool-host.js';
import type { RunRgOptions } from './local-rg-runner.js';
import type { LocalRuntimeToolContext } from './types.js';

export {
  buildGrepArgs,
  type GrepArgsInput,
  MAX_FILESIZE_FLAG,
  sortFilesByMtime,
} from '../core-tools/grep-tool.js';

@bindTool(LocalGrepToolDef)
export class LocalGrepTool extends CoreGrepTool<LocalRuntimeToolContext> {
  constructor(
    workspaceRoot: string,
    /** Runner overrides (byte cap / timeouts) — used by tests; production uses defaults. */
    rgOptions: Pick<RunRgOptions, 'maxStdoutBytes' | 'timeoutMs' | 'killGraceMs'> = {},
  ) {
    super(workspaceRoot, localCoreToolHost, { rgOptions });
  }
}
