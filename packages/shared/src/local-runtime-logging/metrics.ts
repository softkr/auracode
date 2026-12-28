import type { AllowedMetricName } from './metric-registry.js';

/**
 * local-runtime metrics facade.
 *
 * local-runtime business code obtains a `MetricsClient` through host injection.
 * Metric names are emitted BARE (e.g. `started_total`) and labels must stay
 * low-cardinality (no sessionId / turnId / traceId / file path / error message
 * as label values — those belong in logger fields).
 *
 * Metrics added from now on are defined in `metric-registry.ts` and reported
 * with `incrementMetric()` / `observeMetric()`.
 */

/**
 * Shared port shape used by every local-runtime module wiring layer
 * (`hooks/api.ts`, `cron/api.ts`, etc.) when it forwards an injected
 * `MetricsReporter` to the underlying `@mavis/cron` / hooks engine
 * `host-utils.ts`. Keeping the shape here means new wiring sites can
 * import a single canonical type from the facade instead of redeclaring
 * an identical interface beside every consumer.
 *
 * NOTE: `packages/agent-modules/cron/src/host-utils.ts` and
 * `packages/agent-modules/team/src/host-utils.ts` still declare their own
 * structurally-identical `MetricsReporter` interface — those are
 * agent-modules-internal ports and intentionally do not import from
 * local-runtime. Structural typing makes this `ModuleMetricsReporter`
 * assignable to them; the duplication stays inside agent-modules.
 */
export interface ModuleMetricsReporter {
  incr(name: AllowedMetricName, tags?: Record<string, string>): void;
  gauge(name: AllowedMetricName, value: number, tags?: Record<string, string>): void;
  latency(name: AllowedMetricName, durationMs: number, tags?: Record<string, string>): void;
}

/**
 * Time an async block and emit `<name>{status=ok|error}` latency through the
 * optional reporter. Errors are rethrown untouched; without a reporter the
 * wrapper is behaviorally a plain passthrough.
 */
export async function timeRouteDuration<T>(
  metrics: ModuleMetricsReporter | undefined,
  name: AllowedMetricName,
  run: () => Promise<T>,
): Promise<T> {
  const startMs = Date.now();
  try {
    const result = await run();
    metrics?.latency(name, Date.now() - startMs, { status: 'ok' });
    return result;
  } catch (err) {
    metrics?.latency(name, Date.now() - startMs, { status: 'error' });
    throw err;
  }
}

export { noopMetricsClient, type MetricLabels, type MetricsClient } from '../metrics-proxy.js';

export {
  LONG_TAIL_HISTOGRAM_BOUNDS,
  createBusyTimeAccumulator,
  incrementMetric,
  observeMetric,
  registeredHistogramBucketsByName,
  type AllowedMetricName,
  type BusyTimeAccumulator,
  type LegacyMetricName,
  type RegisteredCounterName,
  type RegisteredHistogramName,
  type RegisteredMetricLabels,
  type RegisteredMetricName,
} from './metric-registry.js';
