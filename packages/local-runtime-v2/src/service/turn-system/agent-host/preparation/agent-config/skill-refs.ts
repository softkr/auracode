import type { AgentHostTurnCapabilityView, LocalPromptSkill } from '@mavis/harness';
import type { ISkillRef } from '@mavis/protocol';
import { SkillSourceType } from '@mavis/protocol/local';

export function toSkillRefs(skills: readonly LocalPromptSkill[]): ISkillRef[] {
  return skills.map((skill) => ({
    name: skill.name,
    ...(skill.description ? { description: skill.description } : {}),
    global: skill.sourceType === SkillSourceType.BUILTIN,
    mutable: skill.sourceType !== SkillSourceType.BUILTIN,
  }));
}

export function toPluginSkillRefs(
  skills: AgentHostTurnCapabilityView['skills'],
  effective: readonly { readonly pluginName: string; readonly name: string }[],
): ISkillRef[] {
  const included = new Set(
    effective.map(
      (skill) => `${normalizedSkillName(skill.pluginName)}\0${normalizedSkillName(skill.name)}`,
    ),
  );
  return skills.flatMap((skill) =>
    included.has(`${normalizedSkillName(skill.pluginName)}\0${normalizedSkillName(skill.name)}`)
      ? [
          {
            name: skill.name,
            ...(skill.description ? { description: skill.description } : {}),
            global: false,
            mutable: false,
          },
        ]
      : [],
  );
}

export function normalizedSkillName(name: string): string {
  return name.trim().normalize('NFKC').toLocaleLowerCase('en-US');
}
