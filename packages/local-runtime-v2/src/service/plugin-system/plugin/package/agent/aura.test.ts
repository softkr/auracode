import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parseCanonicalAgentMarkdown } from '../../../../agent/storage/canonical-agent-config.js';
import { writePluginTree } from '../../../../../../test/helpers/plugin-package.js';
import { canonicalizePluginRoot } from '../filesystem.js';
import { readAuraPluginPackage } from '../aura-reader.js';
import { readAuraPluginAgents } from './aura.js';

const roots: string[] = [];
const pluginRootToken = ['$', '{PLUGIN_ROOT}'].join('');
const REVIEWER = [
  '---',
  'name: reviewer',
  'description: Reviews a change',
  'model: my-provider/my-model',
  'effort: high',
  'tools: [read, grep]',
  'mcpServers: [docs]',
  'skills: [research, standalone-notes]',
  'x-mavis:',
  '  displayName: Code Reviewer',
  '  contextWindow: 64000',
  '---',
  '',
  `Review the diff in ${pluginRootToken}.`,
  '',
].join('\n');

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe('Aura Plugin Agents', () => {
  it('reads a declared Agent with the Custom Agent field contract', async () => {
    const root = await pluginRoot('aura-agent');
    await writePluginTree(
      root,
      auraFiles({ agents: ['agents/reviewer.md'] }, { 'agents/reviewer.md': REVIEWER }),
    );

    const plugin = await readAuraPluginPackage(root);
    const custom = parseCanonicalAgentMarkdown(REVIEWER, 'reviewer');

    expect(plugin.diagnostics).toEqual([]);
    expect(plugin.agents).toEqual([
      {
        name: 'reviewer',
        scopedName: 'demo:reviewer',
        sourceFormat: 'AURA',
        description: custom.description,
        displayName: 'Code Reviewer',
        content: REVIEWER,
        systemPrompt: custom.systemPrompt,
        agentFilePath: join(plugin.rootPath, 'agents', 'reviewer.md'),
        model: custom.model,
        effort: custom.effort,
        tools: custom.tools,
        mcpServers: custom.mcpServers,
        skills: ['demo:research', 'standalone-notes'],
        contextWindow: 64000,
      },
    ]);
    expect(custom.systemPrompt).toBe(`Review the diff in ${pluginRootToken}.\n`);
  });

  it('keeps the file stem as identity and reports Custom Agent field diagnostics', async () => {
    const root = await pluginRoot('aura-agent-diagnostics');
    await writePluginTree(
      root,
      auraFiles(
        { agents: ['agents/reviewer.md'] },
        {
          'agents/reviewer.md': [
            '---',
            'name: Different',
            'description: Reviews',
            'hooks: {}',
            'x-mavis:',
            '  avatar: avatar.png',
            '---',
            'Body',
          ].join('\n'),
        },
      ),
    );

    const plugin = await readAuraPluginPackage(root);

    expect(plugin.agents?.map((agent) => agent.scopedName)).toEqual(['demo:reviewer']);
    expect(plugin.diagnostics).toEqual([
      { code: 'agent_name_mismatch', capability: 'AGENT', name: 'agents/reviewer.md#name' },
      { code: 'unsupported_agent_field', capability: 'AGENT', name: 'agents/reviewer.md#hooks' },
      {
        code: 'AGENT_FIELD_IGNORED',
        capability: 'AGENT',
        name: 'agents/reviewer.md#x-mavis.avatar',
      },
    ]);
  });

  it('accepts a package whose only capability is an Agent', async () => {
    const root = await pluginRoot('aura-agent-only');
    await writePluginTree(
      root,
      auraFiles(
        { mcpServers: [], skills: [], agents: ['agents/reviewer.md'] },
        { 'agents/reviewer.md': REVIEWER },
      ),
    );

    const plugin = await readAuraPluginPackage(root);

    expect(plugin.agents).toHaveLength(1);
    expect(plugin.agents?.[0]).toMatchObject({ skills: ['research', 'standalone-notes'] });
    expect(plugin.agents?.[0]?.extensionSkills).toBeUndefined();
  });

  it('keeps a legacy x-mavis.extensionSkills list as written without selecting Skills', async () => {
    const root = await pluginRoot('aura-agent-extension-skills');
    const legacy = REVIEWER.replace(
      '  contextWindow: 64000\n',
      '  contextWindow: 64000\n  extensionSkills: [other-skill]\n',
    );
    await writePluginTree(
      root,
      auraFiles({ agents: ['agents/reviewer.md'] }, { 'agents/reviewer.md': legacy }),
    );

    const plugin = await readAuraPluginPackage(root);

    expect(plugin.diagnostics).toEqual([]);
    expect(plugin.agents?.[0]).toMatchObject({
      skills: ['demo:research', 'standalone-notes'],
      extensionSkills: ['other-skill'],
    });
  });

  it.each([
    ['inherit model literal', 'description: Reviews\nmodel: inherit'],
    ['comma-separated tools', 'description: Reviews\ntools: read, grep'],
    ['blank description', 'description: " "'],
  ])('rejects the package for an invalid Agent file: %s', async (_label, fields) => {
    const root = await pluginRoot('aura-agent-invalid');
    await writePluginTree(
      root,
      auraFiles(
        { agents: ['agents/reviewer.md'] },
        { 'agents/reviewer.md': `---\nname: reviewer\n${fields}\n---\nBody\n` },
      ),
    );

    await expect(readAuraPluginPackage(root)).rejects.toMatchObject({
      code: 'AGENT_SCHEMA_INVALID',
    });
  });

  it.each(['agents/Reviewer.md', 'agents/review/security.md', '../reviewer.md', 'reviewer.md'])(
    'rejects the manifest path %s',
    async (agentPath) => {
      const root = await pluginRoot('aura-agent-path');
      await writePluginTree(root, auraFiles({ agents: [agentPath] }));

      await expect(readAuraPluginPackage(root)).rejects.toMatchObject({
        code: 'MANIFEST_SCHEMA_INVALID',
      });
    },
  );

  it('rejects a declared Agent file that does not exist', async () => {
    const root = await pluginRoot('aura-agent-missing');
    await writePluginTree(root, auraFiles({ agents: ['agents/reviewer.md'] }));

    await expect(readAuraPluginPackage(root)).rejects.toBeInstanceOf(
      Error,
    );
  });

  it('skips Agents of a Plugin named agent and keeps its other capabilities', async () => {
    const root = await pluginRoot('aura-agent-namespace');
    await writePluginTree(
      root,
      auraFiles(
        { name: 'agent', agents: ['agents/reviewer.md'] },
        { 'agents/reviewer.md': REVIEWER },
      ),
    );

    const plugin = await readAuraPluginPackage(root);

    expect(plugin.agents).toBeUndefined();
    expect(plugin.skills).toHaveLength(1);
    expect(plugin.diagnostics).toEqual([
      { code: 'AGENT_NAMESPACE_RESERVED', capability: 'AGENT', name: 'agent' },
    ]);
  });

  it('skips an Agent whose scoped name exceeds 64 characters', async () => {
    const root = await pluginRoot('aura-agent-long');
    const name = `a${'b'.repeat(60)}`;
    await writePluginTree(
      root,
      auraFiles(
        { agents: [`agents/${name}.md`] },
        { [`agents/${name}.md`]: `---\nname: ${name}\ndescription: Long\n---\nBody\n` },
      ),
    );
    const canonical = await canonicalizePluginRoot(root);

    const result = await readAuraPluginAgents(canonical, {
      pluginName: 'demo-plugin',
      declared: [`agents/${name}.md`],
      skills: [],
    });

    expect(result.agents).toEqual([]);
    expect(result.diagnostics).toEqual([
      {
        code: 'AGENT_SCOPED_NAME_TOO_LONG',
        capability: 'AGENT',
        name: `agents/${name}.md`,
      },
    ]);
  });
});

async function pluginRoot(label: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), `${label}-`));
  roots.push(root);
  return root;
}

function auraFiles(
  overrides: Record<string, unknown> = {},
  extraFiles: Record<string, string> = {},
): Record<string, string | Buffer> {
  return {
    '.aura-plugin/plugin.json': JSON.stringify({
      schemaVersion: 1,
      name: 'demo',
      version: '1.0.0',
      description: 'Demo',
      author: 'Aura Code',
      icon: 'icon.png',
      category: 'Other',
      exampleQueries: [],
      mcpServers: [],
      skills: ['skills/research/SKILL.md'],
      ...overrides,
    }),
    'icon.png': Buffer.from([0]),
    'skills/research/SKILL.md': '---\nname: research\ndescription: Research a topic\n---\nGo.\n',
    ...extraFiles,
  };
}
