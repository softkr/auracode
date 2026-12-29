/**
 * `skillsExtension` —— `SkillRegistry`를 `@mavis/agent-runtime`의
 * extension SPI에 장착한다(설계 문서 §4.3 → `pi.registerTool + pi.registerReminderProvider`).
 *
 * §4.3 표와의 차이: 설계 문서 표에서 skills가 쓰는 `registerTool`은 host 측의
 * `skill` 파일 읽기 도구(SKILL.md 읽기)를 가리킨다. catalog 렌더링은 adapter 계층이 추가한
 * `contributeSystemPrompt` 기여로, §4.3 표에 원래 적힌 표면에는 없다 —— host의
 * `<available_skills>` 단락은 조립 시 이미 host가 system prompt에 직접 이어 붙이고 있었고, 이 extension은
 * 그중 declarative 부분만 SPI로 옮긴 것이기 때문이다. `skill` IO 도구 자체는
 * 파일 읽기가 필요해 host에 두며 pure declarative에 속하지 않는다. 나중에 완전히 이전할 때 `pi.registerTool`로 보충한다.
 *
 * adapter 역할은 최소화한다:
 *   1. turn마다 `SkillRegistry.getSnapshot()`을 가져와 `renderAvailableSkillsCatalog`로
 *      catalog 텍스트를 렌더링하고, `pi.contributeSystemPrompt`로 system prompt에 주입한다.
 *      host의 현재 catalog 이어 붙이기(`<available_skills>` 단락)와 동작이 같다 —— 기본 wrapper는
 *      `packages/agent-modules/context-manager/src/skill-catalog.ts`의 출력 형식과 바이트 단위로 일치한다.
 *   2. 선택적 `registerReminderProvider`: host가 `matcher(userInput, snapshot)
 *      => Reminder | null`을 전달하면 per-turn으로 skill-match reminder 발동 여부를 계산한다(기존
 *      host 측 `skillMatchReminderProvider`와 동등한 연결).
 *
 * `skill`의 파일 읽기는 host가 맡는다(`packages/local-runtime-v2/src/service/skill/runtime/native-reader.ts`).
 * IO(파일 시스템의 SKILL.md 읽기)가 필요하기 때문이다. 이 extension은 tool을 등록하지 않고 catalog +
 * reminder의 declarative 부분만 담당한다. 나중에 host가 SPI로 이전하면 skill tool을
 * `pi.registerTool`로 붙인다(설계 문서 §4.3 표에서 skills가 `registerTool`을 쓰는
 * 의미와도 맞는다).
 *
 * Host가 직접 `SkillRegistry`를 구성해 전달한다. registry lifecycle은 여전히 host가 관리한다
 *(`refresh()` 스케줄링, watcher 종료 등). 각 extension 인스턴스는 `TurnAssemblyCtx`
 * identity 기준으로 처음 읽은 snapshot만 약하게 캐시한다: 같은 ctx는 같은 assembly / turn을 뜻하며 catalog
 * contributor와 reminder matcher는 반드시 같은 버전을 봐야 한다. 서로 다른 ctx는 캐시를 공유하지 않으며, ctx가 회수되면
 * snapshot도 함께 회수될 수 있다.
 */

import type {
  AgentExtension,
  ExtensionAPI,
  ModelContextAssemblyCtx,
  Reminder,
  TurnAssemblyCtx,
} from '@mavis/agent-runtime';
import {
  renderAvailableSkillsCatalog,
  type SkillRegistry,
  type SkillRenderOptions,
  type SkillSnapshot,
} from '@mavis/skills';

export type SkillMatcher = (
  ctx: TurnAssemblyCtx,
  snapshot: SkillSnapshot | undefined,
) => Reminder | null | undefined | Promise<Reminder | null | undefined>;

export interface SkillsExtensionOptions {
  readonly registry: SkillRegistry;
  /** Extension id override; default `'skills'` per design doc §4.3. */
  readonly id?: string;
  readonly description?: string;
  /**
   * `renderAvailableSkillsCatalog` options (budgetChars / externalDescriptionChars).
   * Static per-runtime; per-profile budget differences go through overlays.
   */
  readonly renderOptions?: SkillRenderOptions;
  /**
   * When the rendered catalog is embedded into the system prompt, wrap it in
   * this header. Contract:
   *   - default (undefined) → wraps in `<available_skills>\n...\n</available_skills>`
   *     (matches `packages/agent-modules/context-manager/src/skill-catalog.ts` legacy shape).
   *   - `null` → no wrapper; raw catalog text.
   *   - string → **must be `<tagName>` form**. The close tag is derived by
   *     stripping the angle brackets; passing an open tag with attributes
   *     (`<available_skills version="1">`) will drop the attributes from the
   *     close tag, and passing a bare `foo` yields the asymmetric
   *     `foo\n...\n</foo>` — validated by the caller.
   */
  readonly header?: string | null;
  /**
   * Optional per-turn skill-match reminder. Host implements the actual match
   * logic against `ctx.userInput.text` / `snapshot.entries`.
   */
  readonly matcher?: SkillMatcher;
  /** Reminder provider name override; default `'skills-match'`. */
  readonly matchProviderName?: string;
}

const DEFAULT_HEADER = '<available_skills>';
const DEFAULT_HEADER_CLOSE = '</available_skills>';

function wrapCatalog(catalog: string, header: string | null | undefined): string {
  if (catalog.length === 0) return '';
  if (header === null) return catalog;
  if (header === undefined) return `${DEFAULT_HEADER}\n${catalog}\n${DEFAULT_HEADER_CLOSE}`;
  const tagName = header.replace(/^<|>$/g, '').replace(/\s.*$/, '');
  return `${header}\n${catalog}\n</${tagName}>`;
}

export function skillsExtension(options: SkillsExtensionOptions): AgentExtension {
  const { registry, renderOptions, header, matcher } = options;
  const id = options.id ?? 'skills';
  const description =
    options.description ??
    'Render the available-skills catalog into system prompt and optionally emit a skill-match reminder per turn.';
  const providerName = options.matchProviderName ?? 'skills-match';
  const snapshotsByAssemblyCtx = new WeakMap<ModelContextAssemblyCtx, SkillSnapshot | undefined>();
  const snapshotFor = (ctx: ModelContextAssemblyCtx): SkillSnapshot | undefined => {
    if (snapshotsByAssemblyCtx.has(ctx)) return snapshotsByAssemblyCtx.get(ctx);
    const snapshot = registry.getSnapshot();
    snapshotsByAssemblyCtx.set(ctx, snapshot);
    return snapshot;
  };

  return {
    id,
    description,
    init(pi: ExtensionAPI): void {
      pi.contributeSystemPrompt((ctx) => {
        const snapshot = snapshotFor(ctx);
        if (!snapshot || snapshot.winners.length === 0) return null;
        const rendered = renderAvailableSkillsCatalog(snapshot, renderOptions ?? {});
        return wrapCatalog(rendered.catalog, header);
      });

      if (matcher) {
        pi.registerReminderProvider({
          name: providerName,
          async compute(ctx) {
            const snapshot = snapshotFor(ctx);
            const result = await matcher(ctx, snapshot);
            return result ?? null;
          },
        });
      }
    },
  };
}
