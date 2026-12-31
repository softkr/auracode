import { stripVTControlCharacters } from 'node:util';
import { describe, expect, it, vi } from 'vitest';
import { TuiPermissionPicker } from '../../../../../src/tui/features/interaction/permission-picker.js';
import {
  describePermissionReason,
  formatPermissionRule,
} from '../../../../../src/tui/features/interaction/permission-text.js';

const COMMAND = 'curl -s -X POST https://example.test/deploy';
const REASON = `Needs confirmation: bash subcommand decision for "${COMMAND}". Needs confirmation: No matching permission rule for command: ${COMMAND}`;
const RULE = JSON.stringify(COMMAND.split(' '));

function openPicker(overrides: { reason?: string; ruleContents?: string[] } = {}) {
  const onSelect = vi.fn();
  const picker = new TuiPermissionPicker(
    {
      requestId: 'request-1',
      sessionId: 'session-1',
      agentName: 'aura',
      toolName: 'bash',
      toolInput: COMMAND,
      reason: REASON,
      ruleContents: [RULE],
      allowAlwaysSupported: true,
      ...overrides,
    },
    onSelect,
    vi.fn(),
  );
  const text = (width = 100, height = 30) =>
    picker.renderViewport(width, height).map(stripVTControlCharacters).join('\n');
  return { picker, onSelect, text };
}

describe('approval panel', () => {
  it('gives the reason in one sentence and keeps the full one behind Ctrl+E', () => {
    const { picker, text } = openPicker();

    expect(text()).toContain('No permission rule covers this command yet.');
    expect(text()).not.toContain('subcommand decision');
    expect(text()).toContain('Ctrl+E details');

    picker.handleInput('\x05');
    expect(text()).toContain('subcommand decision');
  });

  it('names the rule beside its decision, and saves it without a second step', () => {
    const { picker, onSelect, text } = openPicker();

    expect(text(120)).toContain(`Stop asking for ${COMMAND} *`);
    expect(text(120)).not.toContain('["curl"');
    picker.handleInput('2');
    expect(onSelect).toHaveBeenCalledWith('allowAlways');
  });

  it('shows the command before the rule when there is no room for both', () => {
    const { picker, onSelect, text } = openPicker();

    for (const height of [8, 9, 10, 11]) expect(text(80, height)).toContain(`$ ${COMMAND}`);
    expect(text(80, 9)).toContain('Review the saved scope next');
    picker.handleInput('2');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it.each([
    [60, 30],
    [120, 6],
  ])('never saves a rule that %i columns and %i rows did not show whole', (width, height) => {
    const rule = JSON.stringify(['curl', `https://example.test/${'path/'.repeat(30)}end`]);
    const { picker, onSelect, text } = openPicker({ ruleContents: [rule] });

    expect(text(width, height)).not.toContain('Stop asking for curl');
    picker.handleInput('2');
    expect(onSelect).not.toHaveBeenCalled();
    expect(text(width, 40)).toContain('Always allow matching actions?');
  });
});

describe('permission wording', () => {
  it.each([
    [
      'Needs confirmation: filesystem path is outside the workspace or configured allow paths. Path: /srv/a.txt',
      'Outside this workspace: /srv/a.txt',
    ],
    [
      '확인 필요: bash 하위 명령 "make x"의 판정입니다. 확인 필요: No matching permission rule for command: make x',
      'No permission rule covers this command yet.',
    ],
    [
      'Needs confirmation: matched global ask permission rule for Bash(rm:*).',
      'Your global rule for Bash(rm:*) asks every time.',
    ],
    [
      'Needs confirmation: credential or private-key access requires LLM review and explicit approval if the LLM cannot allow it. Path: /home/me/.ssh/id. Reason: SSH private key.',
      'This may reach passwords or keys in /home/me/.ssh/id: SSH private key.',
    ],
    ['An unfamiliar warning: read it.', 'An unfamiliar warning: read it.'],
  ])('%s', (reason, expected) => {
    expect(describePermissionReason(reason)).toBe(expected);
  });

  it('writes a rule the way it is typed and quotes what would read differently', () => {
    expect(formatPermissionRule('["git","push"]')).toBe('git push *');
    expect(formatPermissionRule('["echo","a b","*",""]')).toBe('echo "a b" "*" "" *');
    expect(formatPermissionRule('/srv/data/**')).toBe('/srv/data/**');
  });
});
