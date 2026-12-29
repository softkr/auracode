/**
 * LocalGlobTool —— `glob` 도구의 desktop 구현(cloud/cloud-glob.ts에 대응):
 * host 중립 CoreGlobTool(`../core-tools/glob-tool.ts`)에 물리 fs와 내장
 * ripgrep을 바인딩한 얇은 래퍼. argv 조립 등 순수 함수는 원래 경로에서 계속 내보낸다.
 */

import { bindTool } from '@mavis/agent-core/tools';

import { CoreGlobTool } from '../core-tools/glob-tool.js';
import { LocalGlobToolDef } from './builtin-defs.js';
import { localCoreToolHost } from './local-core-tool-host.js';
import type { RunRgOptions } from './local-rg-runner.js';
import type { LocalRuntimeToolContext } from './types.js';

export { buildGlobArgs, type GlobArgsInput, splitAbsoluteGlob } from '../core-tools/glob-tool.js';

@bindTool(LocalGlobToolDef)
export class LocalGlobTool extends CoreGlobTool<LocalRuntimeToolContext> {
  constructor(
    workspaceRoot: string,
    /** Runner overrides (byte cap / timeouts) — used by tests; production uses defaults. */
    rgOptions: Pick<RunRgOptions, 'maxStdoutBytes' | 'timeoutMs' | 'killGraceMs'> = {},
  ) {
    super(workspaceRoot, localCoreToolHost, { rgOptions });
  }
}
