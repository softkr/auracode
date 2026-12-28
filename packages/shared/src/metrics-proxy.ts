export type MetricLabels = Record<string, string>;

/**
 * In-process metrics port threaded through the runtime. The product ships only
 * {@link noopMetricsClient}: nothing is aggregated, stored or sent.
 */
export interface MetricsClient {
  counter(name: string, delta?: number, labels?: MetricLabels): void;
  gauge(name: string, value: number, labels?: MetricLabels): void;
  histogram(name: string, value: number, labels?: MetricLabels): void;
  /** Runs `collect` before each snapshot of an implementation that takes one. Returns the remover. */
  onCollect(collect: () => void): () => void;
  close(): Promise<void>;
}

export const noopMetricsClient: MetricsClient = Object.freeze({
  counter: () => undefined,
  gauge: () => undefined,
  histogram: () => undefined,
  onCollect: () => () => undefined,
  close: async () => undefined,
});
