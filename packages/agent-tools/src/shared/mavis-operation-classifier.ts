/**
 * desktop / cloud mavis가 공유하는 operation 분류기.
 *
 * 양쪽 dispatcher의 명령 정규화는 observability의 operation label과 완전히
 * 일치해야 한다. 그러지 않으면 Grafana에서 「명령은 실행되지만 unknown 버킷에만 잡히는」 편차가 생기므로
 * `normalizeMavisCommand`를 양쪽 dispatcher와 분류기가 함께 재사용한다.
 */

import type { ToolOperationClassifier } from '@mavis/agent-core/tools';

export function normalizeMavisCommand(rawCommand: string): string {
  const tokens = rawCommand.trim().split(/\s+/).filter(Boolean);
  const aliased = tokens.map((token) => (token === '-h' || token === '--help' ? 'help' : token));
  return aliased.join(' ');
}

export function createMavisOperationClassifier(
  allowedValues: readonly string[],
): ToolOperationClassifier {
  const allowed = new Set(allowedValues);
  return {
    allowedValues,
    classify(args) {
      if (!args || typeof args !== 'object' || Array.isArray(args)) return undefined;
      const rawCommand = (args as { command?: unknown }).command;
      if (typeof rawCommand !== 'string') return undefined;
      const command = normalizeMavisCommand(rawCommand);
      return allowed.has(command) ? command : undefined;
    },
  };
}

/**
 * A tool split out of the composite mavis runs exactly one command, so its
 * operation label is that command whatever arguments the call carries. The
 * label vocabulary stays the mavis command set, so a dashboard reading
 * `session list` keeps reading it after the command became its own tool.
 */
export function fixedOperationClassifier(operation: string): ToolOperationClassifier {
  return {
    allowedValues: [operation],
    classify: () => operation,
  };
}
