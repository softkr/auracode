/**
 * LocalPermissionFacade — permission orchestration backed by the deterministic
 * checkers.
 *
 * The split:
 *   - Deterministic layer: `PermissionEngine` dispatches
 *     `BashToolPermissionChecker` / `FsToolPermissionChecker`; Permission Core
 *     is the default final reducer. Together they produce all rule contents
 *     (`bash(npm publish:*)`), rewrittenInput (`rm` → `mavis-trash`), and
 *     bypass-immune flags; these define every wire shape (UI, route JSON,
 *     persisted rules).
 *   - Decision layer: the `PermissionMode` (`default` / `auto` /
 *     `bypassPermissions`) is mapped to an `AskForApproval` policy
 *     (`on-request` / `never` / `deny`) for policy clarity, but the
 *     flow is routed through `PermissionEngine.checkPermission(...)` with a
 *     snapshotted `core` (default) or `engine` (rollback) policy owner.
 *   - acceptEdits is normalized to `default` at entry. `auto` asks for
 *     everything the deterministic layer cannot decide.
 *
 * `LocalPermissionApprovalService` owns pending/dedupe/waiter/persistence;
 * routes only adapt the typed `permission.ask` product-event flow. The facade is a pure
 * synchronous-ish decision function from their POV.
 */

import path from 'node:path';
import { homedir } from 'node:os';
import { statSync } from 'node:fs';
import {
  PermissionEngine,
  registerDefaultCheckers,
  modeToAskPolicy,
  formatDecisionReason,
  createToolPermissionContext,
  createPermissionExecutionPlan,
  detectMessagesLocale,
  type UserLocaleHint,
  type PermissionDecision,
  type PermissionMode,
  type PermissionRule,
  type ShellFamily,
  type LocalPluginHookEffectivePermissions,
  type LocalPluginHookPermissionMutationInput,
  type LocalPluginHookPermissionCapability,
} from '@mavis/permission';
import type {
  LocalPermissionCheckParams,
  LocalPermissionCheckResult,
  LocalPermissionService,
} from '../contracts.js';
import {
  LocalPermissionStoreUnhealthyError,
  type LocalPermissionRuleStore,
} from '../rules/rules.js';
import type { LocalRuntimeConfig } from '../../../infra/config/types.js';
import type { LocalSessionRecord } from '../../../infra/conversation/session-record.js';
import type { MetricsClient } from '../../../infra/logging/metrics.js';
import { logger } from '../../../infra/logging/logger.js';
import { readLocalPermissionMode } from '../request-contracts.js';
import { applyAskGate } from './ask-gate.js';
import { evaluateLocalPermissionCheck } from './checkers.js';
import { expandMavisWholeToolRules } from './mavis-rule-expansion.js';
import { registerMavisSplitToolCheckers } from './mavis-split-tool-checker.js';
import {
  decisionSourceOf,
  emitDecisionMetrics,
  engineDecisionSource,
  fastAllowKind,
  permissionReasonLogFields,
  tagDecision,
} from './decision-attribution.js';
import {
  evaluateNativeDeleteSafety,
  evaluatePosixTrashSafety,
  evaluateWindowsHardSafety,
  needsDeleteRewrite,
  runtimeCheckerShell,
  type RuntimeSafetyDeps,
  type RuntimeSafetyRequest,
  type WindowsHardSafetyResult,
} from './runtime-safety.js';
import {
  classifyDenySource,
  isOrdinaryFallbackAsk,
  resolveBoundaryDenial,
  resolveLocalPolicyAsk,
} from './verdict-mapping.js';

export type { LocalPermissionCheckParams, LocalPermissionCheckResult } from '../contracts.js';

function readPermissionPolicyOwner(value: unknown): 'engine' | 'core' {
  if (value === undefined || value === 'core') return 'core';
  return 'engine';
}

/** A Hook recheck keeps its validated plan's setting; otherwise read the current opt-in. */
function readNativeDelete(params: LocalPermissionCheckParams, config: LocalRuntimeConfig): boolean {
  return params.nativeDeleteSnapshot ?? config.permission?.nativeDelete === true;
}

function readCommand(input: Record<string, unknown>): string | undefined {
  if (typeof input.command === 'string') return input.command;
  return typeof input.cmd === 'string' ? input.cmd : undefined;
}

function bashCommandLogFields(
  toolName: string,
  command: string | undefined,
): Record<string, string> {
  return toolName === 'bash' && command ? { command } : {};
}

function normalizeEngineMode(mode: PermissionMode): PermissionMode {
  if (mode === 'acceptEdits') return 'default';
  return mode === 'off' ? 'bypassPermissions' : mode;
}

interface PermissionPolicySnapshot {
  rawMode: PermissionMode;
  policyOwner: 'core' | 'engine';
  platform: NodeJS.Platform;
  pluginContext: LocalPluginHookEffectivePermissions;
  /** Permission.nativeDelete for this call; read once before the first await. */
  nativeDelete: boolean;
}

export interface LocalPermissionFacadeDeps {
  /** TUI host's explicit startup opt-out; false unless the user enabled it. */
  skipWindowsHardSafetyChecks?: boolean;
  ruleStore: LocalPermissionRuleStore;
  pluginHookPermissionStore?: LocalPluginHookPermissionCapability;
  configGetter: () => LocalRuntimeConfig;
  getSessionById: (sessionId: string) => Promise<LocalSessionRecord | undefined>;
  getLocalAgent: (agentName: string) => Promise<{ defaultWorkspaceDir?: string } | undefined>;
  /**
   * Optional metrics sink (bare metric names; the server-side pipeline owns
   * the `local_runtime_` prefix). Absent = noop, zero behavior change.
   */
  metricsClient?: MetricsClient;
  /** Test/runtime override; production uses the actual host platform. */
  platform?: NodeJS.Platform;
  /** Actual shell family used by the host executor; unknown keeps native delete fail-closed. */
  shellFamily?: ShellFamily;
  /** Test-only trash health probe override; production invokes this runtime's CMD launcher. */
  trashRuntimeProbe?: (scriptPath: string, launcherPath: string) => boolean;
}

export class LocalPermissionFacade implements LocalPermissionService {
  private shellResolver?: (sessionId: string) => Promise<'posix' | 'powershell' | undefined>;
  private readonly deps: LocalPermissionFacadeDeps;
  private readonly engine: PermissionEngine;
  /** Last `permission.context` written per Session: the local day plus the settings. */
  private readonly loggedPermissionContexts = new Map<string, string>();

  constructor(deps: LocalPermissionFacadeDeps) {
    this.deps = deps;
    this.engine = new PermissionEngine();
    registerDefaultCheckers(this.engine);
    registerMavisSplitToolCheckers(this.engine);
  }

  /** Host-owned Session shell binding; never derived from tool or HTTP input. */
  bindShellResolver(resolve: NonNullable<LocalPermissionFacade['shellResolver']>): void {
    this.shellResolver = resolve;
  }

  private async withShell(params: LocalPermissionCheckParams): Promise<LocalPermissionCheckParams> {
    if (!this.shellResolver || !params.sessionId) return params;
    // Non-Bash tools never wait for a session shell binding: read, edit, write, etc.
    // do not need an executor shell, and forcing a probe here would unnecessarily
    // block the deterministic permission path. Only Bash carries an executor
    // shell, so only Bash resolves the binding.
    if (params.toolName !== 'bash') return params;
    return { ...params, trustedShellFamily: await this.shellResolver(params.sessionId) };
  }

  /**
   * Decision entrypoint. Consumed by routes and the pi-turn-runner
   * beforeToolCall hook.
   *
   * This is a thin wrapper. The actual decision pipeline lives in
   * {@link checkPermissionRaw}; this wrapper exists solely to feed
   * the raw verdict through {@link applyAskGate} so the
   * `bypassPermissions` ("항상 허용") invariant — _no card ever
   * surfaces in this mode_ — is enforced in one place rather than
   * scattered across every site that can produce `behavior: 'ask'`.
   *
   * The mode is snapshotted ONCE at this entrypoint and threaded into
   * the raw pipeline and the gate. `configGetter()` is a live view of
   * daemon config, and `PUT /config { permissionMode: ... }` can flip
   * it mid-call between two `await` boundaries; reading it twice would
   * let the raw pipeline and the gate disagree about which mode is
   * active. In the worst case (user tightens `bypassPermissions` →
   * `default` mid-call), a stale `'bypassPermissions'` snapshot in the
   * gate would downgrade a freshly-asked credential read to ALLOW.
   *
   * If you need to read the unmodified verdict (tests, telemetry,
   * future debug surfaces), call {@link checkPermissionRaw} directly.
   */
  async checkPermission(
    unresolvedParams: LocalPermissionCheckParams,
  ): Promise<LocalPermissionCheckResult> {
    const config = this.deps.configGetter();
    const nativeDelete = readNativeDelete(unresolvedParams, config);
    const configuredMode = readLocalPermissionMode(config.permissionMode);
    const policyOwner = readPermissionPolicyOwner(config.permission?.policyOwner);
    const params = await this.withShell(unresolvedParams);
    const pluginContext = await this.resolvePluginHookPermissionContext(params);
    const rawMode = pluginContext.mode ?? params.permissionModeOverride ?? configuredMode;

    // The raw pipeline and the execution plan share this one nativeDelete snapshot.
    const verdict = await this.checkPermissionRaw(
      { ...params, nativeDeleteSnapshot: nativeDelete },
      rawMode,
      policyOwner,
      pluginContext,
    );
    // acceptEdits is normalized to default inside the raw pipeline, but
    // the gate cares only about bypassPermissions; passing the raw mode
    // through unchanged is correct.
    const gatedVerdict = applyAskGate(verdict, rawMode);
    const finalVerdict = await this.addExecutionPlan(params, gatedVerdict, rawMode, nativeDelete);
    logger.info(
      {
        ...(params.sessionId ? { session_id: params.sessionId } : {}),
        tool_name: params.toolName,
        permission_mode: rawMode,
        policy_owner: policyOwner,
        raw_behavior: verdict.behavior,
        final_behavior: finalVerdict.behavior,
        ask_gate_applied: verdict.behavior !== finalVerdict.behavior,
        rewrite_applied: Boolean(finalVerdict.rewrittenInput),
        execution_plan_present: Boolean(finalVerdict.executionPlan),
        transform_count: finalVerdict.executionPlan?.transforms.length ?? 0,
        raw_rule_count: verdict.ruleContents?.length ?? 0,
        ...(finalVerdict.denySource ? { deny_source: finalVerdict.denySource } : {}),
      },
      'permission.decision',
    );
    emitDecisionMetrics(this.deps.metricsClient, {
      toolName: params.toolName,
      mode: rawMode,
      rawVerdict: verdict,
      finalVerdict,
      platform: this.deps.platform,
    });
    // The card metrics label mode and source with this same decision.
    return finalVerdict.behavior === 'ask'
      ? { ...finalVerdict, permissionMode: rawMode, askSource: decisionSourceOf(verdict) }
      : finalVerdict;
  }

  /** Bash always carries a plan so execution keeps the shell this decision authorized. */
  private async addExecutionPlan(
    params: LocalPermissionCheckParams,
    verdict: LocalPermissionCheckResult,
    mode: PermissionMode,
    nativeDelete: boolean,
  ): Promise<LocalPermissionCheckResult> {
    const skipsPlan =
      params.toolName !== 'bash' && mode === 'off' && verdict.rewrittenInput === undefined;
    if (verdict.behavior === 'deny' || skipsPlan) return verdict;
    return {
      ...verdict,
      executionPlan: createPermissionExecutionPlan({
        toolName: params.toolName,
        input: params.input,
        ...(verdict.rewrittenInput ? { rewrittenInput: verdict.rewrittenInput } : {}),
        shell: params.trustedShellFamily ?? this.deps.shellFamily ?? 'unknown',
        context: {
          workingDirectory: await this.resolveWorkingDirectory(params.sessionId, params.agentName),
          homeDir: homedir(),
          platform: this.deps.platform ?? process.platform,
        },
        nativeDelete,
      }),
    };
  }

  /**
   * The unmodified decision pipeline. Returns whatever the chain
   * (runtime safety boundary → off short-circuit → engine)
   * decides, including `ask` verdicts that would otherwise be downgraded under bypassPermissions.
   *
   * `effectiveMode` is the mode snapshot the caller wants this call to
   * use. {@link checkPermission} threads in a single snapshot so the
   * raw pipeline and the ask-gate cannot disagree across an `await`
   * boundary when the user flips `PUT /config { permissionMode }`
   * mid-decision. External callers (tests, telemetry) can omit it; the
   * pipeline then falls back to a fresh `configGetter()` read — fine
   * for non-prod, but never re-used across the gate.
   *
   * Only {@link checkPermission} and tests should call this directly.
   */
  async checkPermissionRaw(
    unresolvedParams: LocalPermissionCheckParams,
    effectiveMode?: PermissionMode,
    effectivePolicyOwner?: 'engine' | 'core',
    resolvedPluginContext?: LocalPluginHookEffectivePermissions,
  ): Promise<LocalPermissionCheckResult> {
    // The public entrypoint already resolved this invocation, including an absent binding.
    // Re-resolving here could authorize with a different family than the execution plan.
    const params =
      resolvedPluginContext || unresolvedParams.trustedShellFamily
        ? unresolvedParams
        : await this.withShell(unresolvedParams);
    const config = this.deps.configGetter();
    const pluginContext =
      resolvedPluginContext ?? (await this.resolvePluginHookPermissionContext(params));
    const rawMode =
      pluginContext.mode ??
      effectiveMode ??
      params.permissionModeOverride ??
      readLocalPermissionMode(config.permissionMode);
    const policyOwner =
      effectivePolicyOwner ?? readPermissionPolicyOwner(config.permission?.policyOwner);
    const platform = this.deps.platform ?? process.platform;
    const unboundShell = this.denyUnboundShell(params, platform);
    if (unboundShell) return unboundShell;
    const nativeDelete = readNativeDelete(params, config);
    return this.checkRuntimeSafety(params, {
      rawMode,
      policyOwner,
      platform,
      pluginContext,
      nativeDelete,
    });
  }

  /**
   * A bound Windows Session runs Bash only through its resolved shell. Never
   * fall back to a guessed shell while that binding is absent.
   */
  private denyUnboundShell(
    params: LocalPermissionCheckParams,
    platform: NodeJS.Platform,
  ): LocalPermissionCheckResult | undefined {
    if (
      platform !== 'win32' ||
      !this.shellResolver ||
      !params.sessionId ||
      params.toolName !== 'bash' ||
      params.trustedShellFamily
    ) {
      return undefined;
    }
    return tagDecision(
      {
        behavior: 'deny',
        denySource: 'safety-immune',
        reason:
          'AGENT_SHELL_UNAVAILABLE: no session Shell is bound. Continue with non-shell tools and retry after Shell availability is restored.',
      },
      'boundary_deny',
    );
  }

  private runtimeSafetyDeps(): RuntimeSafetyDeps {
    return {
      configGetter: this.deps.configGetter,
      shellFamily: this.deps.shellFamily,
      trashRuntimeProbe: this.deps.trashRuntimeProbe,
      resolveExplicitWorkspaceDirectory: (sessionId, agentName) =>
        this.resolveExplicitWorkspaceDirectory(sessionId, agentName),
      resolveWorkingDirectory: (sessionId, agentName) =>
        this.resolveWorkingDirectory(sessionId, agentName),
    };
  }

  /** The TUI startup opt-out only ever applies to Windows hosts. */
  private skipsWindowsHardSafety(platform: NodeJS.Platform): boolean {
    return platform === 'win32' && this.deps.skipWindowsHardSafetyChecks === true;
  }

  private async checkRuntimeSafety(
    params: LocalPermissionCheckParams,
    snapshot: PermissionPolicySnapshot,
  ): Promise<LocalPermissionCheckResult> {
    const { rawMode, platform, nativeDelete } = snapshot;
    const request: RuntimeSafetyRequest = {
      params,
      platform,
      command: readCommand(params.input),
      nativeDelete,
      skipWindowsHardSafetyChecks: this.skipsWindowsHardSafety(platform),
    };
    const deps = this.runtimeSafetyDeps();
    let runtimeSafety = await evaluateWindowsHardSafety(deps, request);
    if (runtimeSafety.denial) return tagDecision(runtimeSafety.denial, 'boundary_deny');
    const posixTrashSafety = nativeDelete
      ? undefined
      : evaluatePosixTrashSafety(this.deps.configGetter, platform, request.command);
    if (posixTrashSafety) return tagDecision(posixTrashSafety, 'boundary_deny');
    if (nativeDelete) {
      runtimeSafety = await evaluateNativeDeleteSafety(deps, request, runtimeSafety);
      if (runtimeSafety.denial) return tagDecision(runtimeSafety.denial, 'boundary_deny');
    }

    // Off mode skips permission review, but recoverable deletion still needs the engine rewrite.
    if (rawMode === 'off' && !needsDeleteRewrite(request)) {
      return tagDecision(
        {
          behavior: 'allow',
          reason: 'Allowed: permission mode is off; permission review was skipped.',
        },
        'mode_off',
      );
    }

    return this.checkPolicy(params, snapshot, runtimeSafety);
  }

  private async checkPolicy(
    params: LocalPermissionCheckParams,
    snapshot: PermissionPolicySnapshot,
    windowsHardSafety: WindowsHardSafetyResult,
  ): Promise<LocalPermissionCheckResult> {
    const { rawMode, policyOwner, platform, nativeDelete } = snapshot;
    const command = readCommand(params.input);
    // acceptEdits is an alias for default with seeded allow rules.
    // Never propagate acceptEdits into the engine.
    const mode = normalizeEngineMode(rawMode);
    const askPolicy = modeToAskPolicy(mode);

    // Coarse user-locale hint so the rendered reason matches the user's
    // language, sniffed from the inline messages only.
    const localeHint = this.resolveInlineLocaleHint(params);

    // Snapshot rules + build the ToolPermissionContext.
    const loaded = await this.loadRules(params, snapshot);
    if ('behavior' in loaded) return tagDecision(loaded, 'store_unhealthy');
    const { rules } = loaded;
    const workingDirectory =
      windowsHardSafety.workingDirectory ??
      (await this.resolveWorkingDirectory(params.sessionId, params.agentName));
    const ctx = this.createPolicyContext(params, { mode, snapshot, rules, workingDirectory });
    this.logPermissionContext(params.sessionId, ctx);

    // Local-runtime-only safety net. Splits into two kinds so we don't
    // regress "항상 허용":
    //
    //   - bypass-immune  → UNC/network-share access, recursive deletion of
    //     `/` or `~`. Stays a deny across every askPolicy because no user
    //     toggle should make these reachable.
    //
    //   - policy        → sensitive credential paths (`~/.ssh`, `*.pem`,
    //     …). Under bypassPermissions we skip it entirely so the engine's
    //     fast-allow / rule store can speak; under default/auto we let the
    //     engine run first and demote allow → ask so the user can clear it.
    //
    // The local check never returns an ask; ordinary approval prompts
    // (pipe to shell, substitutions, unbounded scans, …) come from the engine.
    const localHardCheck = evaluateLocalPermissionCheck({
      toolName: params.toolName,
      input: params.input,
      workspaceDir: workingDirectory,
      additionalWorkspaceDirs: params.trustedAdditionalWorkingPaths,
      platform,
      skipWindowsHardSafetyChecks: this.skipsWindowsHardSafety(platform),
      ...runtimeCheckerShell(this.deps.shellFamily, params, nativeDelete),
    });
    const boundaryDenial = resolveBoundaryDenial({
      params,
      localHardCheck,
      recoverableNativeDelete: windowsHardSafety.recoverableNativeDelete,
      rules,
      localeHint,
    });
    if (boundaryDenial) {
      return tagDecision(
        boundaryDenial,
        boundaryDenial.denySource === 'rule' ? 'rule_deny' : 'boundary_deny',
      );
    }

    // Run the deterministic engine. Output carries:
    //   - behavior (allow / ask / deny)
    //   - reason (structured DecisionReason — rendered with reason-format)
    //   - ruleContents (BashChecker/FsChecker normalized — e.g. "npm publish:*")
    //   - rewrittenInput (rm → mavis-trash)
    //   - skipAutoClassifier (final ask, logged for audit)
    const decision = this.engine.checkPermission(params.toolName, params.input, ctx, {
      policyOwner,
      ...(params.trustedMcpRuleSubject ? { mcpRuleSubject: params.trustedMcpRuleSubject } : {}),
      onCheckerDecision: (trace) => {
        logger.info(
          {
            ...(params.sessionId ? { session_id: params.sessionId } : {}),
            tool_name: params.toolName,
            permission_mode: mode,
            policy_owner: policyOwner,
            checker_registered: trace.checkerRegistered,
            checker_behavior: trace.checkerBehavior,
            ...(params.toolName === 'bash' && command ? { command } : {}),
            ...(trace.reasonType ? { reason_type: trace.reasonType } : {}),
            ...(trace.reason
              ? permissionReasonLogFields(trace.reason, params.toolName === 'bash')
              : {}),
            rewrite_applied: trace.rewriteApplied,
            rule_count: trace.ruleCount,
            skip_auto_classifier: trace.skipAutoClassifier,
          },
          'permission.checker.decision',
        );
      },
    });
    logger.info(
      {
        ...(params.sessionId ? { session_id: params.sessionId } : {}),
        tool_name: params.toolName,
        permission_mode: mode,
        policy_owner: policyOwner,
        policy_behavior: decision.behavior,
        ...bashCommandLogFields(params.toolName, command),
        reason_type: decision.reason.type,
        ...permissionReasonLogFields(decision.reason, params.toolName === 'bash'),
        rewrite_applied: Boolean(decision.rewrittenInput),
        rule_count: decision.ruleContents?.length ?? 0,
        skip_auto_classifier: decision.skipAutoClassifier === true,
      },
      `permission.${policyOwner}.decision`,
    );

    if (loaded.unhealthyStoreReason && decision.behavior !== 'deny') {
      return tagDecision(
        {
          behavior: 'ask',
          reason: loaded.unhealthyStoreReason,
          rewrittenInput: decision.rewrittenInput,
        },
        'store_unhealthy',
      );
    }

    return this.resolveEngineDecision({
      params,
      decision,
      localHardCheck,
      rules,
      askPolicy,
      localeHint,
    });
  }

  private async resolveEngineDecision(input: {
    params: LocalPermissionCheckParams;
    decision: PermissionDecision;
    localHardCheck: ReturnType<typeof evaluateLocalPermissionCheck>;
    rules: PermissionRule[];
    askPolicy: ReturnType<typeof modeToAskPolicy>;
    localeHint: UserLocaleHint;
  }): Promise<LocalPermissionCheckResult> {
    const { params, decision, localHardCheck, rules, askPolicy, localeHint } = input;
    // policy deny (sensitive credential path) under default/auto — demote
    // allow → ask so the user can authorize. Under
    // bypassPermissions we skip this branch so the engine's allow stays
    // allow (matches "항상 허용" semantics).
    //
    // Exception: when the user has a persisted allow rule that matches this
    // tool call (either via the engine's rule match or the local rule store's
    // content-specific matching — e.g. web_fetch(*)), the user has explicitly
    // authorized this tool; overriding it back to ask would make the stored
    // rule ineffective and cause repeated permission popups on every call
    // despite the user clicking "Always allow".
    const policyAsk = resolveLocalPolicyAsk({ askPolicy, localHardCheck, decision, rules, params });
    if (policyAsk) return tagDecision(policyAsk, 'local_policy');

    // ALLOW / DENY — return as-is, render reason from structured DecisionReason.
    const source = engineDecisionSource(decision);
    if (decision.behavior === 'allow') {
      return tagDecision(
        {
          behavior: 'allow',
          reason: formatDecisionReason(decision.reason, 'allow', localeHint),
          rewrittenInput: decision.rewrittenInput,
        },
        source,
        fastAllowKind(decision.reason),
      );
    }
    if (decision.behavior === 'deny') {
      return tagDecision(
        {
          behavior: 'deny',
          reason: formatDecisionReason(decision.reason, 'deny', localeHint),
          denySource: classifyDenySource(decision.reason),
        },
        source,
      );
    }

    // ASK — fold with askPolicy.
    const baseAsk: LocalPermissionCheckResult = {
      behavior: 'ask',
      reason: formatDecisionReason(decision.reason, 'ask', localeHint),
      ruleContents: decision.ruleContents,
      ruleMatchers: decision.ruleMatchers,
      rewrittenInput: decision.rewrittenInput,
      ...(isOrdinaryFallbackAsk(decision.reason) ? { hookAutoApprovalEligible: true } : {}),
    };
    tagDecision(baseAsk, source);

    // 'never' (항상 허용 / bypassPermissions): the raw pipeline still
    // returns ASK so the engine's intent is visible to telemetry /
    // tests via `checkPermissionRaw`; the public-entry ask-gate then
    // downgrades it to ALLOW, matching the "항상 허용 = no card ever"
    // invariant. The bypass-immune deny set (UNC, root rm) short-
    // circuited at facade:202 — it never reaches this branch.
    if (askPolicy === 'never') {
      return baseAsk;
    }

    if (askPolicy === 'deny') {
      return tagDecision(
        {
          behavior: 'deny',
          reason: `Denied by dontAsk permission mode: ${baseAsk.reason}`,
          denySource: 'rule',
        },
        'mode_dont_ask',
      );
    }

    // 'on-request' (확인 요청 / default 및 auto): undecided always asks the user.
    return baseAsk;
  }

  private async loadRules(
    params: LocalPermissionCheckParams,
    snapshot: PermissionPolicySnapshot,
  ): Promise<
    { rules: PermissionRule[]; unhealthyStoreReason?: string } | LocalPermissionCheckResult
  > {
    try {
      return {
        // Both sources go through the same widening: a whole-tool `mavis` rule the
        // user saved before the composite tool was split up still decides the
        // tools that command became, and a Plugin Hook rule does too.
        rules: expandMavisWholeToolRules([
          ...(await this.deps.ruleStore.listRules({
            agentName: params.agentName,
            sessionId: params.sessionId,
          })),
          ...snapshot.pluginContext.rules,
        ]),
      };
    } catch (error) {
      if (!(error instanceof LocalPermissionStoreUnhealthyError)) throw error;
      logger.warn(
        {
          ...(params.sessionId ? { session_id: params.sessionId } : {}),
          tool_name: params.toolName,
          source: error.source,
          reason: error.reasonCode,
        },
        'permission.store.unhealthy',
      );
      const reason = `Permission rule store is unhealthy (${error.reasonCode}); approval is required.`;
      if (snapshot.rawMode === 'bypassPermissions') {
        return { behavior: 'deny', reason, denySource: 'safety' };
      }
      const command = readCommand(params.input);
      const { platform, nativeDelete } = snapshot;
      if (!needsDeleteRewrite({ params, platform, command, nativeDelete })) {
        return { behavior: 'ask', reason };
      }
      // Rule-store failure must not skip the recoverable-delete transformation.
      // Run safety/rewrite without granting any rule, then retain the required ask.
      return { rules: [], unhealthyStoreReason: reason };
    }
  }

  private createPolicyContext(
    params: LocalPermissionCheckParams,
    input: {
      mode: PermissionMode;
      snapshot: PermissionPolicySnapshot;
      rules: PermissionRule[];
      workingDirectory: string;
    },
  ): ReturnType<typeof createToolPermissionContext> {
    const { mode, snapshot, rules, workingDirectory } = input;
    return createToolPermissionContext({
      mode,
      nativeDelete: snapshot.nativeDelete,
      rules,
      workingDirectory,
      allowedWorkingPaths: [
        ...snapshot.pluginContext.directories,
        ...(params.trustedAdditionalWorkingPaths ?? []),
      ],
      sandboxAllowPaths: this.resolveSandboxAllowPaths(
        params.toolName,
        workingDirectory,
        params.agentName,
      ),
      trustedExactWritePaths: params.trustedExactWritePaths,
      sessionOwnedReadablePaths: params.sessionOwnedReadablePaths,
      dataDir: this.deps.configGetter().dataDir,
      homeDir: homedir(),
      isFile: (p: string) => {
        try {
          return statSync(p).isFile();
        } catch {
          return false;
        }
      },
      agentName: params.agentName,
      sessionId: params.sessionId,
      platform: snapshot.platform,
      shellFamily: params.trustedShellFamily ?? this.deps.shellFamily ?? 'unknown',
    });
  }

  /**
   * The settings rarely change within a Session, so they are logged once per
   * Session per day and again when they change, not on every check.
   * sandboxAllowPaths is left out: it differs between read-only and other
   * tools and follows from dataDir, agentName and workingDirectory.
   */
  private logPermissionContext(
    sessionId: string | undefined,
    ctx: ReturnType<typeof createToolPermissionContext>,
  ): void {
    const permissionSettings = {
      agent_name: ctx.agentName,
      permission_mode: ctx.mode,
      native_delete: ctx.nativeDelete,
      working_directory: ctx.workingDirectory,
      allowed_working_paths: ctx.allowedWorkingPaths,
      trusted_exact_write_paths: ctx.trustedExactWritePaths,
      rules: ctx.rules,
      data_dir: ctx.dataDir,
      home_dir: ctx.homeDir,
      platform: ctx.platform,
      shell_family: ctx.shellFamily,
    };
    const permissionSettingsKey = `${new Date().toDateString()}\n${JSON.stringify(permissionSettings)}`;
    if (this.loggedPermissionContexts.get(sessionId ?? '') === permissionSettingsKey) return;
    this.loggedPermissionContexts.set(sessionId ?? '', permissionSettingsKey);
    logger.info(
      {
        ...(sessionId ? { session_id: sessionId } : {}),
        ...permissionSettings,
        // Count only: the Session read grants carry user attachment file
        // names (raw user assets) and grow with every attachment, so they
        // neither enter the log nor the change-detection key above.
        session_owned_readable_path_count: ctx.sessionOwnedReadablePaths.length,
      },
      'permission.context',
    );
  }

  /**
   * acceptEdits alias seeder.
   *
   * Seeds `edit/write/apply_patch=allow` rules at startup AND on every
   * setMode('acceptEdits'): callers invoke this both at startup
   * (createLocalPermissionService) and after
   * `PUT /config { permissionMode: 'acceptEdits' }` so a runtime mode
   * switch does not have to wait for a daemon restart to take effect.
   *
   * Idempotent: each global rule is only added when missing.
   */
  async syncAcceptEditsSeed(): Promise<void> {
    return this.runStartupAliasSeed();
  }

  /**
   * Startup-only entrypoint kept for backwards compatibility with
   * createLocalPermissionService; aliased to `syncAcceptEditsSeed`.
   */
  async runStartupAliasSeed(): Promise<void> {
    const cfg = this.deps.configGetter();
    const mode = readLocalPermissionMode(cfg.permissionMode);
    if (mode !== 'acceptEdits') return;
    const existing = await this.deps.ruleStore.listRules({});
    const targets: Array<{ toolName: 'edit' | 'write' | 'apply_patch' }> = [
      { toolName: 'edit' },
      { toolName: 'write' },
      { toolName: 'apply_patch' },
    ];
    const missing = targets.filter(
      (t) =>
        !existing.some(
          (r) =>
            r.source === 'global' &&
            r.ruleBehavior === 'allow' &&
            r.ruleValue.toolName === t.toolName &&
            !r.ruleValue.ruleContent,
        ),
    );
    if (missing.length === 0) return;
    await this.deps.ruleStore.applyUpdate({
      type: 'addRules',
      source: 'global',
      destination: 'global',
      behavior: 'allow',
      rules: missing,
    });
  }

  async applyPluginHookPermissionUpdates(
    input: Omit<LocalPluginHookPermissionMutationInput, 'bypassAvailable'>,
  ): Promise<void> {
    const store = this.deps.pluginHookPermissionStore;
    if (!store) throw new Error('Plugin Hook permission mutation store is unavailable.');
    const configuredMode = readLocalPermissionMode(this.deps.configGetter().permissionMode);
    await store.applyAtomic({
      ...input,
      bypassAvailable: configuredMode === 'bypassPermissions' || configuredMode === 'off',
    });
  }

  async clearPluginHookSessionPermissions(sessionId: string): Promise<void> {
    const store = this.deps.pluginHookPermissionStore;
    if (!store) throw new Error('Plugin Hook permission owner is unavailable.');
    await store.clearSession(sessionId);
  }

  private async resolvePluginHookPermissionContext(
    params: LocalPermissionCheckParams,
  ): Promise<LocalPluginHookEffectivePermissions> {
    const store = this.deps.pluginHookPermissionStore;
    if (!store) throw new Error('Plugin Hook permission owner is unavailable.');
    const cwd = await this.resolveWorkingDirectory(params.sessionId, params.agentName);
    return await store.effective({
      ...(params.sessionId ? { sessionId: params.sessionId } : {}),
      cwd,
    });
  }

  /** Built-in skill assets may be read without granting access to private runtime state. */
  private resolveSandboxAllowPaths(
    toolName: string,
    workingDirectory: string,
    agentName?: string,
  ): string[] {
    // Read-only tool set parity with `READ_ONLY_TOOLS`
    // (`packages/agent-modules/permission/src/tools/fs-permission.ts`).
    // We don't import it directly to avoid coupling facade construction
    // to engine module load order; if the set changes upstream, the
    // sandbox helper here needs to stay in sync.
    const READ_ONLY_TOOLS: ReadonlySet<string> = new Set(['read', 'glob', 'grep', 'list']);
    if (!READ_ONLY_TOOLS.has(toolName)) return [];

    const candidates: string[] = [];
    const dataDir = this.deps.configGetter().dataDir;
    for (const root of [dataDir, path.join(homedir(), '.aura')]) {
      if (!root) continue;
      candidates.push(
        path.resolve(root, 'skills'),
        path.resolve(root, '.builtin-skills'),
        // Saved run_code scripts, matching the read grant in fs-permission.
        path.resolve(root, 'ptc'),
      );
      if (agentName) candidates.push(path.resolve(root, 'agents', agentName, 'skills'));
    }
    // De-duplicate (dataDir may already equal <dataDir> on a default install).
    const unique = Array.from(new Set(candidates));
    if (!workingDirectory) return unique;
    const resolvedWorkspace = path.resolve(workingDirectory);
    return unique.filter((candidate) => {
      // Drop candidates that would shadow the workspace boundary check.
      const withSep = candidate.endsWith(path.sep) ? candidate : candidate + path.sep;
      return !resolvedWorkspace.startsWith(withSep) && resolvedWorkspace !== candidate;
    });
  }

  private async resolveWorkingDirectory(
    sessionId: string | undefined,
    agentName: string | undefined,
  ): Promise<string> {
    let resolvedAgent = agentName;
    if (sessionId) {
      const session = await this.deps.getSessionById(sessionId);
      if (session?.workspaceDir) return session.workspaceDir;
      resolvedAgent = resolvedAgent ?? session?.agentName;
    }
    if (resolvedAgent) {
      const agent = await this.deps.getLocalAgent(resolvedAgent);
      if (agent?.defaultWorkspaceDir) return agent.defaultWorkspaceDir;
      return path.join(this.deps.configGetter().dataDir, 'agents', resolvedAgent, 'workspace');
    }
    return homedir();
  }

  /**
   * Resolves only an actual session or agent workspace. In particular, it
   * never returns the general permission-context fallback (home/dataDir),
   * because that fallback must not become a write/delete safety boundary.
   */
  private async resolveExplicitWorkspaceDirectory(
    sessionId: string | undefined,
    agentName: string | undefined,
  ): Promise<string | undefined> {
    let resolvedAgent = agentName;
    if (sessionId) {
      const session = await this.deps.getSessionById(sessionId);
      if (session?.workspaceDir) return session.workspaceDir;
      resolvedAgent = resolvedAgent ?? session?.agentName;
    }
    if (!resolvedAgent) return undefined;
    return (await this.deps.getLocalAgent(resolvedAgent))?.defaultWorkspaceDir;
  }

  /**
   * Coarse user-locale hint from inline messages.
   *
   * Inline-only by design, to avoid burning a store round-trip on the deny /
   * allow fast paths; in practice an
   * inline hint is supplied by the daemon's HTTP route (it forwards
   * `recent_user_messages`), so the inline path covers the live wire. The
   * fallback returns `'unknown'`, which the formatter renders as the English
   * template for messageless sessions.
   */
  private resolveInlineLocaleHint(params: LocalPermissionCheckParams): UserLocaleHint {
    const inline = params.latestUserMessages ?? params.recentMessages;
    if (!inline || inline.length === 0) return 'unknown';
    return detectMessagesLocale(inline);
  }
}

// `statSync` is used by the `isFile` probe above; this reference is a no-op
// guard kept for the reserved filesystem-touch validation helper.
void statSync;
