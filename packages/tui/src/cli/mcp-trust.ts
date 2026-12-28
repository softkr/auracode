import { reviewProjectMcp, trustProjectMcp } from '@mavis/local-runtime-v2/cli-service';

import { sanitizeTerminalText } from '../terminal-text.js';
import type { AuraMcpCommandIo } from './mcp-command.js';

/** Shows what the project's `.mcp.json` runs and contacts, then records the user's approval. */
export async function trustProjectMcpServers(input: {
  readonly dataDir: string;
  readonly projectDir: string;
  readonly io: Pick<AuraMcpCommandIo, 'write' | 'confirm'>;
}): Promise<string> {
  const review = await reviewProjectMcp(input.dataDir, input.projectDir);
  const path = sanitizeTerminalText(review.path);
  if (review.error) throw new Error(`${review.error} (${path})`);
  if (!review.request) return `No MCP servers are configured in ${path}.`;
  if (review.trusted) return `${path} is already approved.`;
  input.io.write(
    `${path} declares these MCP servers:\n\n${visibleJson(review.request.servers)}\n\n` +
      'Aura Code runs each "command" on this computer and connects to each "url". ' +
      `\${NAME} is replaced with that variable from your environment.\n`,
  );
  if (!(await input.io.confirm('Approve these servers for this folder? [y/N] '))) {
    return 'Not approved. The servers stay off.';
  }
  await trustProjectMcp(input.dataDir, review.request);
  return `Approved ${path}. Changing the file requires a new approval.`;
}

/** Startup hint for the TUI and `aura exec`; undefined when nothing waits for approval. */
export async function readProjectMcpNotice(
  dataDir: string,
  workspaceDir: string,
): Promise<string | undefined> {
  const { path, trusted, request } = await reviewProjectMcp(dataDir, workspaceDir);
  if (trusted || !request) return undefined;
  return `MCP servers in ${sanitizeTerminalText(path)} are off until you approve them. Run "aura mcp trust" in that folder to review them.`;
}

/** Escapes characters that a terminal hides or reorders, so the review shows the real command. */
function visibleJson(value: unknown): string {
  return JSON.stringify(value, null, 2).replace(
    /[^\P{C}\n]/gu,
    (character) => `\\u{${character.codePointAt(0)?.toString(16)}}`,
  );
}
