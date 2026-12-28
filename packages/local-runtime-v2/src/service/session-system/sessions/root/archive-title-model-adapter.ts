import { randomUUID } from 'node:crypto';

import { parseArchiveTitleVerdict } from './archived-root-title.js';
import { TitleGenerationBudget } from '../title/title-generation-budget.js';
import {
  RootArchiveTitleModelError,
  type RootArchiveTitleModel,
  type RootArchiveTitleModelInput,
} from './root-archive-title-model.js';
import {
  completeTitleModel,
  TitleModelCompletionError,
  type TitleModelStream,
  type TitleResolvedModel,
} from '../title/title-model-completion.js';

export type ArchiveTitleStream<TModel> = TitleModelStream<TModel>;

export interface ArchiveTitleModelAdapterOptions<TAgentConfig, TModel> {
  readonly buildAgentConfig: (
    session: RootArchiveTitleModelInput['session'],
  ) => Promise<TAgentConfig>;
  readonly resolveModel: (input: {
    readonly sessionId: string;
    readonly turnId: string;
    readonly agentConfig: TAgentConfig;
  }) => Promise<TitleResolvedModel<TModel>>;
  readonly stream: ArchiveTitleStream<TModel>;
  readonly nowMs?: () => number;
  readonly makeTurnId?: () => string;
}

/** Transport-neutral archive-title adapter; production model wiring stays outside the domain. */
export class ArchiveTitleModelAdapter<TAgentConfig, TModel> implements RootArchiveTitleModel {
  private readonly nowMs: () => number;
  private readonly makeTurnId: () => string;

  constructor(private readonly options: ArchiveTitleModelAdapterOptions<TAgentConfig, TModel>) {
    this.nowMs = options.nowMs ?? Date.now;
    this.makeTurnId = options.makeTurnId ?? (() => `turn_archive_title_${randomUUID()}`);
  }

  async summarize(input: RootArchiveTitleModelInput): Promise<string | null> {
    const budget = new TitleGenerationBudget(
      input.timeoutMs,
      input.signal ? [input.signal] : [],
      input.deadlineAt,
    );
    try {
      budget.assertActive();
      const raw = await this.complete({
        ...input,
        signal: budget.signal,
        deadlineAt: budget.deadlineAt,
      });
      budget.assertActive();
      return raw ? parseArchiveTitleVerdict(raw) : null;
    } finally {
      budget.dispose();
    }
  }

  private async complete(input: RootArchiveTitleModelInput): Promise<string> {
    const turnId = this.makeTurnId();
    try {
      return await completeTitleModel(
        {
          buildAgentConfig: this.options.buildAgentConfig,
          resolveModel: this.options.resolveModel,
          stream: this.options.stream,
          nowMs: this.nowMs,
        },
        { ...input, turnId },
      );
    } catch (error) {
      if (!(error instanceof TitleModelCompletionError)) throw error;
      throw new RootArchiveTitleModelError('model', error.message, error);
    }
  }
}
