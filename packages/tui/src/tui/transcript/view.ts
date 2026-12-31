import { GLYPH } from '../theme/glyphs.js';
import { TranscriptReplayCache, type TranscriptRenderedUnit } from './replay-cache.js';
import { formatTokensPerSecond } from '../rendering/output-rate.js';
import { Markdown, Text, type TuiMouseEvent } from '../engine/public.js';
import { projectAssistantContentForTerminal } from '../../application/assistant-content.js';
import { formatTuiDuration } from '../rendering/duration.js';
import type { Component } from '../rendering/component.js';
import { stripAnsi, truncateToWidth, visibleWidth } from '../rendering/text.js';
import { sanitizeTerminalText } from '../rendering/terminal-text.js';
import { wrapLiteralUserText } from './presentation/literal-text.js';
import type { TranscriptAttachment, TranscriptCell } from './model.js';
import { resolveTranscriptCellDisplayMode } from './model.js';
import {
  TranscriptPresentationController,
  type TranscriptDisplayModeResolver,
  type TranscriptMainMode,
  type TranscriptStepChoice,
} from './presentation/state.js';
import {
  TranscriptProjectionWindow,
  type TranscriptProjectionSource,
} from './projection-window.js';
import {
  formatTranscriptToolIdentity,
  normalizeToolName,
  resolveTranscriptToolDefinition,
} from './tool-definitions.js';
import { compactProgramOutput } from './program-output.js';
import { isBackgroundBashTranscriptCell, presentTranscriptToolEvidence } from './tool-evidence.js';
import { formatTuiToolSummary } from './presentation/tool-summary.js';
import { highlightSyntaxLines } from './presentation/syntax-highlight.js';
import { renderTuiAgentTeamSummary } from '../agent-team/summary.js';
import { renderTuiStructuredPreview } from './presentation/structured-preview.js';
import { renderTranscriptInspection } from './inspection.js';
import { renderDeliveredAssets } from './delivered-assets.js';
import {
  tuiChalk as chalk,
  tuiColors as colors,
  tuiMarkdownTheme as markdownTheme,
  tuiStreamingMarkdownTheme as streamingMarkdownTheme,
} from '../theme/runtime.js';
import { highlightTuiShellCommand } from '../theme/shell-command.js';
import { renderShellBlock } from './shell-block.js';
import {
  renderLineCounts,
  renderTimelineStep,
  timelineChangeCounts,
  timelineMoreRow,
} from './timeline.js';
import {
  joinStepNotes,
  openMarkdownTables,
  renderStepRow,
  splitStepNote,
  STEP_TARGET_COLUMN,
} from './step-row.js';
import {
  StreamingPresentationPacer,
  type StreamingPresentationClock,
} from './streaming-presentation.js';

const ASSISTANT_ANCHOR_WIDTH = 2;
const OSC133_ZONE_START = '\x1b]133;A\x07';
const OSC133_ZONE_END = '\x1b]133;B\x07';
const OSC133_ZONE_FINAL = '\x1b]133;C\x07';
/** Indent of everything a step shows below its own row. */
const STEP_BODY_INDENT = '    ';
/**
 * Append-only rendering keeps at most this many final rows before trimming rows
 * that already sit in native scrollback, so frame cost stays bounded in long sessions.
 */
const APPEND_ONLY_RETAINED_ROWS = { high: 3_000, low: 1_500 } as const;
/** Child calls kept visible below a running `run_code` program in compact mode. */
const PTC_RUNNING_CHILD_LIMIT = 3;
/** Failed or interrupted child calls kept below a finished program in compact mode. */
const PTC_PROBLEM_CHILD_LIMIT = 3;
/** Rows that say what a finished program did; all reads share one, all searches another. */
const PTC_COMPLETED_ROW_LIMIT = 4;

export class TranscriptView implements Component {
  private readonly unitCache = new Map<string, TranscriptRenderedUnit>();
  /** Table borders each Markdown unit dropped, to map its committed rows to rendered ones. */
  private readonly removedTableRows = new Map<string, readonly number[]>();
  private readonly replayCache = new TranscriptReplayCache();
  // Source-local revisions are meaningful only for this source, even after a frame reset.
  private previousSource: TranscriptProjectionSource | undefined;
  private readonly markdownComponents = new Map<string, Markdown>();
  // The theme each cached component was built with; a different theme needs a fresh component.
  private readonly markdownThemes = new Map<string, typeof markdownTheme>();
  private frameCache:
    | {
        signature: string;
        width: number;
        lines: string[];
        source?: TranscriptProjectionSource;
        sourceRevision?: number;
        presentationRevision: number;
        appendOnly: boolean;
        timeline: boolean;
        stableRows: number;
      }
    | undefined;
  /** Clickable step rows of the latest timeline frame. */
  private stepRows: ReadonlyMap<number, { cell: TranscriptCell; action: 'toggle' | 'full' }> =
    new Map();
  private pressedRow: number | undefined;
  private performanceSnapshot = {
    sourceUnits: 0,
    projectedCells: 0,
    projectedUnits: 0,
    renderedUnits: 0,
    hiddenTurns: 0,
    foldedCells: 0,
    projectionVisitedCells: 0,
    windowRolls: 0,
    unitCacheEntries: 0,
    unitCacheHits: 0,
    unitCacheMisses: 0,
  };
  private frameUnitCacheHits = 0;
  private frameUnitCacheMisses = 0;
  private readonly projectionWindow: TranscriptProjectionWindow;

  private readonly displayModes: TranscriptDisplayModeResolver;
  private readonly workspaceDir: string;
  private readonly appendOnly: () => boolean;
  private readonly timeline: () => boolean;
  private readonly onStepToggle: ((row: number) => void) | undefined;
  private readonly retainedRows: { readonly high: number; readonly low: number };
  private stableRows = 0;
  /** First cell kept after trimming final rows in append-only mode. */
  private trimmedBeforeCellId: string | undefined;
  private discardedRows = 0;
  /**
   * Only a prefix that was fully stable in the previous rendered frame may be
   * trimmed. Current-frame stability is not enough: those rows may not have
   * reached the terminal yet.
   */
  private previousStableUnits: readonly { key: string; signature: string }[] = [];
  private previousStableRows = 0;
  private previousFrameWidth: number | undefined;
  private previousPresentationRevision: number | undefined;
  private previousAppendOnly = false;
  /** Paces re-presenting streaming assistant text; absent without a way to render later. */
  private readonly streamingPresentation: StreamingPresentationPacer | undefined;
  /** Whether the frame being rendered re-presented a unit's earlier lines. */
  private frameHeldStreamingUnit = false;

  constructor(
    private readonly cells:
      | (() => readonly TranscriptCell[] | TranscriptProjectionSource)
      | TranscriptProjectionSource,
    options: {
      maxInitialTurns?: number;
      maxCellsPerTurn?: number;
      maxProjectedTurns?: number;
      maxProjectedCells?: number;
      displayModes?: TranscriptDisplayModeResolver;
      workspaceDir?: string;
      /**
       * Regular terminal mode writes rendered rows into native scrollback, which
       * cannot be edited. Its projection must only grow at the end.
       */
      appendOnly?: () => boolean;
      /** Single-pane fullscreen layout: steps are dots that open in place on a click. */
      timeline?: () => boolean;
      /** Runs with the clicked row before its step changes height. */
      onStepToggle?: (row: number) => void;
      /** Final-row bounds for trimming append-only output; defaults suit a terminal session. */
      retainedRows?: { readonly high: number; readonly low: number };
      /**
       * Schedules a later frame. When present, a streaming assistant unit may
       * re-present its last lines for a short interval sized by its render cost,
       * and this callback delivers the trailing frame with the newest text.
       */
      requestRender?: () => void;
      /** Test clock for streaming presentation pacing. */
      streamingPresentationClock?: StreamingPresentationClock;
    } = {},
  ) {
    this.streamingPresentation = options.requestRender
      ? new StreamingPresentationPacer(options.requestRender, options.streamingPresentationClock)
      : undefined;
    this.appendOnly = options.appendOnly ?? (() => false);
    this.timeline = options.timeline ?? (() => false);
    this.onStepToggle = options.onStepToggle;
    this.retainedRows = options.retainedRows ?? APPEND_ONLY_RETAINED_ROWS;
    this.displayModes = options.displayModes ?? new TranscriptPresentationController();
    this.workspaceDir = options.workspaceDir ?? process.cwd();
    this.projectionWindow = new TranscriptProjectionWindow(
      options.maxInitialTurns ?? 30,
      options.maxCellsPerTurn ?? 120,
      options.maxProjectedTurns ?? (options.maxInitialTurns ?? 30) * 2,
      options.maxProjectedCells ?? 1_000,
    );
  }

  invalidate(): void {
    this.streamingPresentation?.reset();
    this.unitCache.clear();
    this.replayCache.clear();
    for (const markdown of this.markdownComponents.values()) markdown.invalidate();
    this.frameCache = undefined;
  }

  /**
   * Clear only state that assumes the terminal still owns the previously emitted
   * native scrollback. A full replay has erased that history, so the next frame
   * must render the retained projection from its original leading cell again.
   */
  resetNativeHistory(): void {
    this.resetRetainedDocumentState();
    this.frameCache = undefined;
  }

  dispose(): void {
    this.resetRetainedDocumentState();
    this.streamingPresentation?.reset();
    this.unitCache.clear();
    this.replayCache.clear();
    this.markdownComponents.clear();
    this.markdownThemes.clear();
    this.removedTableRows.clear();
    this.frameCache = undefined;
    this.projectionWindow.reset();
  }

  private resetRetainedDocumentState(): void {
    this.trimmedBeforeCellId = undefined;
    this.discardedRows = 0;
    this.stableRows = 0;
    this.previousStableUnits = [];
    this.previousStableRows = 0;
    this.previousFrameWidth = undefined;
    this.previousPresentationRevision = undefined;
    this.previousAppendOnly = false;
  }

  render(width: number): string[] {
    const sourceCells = this.resolveCells();
    const normalizedWidth = Math.max(0, Math.floor(width));
    const source = Array.isArray(sourceCells)
      ? undefined
      : (sourceCells as TranscriptProjectionSource);
    const sourceRevision = source?.revision;
    if (this.previousSource !== source) {
      this.invalidate();
      this.resetRetainedDocumentState();
      this.previousSource = source;
    }
    const presentationRevision = this.displayModes.revision;
    const appendOnly = this.appendOnly();
    const timeline = !appendOnly && this.timeline();
    const canTrimPreviouslyRendered =
      appendOnly &&
      this.previousAppendOnly &&
      this.previousFrameWidth === normalizedWidth &&
      this.previousPresentationRevision === presentationRevision &&
      this.previousStableRows > this.retainedRows.high &&
      this.previousStableUnits.length > 1;
    if (
      source &&
      sourceRevision !== undefined &&
      this.frameCache?.source === source &&
      this.frameCache.sourceRevision === sourceRevision &&
      this.frameCache.presentationRevision === presentationRevision &&
      this.frameCache.appendOnly === appendOnly &&
      this.frameCache.timeline === timeline &&
      this.frameCache.width === normalizedWidth &&
      !canTrimPreviouslyRendered
    ) {
      this.stableRows = this.frameCache.stableRows;
      return this.frameCache.lines;
    }

    const projection = this.projectionWindow.project(sourceCells, { appendOnly });
    let projectedCells = projection.cells;
    if (!appendOnly) {
      this.trimmedBeforeCellId = undefined;
      this.replayCache.clear();
    }
    if (this.trimmedBeforeCellId) {
      const firstKept = projectedCells.findIndex((cell) => cell.id === this.trimmedBeforeCellId);
      // The source was replaced (new or switched Session); start from its projection.
      if (firstKept < 0) this.trimmedBeforeCellId = undefined;
      else projectedCells = projectedCells.slice(firstKept);
    }
    const trimmed = this.trimmedBeforeCellId !== undefined;
    const units = createRenderUnits(projectedCells);
    const unitSignatures = units.map((unit) => renderUnitSignature(unit, source));
    const frameSignature = `${presentationRevision}\u001C${
      projection.hiddenTurns
    }\u001C${appendOnly ? 'append' : timeline ? 'timeline' : 'window'}\u001C${
      this.trimmedBeforeCellId ?? ''
    }\u001C${unitSignatures.join('\u001F')}`;
    if (
      this.frameCache?.width === normalizedWidth &&
      this.frameCache.signature === frameSignature &&
      !canTrimPreviouslyRendered
    ) {
      this.stableRows = this.frameCache.stableRows;
      return this.frameCache.lines;
    }

    this.resetFrameCacheMetrics();
    this.frameHeldStreamingUnit = false;
    const activeUnitKeys = new Set<string>();
    let lines: string[] =
      projection.hiddenTurns > 0 && !trimmed
        ? [
            chalk.hex(colors.muted)(
              `↑ ${projection.hiddenTurns} earlier turns omitted from live projection`,
            ),
            ' ',
          ]
        : [];
    // Rows before the first unit that can still change are final. Everything at
    // or after it stays live: its text may change, so it must not enter history.
    let stableRows = lines.length;
    let frontierOpen = true;
    let blockStart = lines.length;
    const unitRowStarts: number[] = [];
    const stepRows = new Map<number, { cell: TranscriptCell; action: 'toggle' | 'full' }>();
    const stableUnits: { key: string; signature: string }[] = [];
    units.forEach((unit, index) => {
      const next = units[index + 1];
      const key = renderUnitKey(unit);
      activeUnitKeys.add(key);
      const rendered = this.renderUnit(
        unit,
        next,
        normalizedWidth,
        unitSignatures[index] ?? '',
        timeline,
      );
      const connectedToNext = isConnectedRenderUnit(unit, next);
      const unitFrameSignature = `${unitSignatures[index] ?? ''}\u001E${connectedToNext ? 'connected' : 'closed'}`;
      const rowsStart = lines.length;
      unitRowStarts.push(rowsStart);
      lines.push(...rendered);
      const step = timeline ? expandableStepCell(unit) : undefined;
      if (step && rendered.length > 0) {
        stepRows.set(rowsStart, { cell: step, action: 'toggle' });
        const moreRow = timelineMoreRow(
          rendered.length,
          this.displayModes.stepChoice?.(step) !== 'open',
        );
        if (moreRow !== undefined) stepRows.set(rowsStart + moreRow, { cell: step, action: 'full' });
      }
      if (frontierOpen) {
        const finalRows = this.finalRowCount(unit, next, rendered.length);
        if (finalRows >= rendered.length) {
          stableRows = lines.length;
          stableUnits.push({ key, signature: unitFrameSignature });
        } else {
          // A separator belongs to the block after it; keep it live with a live block.
          stableRows = finalRows > 0 ? rowsStart + finalRows : blockStart;
          frontierOpen = false;
        }
      }
      blockStart = lines.length;
      if (next && rendered.length > 0 && !connectedToNext && !isPendingSteerUnit(next)) {
        lines.push(' ');
      }
    });
    this.stepRows = stepRows;

    // A current frame may make a large batch of rows stable at once. Only the
    // prefix that was already fully stable in the previous frame is eligible;
    // newly stable rows must be emitted once before they can be discarded.
    let eligibleStableUnitCount = 0;
    if (canTrimPreviouslyRendered) {
      const limit = Math.min(stableUnits.length, this.previousStableUnits.length);
      while (
        eligibleStableUnitCount < limit &&
        stableUnits[eligibleStableUnitCount]?.key ===
          this.previousStableUnits[eligibleStableUnitCount]?.key &&
        stableUnits[eligibleStableUnitCount]?.signature ===
          this.previousStableUnits[eligibleStableUnitCount]?.signature
      ) {
        eligibleStableUnitCount += 1;
      }
    }
    // Keep the first previously-stable unit at the retained boundary. This also
    // keeps the separator before a newly-live unit on the safe side of the cut.
    const eligibleStableRows =
      eligibleStableUnitCount > 1
        ? Math.min(stableRows, unitRowStarts[eligibleStableUnitCount - 1] ?? stableRows)
        : 0;
    let renderedStableUnits = stableUnits;
    if (appendOnly && eligibleStableRows > this.retainedRows.high) {
      // Drop whole leading units that were already emitted and are far above the
      // screen. Retained units render independently of earlier ones, so the result
      // is an exact suffix.
      const target = Math.max(
        0,
        Math.min(eligibleStableRows, lines.length - this.retainedRows.low),
      );
      let cutUnit = -1;
      const maxCutUnit = eligibleStableUnitCount - 1;
      const safeCuts = ptcSafeCutUnits(units, projectedCells);
      for (let index = 1; index < units.length && index <= maxCutUnit; index += 1) {
        if ((unitRowStarts[index] ?? Infinity) > target) break;
        if (safeCuts && !safeCuts[index]) continue;
        cutUnit = index;
      }
      const cut = cutUnit > 0 ? units[cutUnit] : undefined;
      const cutRow = unitRowStarts[cutUnit] ?? 0;
      if (cut && cutRow > 0) {
        this.trimmedBeforeCellId = renderUnitCells(cut)[0]?.id;
        this.discardedRows += cutRow;
        lines = lines.slice(cutRow);
        stableRows -= cutRow;
        renderedStableUnits = stableUnits.slice(cutUnit);
      }
    }
    this.pruneUnitCaches(activeUnitKeys);
    this.stableRows = stableRows;
    // A frame that re-presented earlier streaming lines is behind its source;
    // the trailing render must build it again rather than reuse it.
    this.frameCache = this.frameHeldStreamingUnit
      ? undefined
      : {
          signature: frameSignature,
          width: normalizedWidth,
          lines,
          source,
          sourceRevision,
          presentationRevision,
          appendOnly,
          timeline,
          stableRows,
        };
    this.previousStableUnits = appendOnly ? renderedStableUnits : [];
    this.previousStableRows = appendOnly ? stableRows : 0;
    this.previousFrameWidth = normalizedWidth;
    this.previousPresentationRevision = presentationRevision;
    this.previousAppendOnly = appendOnly;
    this.performanceSnapshot = {
      sourceUnits: sourceCells.length,
      projectedCells: projection.cells.length,
      projectedUnits: units.length,
      renderedUnits: units.length,
      hiddenTurns: projection.hiddenTurns,
      foldedCells: projection.foldedCells,
      projectionVisitedCells: projection.visitedCells,
      windowRolls: projection.windowRolls,
      unitCacheEntries: this.unitCache.size,
      unitCacheHits: this.frameUnitCacheHits,
      unitCacheMisses: this.frameUnitCacheMisses,
    };
    return lines;
  }

  /**
   * Leading rows of the latest render that later updates cannot change. Rows
   * after this boundary belong to a step that is still running or streaming, or
   * to the last execution step whose connector depends on what follows.
   */
  getStableRowCount(): number {
    return this.stableRows;
  }

  /** Whether append-only output no longer starts at the projection's first cell. */
  isTrimmed(): boolean {
    return this.trimmedBeforeCellId !== undefined;
  }

  /** Leading rows dropped from append-only output since the previous call. */
  takeDiscardedRows(): number {
    const rows = this.discardedRows;
    this.discardedRows = 0;
    return rows;
  }

  private finalRowCount(
    unit: TranscriptRenderUnit,
    next: TranscriptRenderUnit | undefined,
    renderedRows: number,
  ): number {
    if (isPendingSteerUnit(unit)) return 0;
    // A PTC child left running under a settled program renders as interrupted,
    // so only the program decides whether the group can still change.
    const cells = unit.kind === 'ptc-group' ? [unit.cell] : renderUnitCells(unit);
    // A submitted prompt stays pending for the whole turn, but its rows do not
    // depend on that status.
    if (cells.some((cell) => cell.kind !== 'user' && isMutableCell(cell))) {
      if (
        unit.kind === 'cell' &&
        (unit.cell.kind === 'assistant' || unit.cell.kind === 'assistant-preamble')
      ) {
        // Committed Markdown blocks never re-render while text is appended.
        const key = renderUnitKey(unit);
        const committed = this.markdownComponents.get(key)?.getStableLineCount() ?? 0;
        const removed = this.removedTableRows.get(key) ?? [];
        return Math.min(renderedRows, committed - removed.filter((row) => row < committed).length);
      }
      return 0;
    }
    // A later read can still join the last step's group.
    if (!next && cells.some(isExecutionCell)) return 0;
    return renderedRows;
  }

  getPerformanceSnapshot(): {
    sourceUnits: number;
    projectedCells: number;
    projectedUnits: number;
    renderedUnits: number;
    hiddenTurns: number;
    foldedCells: number;
    projectionVisitedCells: number;
    windowRolls: number;
    unitCacheEntries: number;
    unitCacheHits: number;
    unitCacheMisses: number;
  } {
    return { ...this.performanceSnapshot };
  }

  toggleDetailMode(): TranscriptMainMode {
    const mode = this.displayModes.toggleMainMode?.() ?? 'compact';
    this.frameCache = undefined;
    return mode;
  }

  /**
   * Opens or closes the clicked step. Always reports the event as unhandled, so
   * dragging over the transcript still selects text.
   */
  handleMouse(event: TuiMouseEvent): boolean {
    const pressedRow = this.pressedRow;
    this.pressedRow =
      event.action === 'press' && event.button === 'primary' ? event.y : undefined;
    if (event.action !== 'release' || pressedRow !== event.y) return false;
    const step = this.stepRows.get(event.y);
    if (!step || !this.displayModes.setStepChoice) return false;
    this.onStepToggle?.(event.y);
    this.displayModes.setStepChoice(
      step.cell,
      step.action === 'full'
        ? 'full'
        : this.resolveDisplayMode(step.cell) === 'expanded'
          ? 'closed'
          : 'open',
    );
    return false;
  }

  private renderUnit(
    unit: TranscriptRenderUnit,
    next: TranscriptRenderUnit | undefined,
    width: number,
    dataSignature: string,
    timeline: boolean,
  ): readonly string[] {
    // Timeline rows never change with their neighbor; the rail row between them does.
    const connectedToNext = !timeline && isConnectedRenderUnit(unit, next);
    const key = renderUnitKey(unit);
    const presentationSignature = this.presentationSignature(unit);
    const signature = `${timeline ? 'timeline:' : ''}${presentationSignature}:${dataSignature}:${
      connectedToNext ? 'connected' : 'closed'
    }`;
    const cached = this.unitCache.get(key) ?? this.replayCache.take(key);
    if (cached?.width === width && cached.signature === signature) {
      this.unitCache.set(key, cached);
      this.frameUnitCacheHits += 1;
      return cached.lines;
    }
    this.frameUnitCacheMisses += 1;
    if (
      unit.kind === 'cell' &&
      (unit.cell.kind === 'assistant' || unit.cell.kind === 'assistant-preamble')
    ) {
      const assistant = this.renderAssistant(unit.cell, width, timeline);
      if (assistant.held) {
        // Earlier lines do not match this signature; never serve them from cache.
        this.unitCache.delete(key);
        this.frameHeldStreamingUnit = true;
      } else {
        this.unitCache.set(key, { signature, width, lines: assistant.lines });
      }
      return assistant.lines;
    }
    const step = timeline ? expandableStepCell(unit) : undefined;
    const choice = step && this.displayModes.stepChoice?.(step);
    const content =
      unit.kind === 'read-group'
        ? renderReadGroup(unit.cells, width, (cell) =>
            // A click opens the group as one step.
            this.resolveDisplayMode(step ?? cell),
          )
        : unit.kind === 'ptc-group'
          ? renderPtcGroup(
              unit.cell,
              unit.children,
              width,
              resolvePtcGroupMode(unit.cell, this.resolveDisplayMode(unit.cell)),
            )
          : renderCell(
              unit.cell,
              width,
              (cell) => this.resolveDisplayMode(cell),
              this.workspaceDir,
              timeline ? { choice } : undefined,
            );
    const rendered =
      timeline && isTimelineStep(unit)
        ? renderTimelineStep(content, width, {
            open: step !== undefined && this.resolveDisplayMode(step) === 'expanded',
            limited: choice === 'open',
          })
        : content;
    this.unitCache.set(key, {
      signature,
      width,
      lines: rendered,
    });
    return rendered;
  }

  private renderAssistant(
    cell: TranscriptCell,
    width: number,
    timeline: boolean,
  ): { lines: readonly string[]; held: boolean } {
    const key = `cell:${cell.id}`;
    const streaming = isMutableCell(cell);
    const normalizedWidth = Math.max(0, Math.floor(width));
    const pacer = this.streamingPresentation;
    if (!streaming || normalizedWidth === 0) pacer?.release(key);
    if (normalizedWidth === 0) return { lines: [], held: false };
    const heldLines = streaming ? pacer?.held(key, normalizedWidth) : undefined;
    if (heldLines) return { lines: heldLines, held: true };
    const startedAtMs = pacer?.now() ?? 0;
    const lines = this.renderAssistantLines(cell, key, normalizedWidth, timeline);
    if (streaming && pacer) {
      pacer.commit(key, normalizedWidth, lines, pacer.now() - startedAtMs);
    }
    return { lines, held: false };
  }

  private renderAssistantLines(
    cell: TranscriptCell,
    key: string,
    normalizedWidth: number,
    timeline: boolean,
  ): readonly string[] {
    const theme = isMutableCell(cell) ? streamingMarkdownTheme : markdownTheme;
    const content = projectAssistantContentForTerminal(cell.content);
    let markdown = this.markdownComponents.get(key);
    // Settling a streamed cell keeps its component when the theme is unchanged, so committed
    // blocks are not lexed and highlighted again when the turn finishes.
    if (!markdown || this.markdownThemes.get(key) !== theme) {
      markdown = new Markdown(content.text, 0, 0, theme, {
        color: (text) => chalk.hex(colors.text)(text),
      });
      this.markdownComponents.set(key, markdown);
      this.markdownThemes.set(key, theme);
    } else {
      markdown.setText(content.text);
    }
    const contentWidth = timeline
      ? normalizedWidth
      : Math.max(1, normalizedWidth - ASSISTANT_ANCHOR_WIDTH);
    const { lines: prose, removed } = openMarkdownTables(markdown.render(contentWidth));
    this.removedTableRows.set(key, removed);
    const assets = renderDeliveredAssets(content.assets, contentWidth, this.workspaceDir);
    const lines =
      prose.length > 0 && assets.length > 0 ? [...prose, '', ...assets] : [...prose, ...assets];
    return wrapSemanticMessageZone(
      timeline ? lines : anchorAssistantLines(lines, normalizedWidth),
    );
  }

  private resolveCells(): readonly TranscriptCell[] | TranscriptProjectionSource {
    return typeof this.cells === 'function' ? this.cells() : this.cells;
  }

  private resolveDisplayMode(cell: TranscriptCell) {
    return this.displayModes.resolveMainDisplayMode(cell);
  }

  private presentationSignature(unit: TranscriptRenderUnit): string {
    const cells = renderUnitCells(unit);
    return cells
      .map((cell) => `${this.resolveDisplayMode(cell)}${this.displayModes.stepChoice?.(cell) ?? ''}`)
      .join(':');
  }

  private resetFrameCacheMetrics(): void {
    this.frameUnitCacheHits = 0;
    this.frameUnitCacheMisses = 0;
  }

  private pruneUnitCaches(activeUnitKeys: ReadonlySet<string>): void {
    for (const [key, cached] of this.unitCache) {
      if (activeUnitKeys.has(key)) continue;
      // Only append-only trimming can later need these rows for native-history replay.
      // Entries still pass the ordinary width/content/presentation signature check.
      if (this.trimmedBeforeCellId) this.replayCache.set(key, cached);
      this.unitCache.delete(key);
    }
    // A held streaming unit has no unit cache entry, so prune components separately.
    for (const key of this.markdownComponents.keys()) {
      if (activeUnitKeys.has(key)) continue;
      this.markdownComponents.delete(key);
      this.markdownThemes.delete(key);
      this.removedTableRows.delete(key);
    }
    this.streamingPresentation?.retain(activeUnitKeys);
  }
}

type TranscriptRenderUnit =
  | { kind: 'cell'; cell: TranscriptCell }
  | { kind: 'read-group'; cells: TranscriptCell[] }
  /** A `run_code` program with the child Tool Calls it made, wherever they sit in the turn. */
  | { kind: 'ptc-group'; cell: TranscriptCell; children: TranscriptCell[] };

function renderUnitCells(unit: TranscriptRenderUnit): readonly TranscriptCell[] {
  if (unit.kind === 'cell') return [unit.cell];
  if (unit.kind === 'ptc-group') return [unit.cell, ...unit.children];
  return unit.cells;
}

/** The cell whose click state opens this unit, for steps that have something to open. */
function expandableStepCell(unit: TranscriptRenderUnit): TranscriptCell | undefined {
  const cell = renderUnitCells(unit)[0];
  return cell?.kind === 'tool' || cell?.kind === 'thinking' ? cell : undefined;
}

function isTimelineStep(unit: TranscriptRenderUnit): boolean {
  const cell = renderUnitCells(unit)[0];
  return Boolean(
    cell && (isExecutionCell(cell) || cell.kind === 'compaction' || cell.kind === 'delegation'),
  );
}

function renderUnitKey(unit: TranscriptRenderUnit): string {
  if (unit.kind === 'cell') return `cell:${unit.cell.id}`;
  if (unit.kind === 'ptc-group') return `ptc-group:${unit.cell.id}`;
  return `read-group:${unit.cells[0]?.id ?? 'empty'}`;
}

function renderUnitSignature(
  unit: TranscriptRenderUnit,
  source?: TranscriptProjectionSource,
): string {
  return renderUnitCells(unit)
    .map((cell) => {
      const revision = source?.cellRevision?.(cell);
      if (revision !== undefined) return JSON.stringify([cell.id, revision]);
      return JSON.stringify([
        cell.id,
        cell.kind,
        cell.status,
        cell.title,
        cell.content,
        cell.contentFormat,
        cell.detail,
        cell.durationMs,
        cell.updatedAtMs,
        cell.turnId,
        cell.toolCallId,
        cell.parentToolCallId,
        cell.toolSummary,
        cell.ptcFoldedChildren,
        cell.toolErrorCode,
        cell.expanded,
        cell.displayMode,
        cell.structuredPreview,
        cell.inspection,
        cell.todoItems,
        cell.agentTeam,
        cell.attachments,
        cell.userPresentation,
      ]);
    })
    .join('\u001D');
}

function isMutableCell(cell: TranscriptCell): boolean {
  return cell.status === 'pending' || cell.status === 'running' || cell.status === 'blocked';
}

function createRenderUnits(projectedCells: readonly TranscriptCell[]): TranscriptRenderUnit[] {
  const ptc = collectPtcGroups(projectedCells);
  // PTC children render only under their program and never join a read group.
  const cells = ptc ? projectedCells.filter((cell) => !ptc.absorbed.has(cell.id)) : projectedCells;
  const units: TranscriptRenderUnit[] = [];
  let index = 0;
  while (index < cells.length) {
    const cell = cells[index];
    const ptcChildren = cell ? ptc?.children.get(cell.id) : undefined;
    if (cell && ptcChildren) {
      units.push({ kind: 'ptc-group', cell, children: ptcChildren });
      index += 1;
      continue;
    }
    if (!cell || !isReadToolCell(cell)) {
      if (cell) units.push({ kind: 'cell', cell });
      index += 1;
      continue;
    }

    const group = [cell];
    let cursor = index + 1;
    while (cursor < cells.length) {
      const next = cells[cursor];
      if (!next || !isReadToolCell(next) || !isSameExecutionTurn(cell, next)) break;
      group.push(next);
      cursor += 1;
    }
    if (group.length >= 2) units.push({ kind: 'read-group', cells: group });
    else units.push({ kind: 'cell', cell });
    index = cursor;
  }
  return units;
}

function renderReadGroup(
  cells: readonly TranscriptCell[],
  width: number,
  resolveDisplayMode: (cell: TranscriptCell) => ReturnType<typeof resolveTranscriptCellDisplayMode>,
): string[] {
  const entries = groupedToolEntries(cells);
  const running = entries.some(({ cell }) => isMutableCell(cell));
  const failed = entries.filter(({ cell }) => cell.status === 'failed').length;
  const targets = [...new Set(entries.map(({ target }) => target))];
  const operationCount = new Set(
    cells.map((cell) => JSON.stringify([normalizeToolName(cell.title), cell.content])),
  ).size;
  const listed = entries.some(({ cell }) => resolveDisplayMode(cell) !== 'collapsed');
  const others = targets.length - 1;
  const lines = [
    renderStepRow(
      {
        action: renderGroupAction(cells, running),
        color: failed === entries.length ? colors.error : colors.muted,
        target: listed
          ? chalk.hex(colors.text)(countLabel(operationCount, groupNoun(cells)))
          : `${chalk.hex(colors.text)(targets[0] ?? '')}${
              others > 0 ? chalk.hex(colors.muted)(`  and ${others} more`) : ''
            }`,
        note: joinStepNotes(
          failed === entries.length
            ? chalk.hex(colors.error)('Failed')
            : failed > 0
              ? chalk.hex(colors.error)(`${failed} failed`)
              : '',
          cells.length > operationCount ? chalk.hex(colors.dim)(`${cells.length} calls`) : '',
        ),
      },
      width,
    ),
  ];

  entries.forEach(({ cell, target }) => {
    const displayMode = resolveDisplayMode(cell);
    if (displayMode === 'collapsed') return;

    const tail = isMutableCell(cell)
      ? chalk.hex(colors.muted)(`  ${renderGroupedToolProgress(cell)}`)
      : cell.status === 'failed'
        ? chalk.hex(colors.error)('  Failed')
        : '';
    lines.push(
      truncateToWidth(
        `${STEP_BODY_INDENT}${chalk.hex(colors.text)(target)}${tail}`,
        Math.max(0, width),
        chalk.hex(colors.muted)('…'),
      ),
    );
    if (cell.detail) {
      const prefix = `${STEP_BODY_INDENT}  `;
      const evidence = presentTranscriptToolEvidence(
        cell,
        resolveTranscriptToolDefinition(cell.title),
        { width, prefix, displayMode },
      );
      lines.push(
        ...(evidence.handlesDetail
          ? evidence.lines
          : displayMode === 'expanded'
            ? renderExecutionDetail(cell.detail, width, prefix)
            : renderExecutionDetailPreview(
                cell.detail,
                width,
                prefix,
                previewLineLimit(cell),
                undefined,
                cell.status === 'succeeded' ? 'head' : 'tail',
              )),
      );
    }
  });
  return lines;
}

/** `1 file`, `3 files`; the noun arrives in the plural. */
function countLabel(count: number, noun: string): string {
  const singular = noun === 'searches' ? 'search' : noun.slice(0, -1);
  return `${count} ${count === 1 ? singular : noun}`;
}

function groupedToolEntries(
  cells: readonly TranscriptCell[],
): Array<{ readonly cell: TranscriptCell; readonly target: string }> {
  return cells.map((cell) => {
    const target = formatTuiToolSummary(cell.content) || 'file';
    return { cell, target };
  });
}

type PtcGroupMode = 'collapsed' | 'compact' | 'expanded';
type PtcChildState = 'running' | 'succeeded' | 'failed' | 'interrupted';

/**
 * Group each `run_code` program with the child calls it made in the same turn.
 * Children are matched by id, not position: permission receipts or other rows
 * may sit between them in the store. A child whose program is not projected
 * stays a regular row.
 */
function collectPtcGroups(cells: readonly TranscriptCell[]):
  | {
      readonly children: ReadonlyMap<string, TranscriptCell[]>;
      readonly absorbed: ReadonlySet<string>;
    }
  | undefined {
  const programs = new Map<string, TranscriptCell>();
  for (const cell of cells) {
    if (cell.kind === 'tool' && cell.toolCallId && isRunCodeCell(cell)) {
      programs.set(ptcProgramKey(cell.turnId, cell.toolCallId), cell);
    }
  }
  if (programs.size === 0) return undefined;
  const children = new Map<string, TranscriptCell[]>();
  for (const program of programs.values()) children.set(program.id, []);
  const absorbed = new Set<string>();
  for (const cell of cells) {
    if (cell.kind !== 'tool' || !cell.parentToolCallId) continue;
    const program = programs.get(ptcProgramKey(cell.turnId, cell.parentToolCallId));
    if (!program || program === cell) continue;
    children.get(program.id)?.push(cell);
    absorbed.add(cell.id);
  }
  return { children, absorbed };
}

function ptcProgramKey(turnId: string | undefined, toolCallId: string): string {
  return `${turnId ?? ''}\u0000${toolCallId}`;
}

function isRunCodeCell(cell: TranscriptCell): boolean {
  return normalizeToolName(cell.title) === 'run_code';
}

/**
 * Append-only trimming restarts the projection at the cut cell. A cut between a
 * program and one of its later children would turn that child into a new
 * top-level row, so such cuts are skipped.
 */
function ptcSafeCutUnits(
  units: readonly TranscriptRenderUnit[],
  cells: readonly TranscriptCell[],
): boolean[] | undefined {
  if (!units.some((unit) => unit.kind === 'ptc-group' && unit.children.length > 0)) {
    return undefined;
  }
  const positions = new Map(cells.map((cell, index) => [cell.id, index] as const));
  let lastChild = -1;
  return units.map((unit) => {
    const start = positions.get(renderUnitCells(unit)[0]?.id ?? '') ?? -1;
    const safe = lastChild < start;
    if (unit.kind === 'ptc-group') {
      for (const child of unit.children) {
        lastChild = Math.max(lastChild, positions.get(child.id) ?? -1);
      }
    }
    return safe;
  });
}

/**
 * Compact is the default view of a program. The main presentation reports
 * every compact Tool row as collapsed, so only an explicit cell choice
 * reduces a program to its heading.
 */
function resolvePtcGroupMode(
  cell: TranscriptCell,
  resolved: ReturnType<typeof resolveTranscriptCellDisplayMode>,
): PtcGroupMode {
  if (resolved === 'expanded') return 'expanded';
  if (cell.displayMode === 'collapsed' || cell.expanded === false) return 'collapsed';
  return 'compact';
}

function resolvePtcChildState(child: TranscriptCell, program: TranscriptCell): PtcChildState {
  if (child.status === 'failed') return 'failed';
  if (child.status === 'cancelled') return 'interrupted';
  if (child.status === 'succeeded' || child.status === 'resolved') return 'succeeded';
  // History keeps the last snapshot of a child cut off by a crash or abort.
  return isMutableCell(program) ? 'running' : 'interrupted';
}

function renderPtcGroup(
  program: TranscriptCell,
  children: readonly TranscriptCell[],
  width: number,
  mode: PtcGroupMode,
): string[] {
  const entries = children.map((cell) => ({ cell, state: resolvePtcChildState(cell, program) }));
  const input = readRunCodeInput(program.content);
  const lines = [renderPtcHeader(program, entries, input.description, width)];
  if (mode === 'collapsed') return lines;

  const blockRail = STEP_BODY_INDENT;
  const running = isMutableCell(program);

  if (mode === 'expanded') {
    const prefix = chalk.hex(colors.dim)(blockRail);
    if (input.code?.trim()) {
      lines.push(
        ...highlightSyntaxLines(input.code.replace(/\n+$/u, ''), 'javascript').map((line) =>
          truncateToWidth(`${prefix}${line}`, Math.max(0, width), chalk.hex(colors.muted)('…')),
        ),
      );
    } else if (input.path) {
      // A saved-script invocation has no program text; show what it runs instead.
      lines.push(
        truncateToWidth(
          `${prefix}${input.path}${chalk.hex(colors.muted)(runCodeArgsText(input.args))}`,
          Math.max(0, width),
          chalk.hex(colors.muted)('…'),
        ),
      );
    }
    const foldedCalls = program.ptcFoldedChildren?.calls ?? 0;
    if (foldedCalls > 0) {
      lines.push(
        truncateToWidth(
          `${blockRail}${chalk.hex(colors.muted)(
            `… ${foldedCalls} earlier ${foldedCalls === 1 ? 'call' : 'calls'} folded`,
          )}`,
          Math.max(0, width),
          chalk.hex(colors.muted)('…'),
        ),
      );
    }
    for (const { cell, state } of entries) {
      lines.push(renderPtcChildRow(cell, state, width, false));
      if (state === 'failed' && cell.detail?.trim()) {
        lines.push(...renderExecutionDetail(cell.detail, width, `${blockRail}  `));
      }
    }
    if (program.detail?.trim())
      lines.push(...renderExecutionDetail(readableProgramOutput(program.detail), width, blockRail));
    return lines;
  }

  const rows: string[] = [];
  if (running) {
    const visible = entries.slice(-PTC_RUNNING_CHILD_LIMIT);
    const earlier = entries.length - visible.length + (program.ptcFoldedChildren?.calls ?? 0);
    if (earlier > 0) {
      rows.push(
        renderPtcNote(`… ${earlier} earlier ${earlier === 1 ? 'call' : 'calls'}`, width),
      );
    }
    rows.push(...visible.map(({ cell, state }) => renderPtcChildRow(cell, state, width, true)));
  } else {
    const completed = renderPtcCompletedRows(
      entries.flatMap(({ cell, state }) => (state === 'succeeded' ? [cell] : [])),
      width,
    );
    const problems = entries.filter(({ state }) => state === 'failed' || state === 'interrupted');
    const visible = problems.slice(0, PTC_PROBLEM_CHILD_LIMIT);
    rows.push(
      ...completed.rows,
      ...visible.map(({ cell, state }) => renderPtcChildRow(cell, state, width, true)),
    );
    const more =
      completed.hiddenCalls +
      problems.length -
      visible.length +
      (program.ptcFoldedChildren?.calls ?? 0);
    if (more > 0)
      rows.push(renderPtcNote(`… ${more} more ${more === 1 ? 'call' : 'calls'}`, width));
  }
  lines.push(...rows);
  const output =
    running || !program.detail
      ? ''
      : readableProgramOutput(
          compactProgramOutput(
            program.detail,
            entries.some(({ state }) => state === 'failed'),
          ),
        );
  if (output.trim()) {
    const limit = previewLineLimit(program);
    // The result of a program that only read files repeats their content; its rows name them.
    const repeatsFiles =
      program.status === 'succeeded' &&
      entries.length > 0 &&
      entries.every(({ cell }) => isExplorationTool(cell)) &&
      renderExecutionDetail(output, width, blockRail).length > limit;
    lines.push(
      ...renderExecutionDetailPreview(
        output,
        width,
        blockRail,
        repeatsFiles ? 0 : limit,
        'ctrl+o to expand',
        program.status === 'succeeded' ? 'head' : 'tail',
      ),
    );
  }
  return lines;
}

function isExplorationTool(cell: TranscriptCell): boolean {
  const family = resolveTranscriptToolDefinition(cell.title)?.family;
  return family === 'read' || family === 'search';
}

/** `Read main.go, config.go` in one row; every other call keeps its own. */
function renderPtcCompletedRows(
  cells: readonly TranscriptCell[],
  width: number,
): {
  readonly rows: string[];
  readonly hiddenCalls: number;
} {
  const groups = new Map<string, TranscriptCell[]>();
  for (const cell of cells) {
    const key = isExplorationTool(cell)
      ? formatToolAction(cell.title, 'succeeded', cell.content)
      : cell.id;
    groups.set(key, [...(groups.get(key) ?? []), cell]);
  }
  const all = [...groups.values()];
  const visible = all.slice(0, PTC_COMPLETED_ROW_LIMIT);
  return {
    rows: visible.map((group) => renderPtcChildRow(group[0]!, 'succeeded', width, false, group)),
    hiddenCalls: all.slice(PTC_COMPLETED_ROW_LIMIT).flat().length,
  };
}

/**
 * A program returns its value as one line of JSON, so a text it read arrives as `"a\nb"`. Shows
 * such texts with their real line breaks. Console output is not JSON and stays as printed.
 */
function readableProgramOutput(detail: string): string {
  const consoleEnd = detail.lastIndexOf('</ptc_console>');
  const printed = detail.slice(0, Math.max(0, consoleEnd));
  const value = detail
    .slice(printed.length)
    .replace(/^["{[].*$/gmu, (line) =>
      line.replace(/"([^"\\]*(?:\\.[^"\\]*)*)(?:"|\\?$)/gu, (literal: string, body: string) => {
        const text = decodeJsonStringBody(body);
        if (literal.length === line.length) return text ?? literal;
        return text?.includes('\n') ? `\n${text.replace(/\n$/u, '')}\n` : literal;
      }),
    );
  return `${printed}${value}`.replace(/^<\/?ptc_console>\n?/gmu, '').trimEnd();
}

function decodeJsonStringBody(body: string): string | undefined {
  try {
    // A shortened result can end inside a unicode escape.
    return JSON.parse(`"${body.replace(/\\u[\da-f]{0,3}$/iu, '')}"`) as string;
  } catch {
    return undefined;
  }
}

function renderPtcHeader(
  program: TranscriptCell,
  entries: ReadonlyArray<{ readonly state: PtcChildState }>,
  description: string | undefined,
  width: number,
): string {
  const running = isMutableCell(program);
  // A long turn may fold some children away; the summary still counts them.
  const folded = program.ptcFoldedChildren;
  const calls = entries.length + (folded?.calls ?? 0);
  const failed = entries.filter(({ state }) => state === 'failed').length + (folded?.failed ?? 0);
  const interrupted =
    entries.filter(({ state }) => state === 'interrupted').length + (folded?.interrupted ?? 0);
  const outcome =
    program.status === 'failed'
      ? chalk.hex(colors.error)(failureLabel(program))
      : program.status === 'cancelled'
        ? chalk.hex(colors.muted)('Interrupted')
        : '';
  const subject = description || formatTuiToolSummary(program.content);
  return renderStepRow(
    {
      action: formatToolAction(program.title, running ? 'running' : 'succeeded', program.content),
      color:
        program.status === 'failed'
          ? colors.error
          : program.status === 'cancelled'
            ? colors.muted
            : colors.warning,
      target: subject ? chalk.hex(colors.text)(subject) : '',
      note: running
        ? ''
        : joinStepNotes(
            outcome,
            failed > 0 ? chalk.hex(colors.error)(`${failed} failed`) : '',
            interrupted > 0 ? chalk.hex(colors.muted)(`${interrupted} interrupted`) : '',
            calls > 0 ? chalk.hex(colors.dim)(`${calls} ${calls === 1 ? 'call' : 'calls'}`) : '',
            isPositiveFinite(program.durationMs)
              ? chalk.hex(colors.dim)(formatDuration(program.durationMs))
              : '',
          ),
    },
    width,
  );
}

function renderPtcNote(text: string, width: number): string {
  return truncateToWidth(
    `${STEP_BODY_INDENT}${chalk.hex(colors.muted)(text)}`,
    Math.max(0, width),
    chalk.hex(colors.muted)('…'),
  );
}

function renderPtcChildRow(
  cell: TranscriptCell,
  state: PtcChildState,
  width: number,
  inlineError: boolean,
  group: readonly TranscriptCell[] = [cell],
): string {
  const summary =
    group.length === 1
      ? formatTuiToolSummary(cell.content)
      : [...new Set(group.map(shortToolTarget))].filter(Boolean).join(', ');
  const reason = state === 'failed' && inlineError ? firstVisibleLine(cell.detail) : '';
  const error = reason.startsWith('Permission denied by user') ? 'Denied by you' : reason;
  return renderStepRow(
    {
      // An interrupted call never finished, so it keeps its in-progress verb.
      action: formatToolAction(
        cell.title,
        state === 'running' || state === 'interrupted'
          ? 'running'
          : state === 'failed'
            ? 'failed'
            : 'succeeded',
        cell.content,
      ),
      color: state === 'failed' ? colors.error : colors.muted,
      target: [
        summary ? chalk.hex(colors.muted)(summary) : '',
        error ? chalk.hex(colors.error)(error) : '',
      ]
        .filter(Boolean)
        .join('  '),
      note:
        state === 'failed'
          ? chalk.hex(colors.error)('Failed')
          : state === 'interrupted'
            ? chalk.hex(colors.muted)('Interrupted')
            : '',
      indent: STEP_BODY_INDENT.length,
    },
    width,
  );
}

function shortToolTarget(cell: TranscriptCell): string {
  const target = formatTuiToolSummary(cell.content);
  const isFile = resolveTranscriptToolDefinition(cell.title)?.family === 'read';
  return isFile ? (target.split(/[\\/]/u).at(-1) ?? target) : target;
}

interface RunCodeInput {
  description?: string;
  code?: string;
  /** Saved script path; `path` and `args` never reach the tool schema. */
  path?: string;
  args?: unknown;
}

function readRunCodeInput(content: string): RunCodeInput {
  const trimmed = content.trim();
  if (!trimmed) return {};
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const record = parsed as Readonly<Record<string, unknown>>;
      return {
        ...(typeof record.description === 'string'
          ? { description: firstVisibleLine(record.description) }
          : {}),
        ...(typeof record.code === 'string' ? { code: record.code } : {}),
        ...(typeof record.path === 'string' ? { path: record.path } : {}),
        ...(record.args === undefined ? {} : { args: record.args }),
      };
    }
    return {};
  } catch {
    // Arguments still streaming, or retained head-and-tail after the payload budget.
    const description = readJsonStringField(trimmed, 'description');
    const code = readJsonStringField(trimmed, 'code');
    const path = readJsonStringField(trimmed, 'path');
    return {
      ...(description !== undefined ? { description: firstVisibleLine(description) } : {}),
      ...(code !== undefined ? { code } : {}),
      ...(path !== undefined ? { path } : {}),
    };
  }
}

/** Compact `args` for the saved-script line; never allowed to break the render. */
function runCodeArgsText(args: unknown): string {
  if (args === undefined) return '';
  try {
    const text = JSON.stringify(args);
    return typeof text === 'string' ? ` ${text}` : '';
  } catch {
    return '';
  }
}

function readJsonStringField(json: string, field: string): string | undefined {
  const match = new RegExp(`"${field}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`, 'u').exec(json);
  if (!match) return undefined;
  try {
    return JSON.parse(`"${match[1] ?? ''}"`) as string;
  } catch {
    return undefined;
  }
}

function firstVisibleLine(value: string | undefined): string {
  if (!value) return '';
  return (
    sanitizeTerminalText(value)
      .split('\n')
      .map((line) => line.trim())
      .find(Boolean) ?? ''
  );
}

function renderCell(
  cell: TranscriptCell,
  width: number,
  resolveDisplayMode: (cell: TranscriptCell) => ReturnType<typeof resolveTranscriptCellDisplayMode>,
  workspaceDir: string,
  timeline?: { readonly choice: TranscriptStepChoice | undefined },
): string[] {
  if (cell.kind === 'shell') return renderShellBlock(cell, width);
  if (cell.kind === 'user') {
    return wrapSemanticMessageZone(
      cell.userPresentation === 'pending-steer'
        ? renderPendingSteerMessage(cell, width)
        : renderUserMessage(cell, width),
    );
  }

  if (cell.kind === 'assistant' || cell.kind === 'assistant-preamble') {
    const normalizedWidth = Math.max(0, Math.floor(width));
    if (normalizedWidth === 0) return [];
    const content = projectAssistantContentForTerminal(cell.content);
    const contentWidth = Math.max(1, normalizedWidth - ASSISTANT_ANCHOR_WIDTH);
    const { lines: prose } = openMarkdownTables(
      new Markdown(content.text, 0, 0, markdownTheme, {
        color: (text) => chalk.hex(colors.text)(text),
      }).render(contentWidth),
    );
    const assets = renderDeliveredAssets(content.assets, contentWidth, workspaceDir);
    return wrapSemanticMessageZone(
      anchorAssistantLines(
        prose.length > 0 && assets.length > 0 ? [...prose, '', ...assets] : [...prose, ...assets],
        normalizedWidth,
      ),
    );
  }

  if (cell.kind === 'review') {
    const running = cell.status === 'pending' || cell.status === 'running';
    const failed = cell.status === 'failed';
    const cancelled = cell.status === 'cancelled';
    const marker = failed
      ? chalk.hex(colors.error)(GLYPH.failed)
      : cancelled
        ? chalk.hex(colors.warning)(GLYPH.off)
        : chalk.hex(running ? colors.warning : colors.success)(running ? '…' : GLYPH.done);
    const heading = chalk.bold.hex(
      failed ? colors.error : cancelled ? colors.warning : colors.text,
    )(sanitizeTerminalText(cell.title ?? 'Code review'));
    const lines = [...new Text(`${marker} ${heading}`, 2, 0).render(width)];
    if (cell.content.trim()) {
      lines.push(
        ...new Text(chalk.hex(colors.text)(sanitizeTerminalText(cell.content)), 4, 0).render(width),
      );
    }
    return wrapSemanticMessageZone(lines);
  }

  if (cell.kind === 'context-reset') return renderContextResetDivider(cell, width);

  if (cell.kind === 'compaction') {
    const failed = cell.status === 'failed';
    const verb = isMutableCell(cell) ? 'Compacting' : 'Compacted';
    const tokens =
      cell.status === 'succeeded' &&
      isNonNegativeFinite(cell.tokensBefore) &&
      isNonNegativeFinite(cell.tokensAfter)
        ? chalk.hex(colors.dim)(
            `${formatCompactTokenCount(cell.tokensBefore)} → ${formatCompactTokenCount(
              cell.tokensAfter,
            )} tokens`,
          )
        : '';
    return [
      renderStepRow(
        {
          action: verb,
          color: failed ? colors.error : colors.muted,
          target: chalk.hex(colors.muted)('context'),
          note: failed ? chalk.hex(colors.error)('Failed') : tokens,
        },
        width,
      ),
    ];
  }

  if (cell.kind === 'turn-duration') {
    const label = cell.status === 'cancelled' ? 'Interrupted after' : 'Done in';
    const outputRate = isPositiveFinite(cell.outputTokensPerSecond)
      ? `   ${cell.outputTokensPerSecondEstimated === true ? '~' : ''}${formatTokensPerSecond(cell.outputTokensPerSecond)} tok/s`
      : '';
    const summary = chalk.hex(colors.dim)(
      `  ${label} ${formatTuiDuration((cell.durationMs ?? 0) / 1_000)}${outputRate}`,
    );
    return [truncateToWidth(summary, Math.max(0, width), chalk.hex(colors.muted)('…'))];
  }

  if (cell.kind === 'thinking') {
    const running = isMutableCell(cell);
    const failed = cell.status === 'failed';
    const lines = [
      renderStepRow(
        {
          action: running ? 'Thinking' : 'Thought',
          color: failed ? colors.error : colors.dim,
          target: running ? '' : chalk.hex(colors.dim)(formatThinkingDuration(cell)),
          note: failed
            ? chalk.hex(colors.error)('Failed')
            : cell.status === 'cancelled'
              ? chalk.hex(colors.muted)('Interrupted')
              : '',
        },
        width,
      ),
    ];
    const displayMode = resolveDisplayMode(cell);
    if (displayMode === 'collapsed') return lines;
    const edge = running || failed ? 'tail' : 'head';
    const detail =
      displayMode === 'preview' ? boundThinkingPreview(cell.content, edge) : cell.content;
    const sourceTruncated = detail.length < cell.content.length;
    if (detail.trim() || sourceTruncated) {
      lines.push(
        ...(displayMode === 'expanded'
          ? renderExecutionDetail(detail, width, STEP_BODY_INDENT)
          : renderExecutionDetailPreview(
              detail,
              width,
              STEP_BODY_INDENT,
              3,
              undefined,
              edge,
              sourceTruncated,
            )),
      );
    }
    return lines;
  }

  if (cell.kind === 'todo') {
    return renderTodoCell(cell, width);
  }

  if (cell.kind === 'tool') {
    const definition = resolveTranscriptToolDefinition(cell.title);
    const displayMode = resolveDisplayMode(cell);
    const evidence = presentTranscriptToolEvidence(cell, definition, {
      width,
      prefix: STEP_BODY_INDENT,
      displayMode,
      outputRail: timeline === undefined,
    });
    const lines = [renderToolStepRow(cell, evidence, displayMode === 'expanded', width)];
    if (displayMode !== 'collapsed' && cell.structuredPreview) {
      lines.push(
        ...renderTuiStructuredPreview(cell.structuredPreview, width, {
          prefix: '  ',
          // The timeline limits opened steps itself, behind a row that shows the rest.
          maxBodyLines: timeline?.choice ? Infinity : displayMode === 'expanded' ? 30 : 3,
          bare: timeline !== undefined,
        }),
      );
    }
    if (
      displayMode !== 'collapsed' &&
      evidence.lines.length > 0 &&
      (!cell.structuredPreview || cell.status === 'failed')
    ) {
      lines.push(...evidence.lines);
    } else if (
      displayMode !== 'collapsed' &&
      cell.detail &&
      !evidence.handlesDetail &&
      (!cell.structuredPreview || cell.status === 'failed')
    ) {
      lines.push(
        ...(displayMode === 'expanded'
          ? renderExecutionDetail(cell.detail, width, STEP_BODY_INDENT)
          : renderExecutionDetailPreview(
              cell.detail,
              width,
              STEP_BODY_INDENT,
              previewLineLimit(cell),
              undefined,
              cell.status === 'succeeded' ? 'head' : 'tail',
            )),
      );
    }
    return lines;
  }

  if (cell.kind === 'delegation') {
    return renderDelegatedAgent(cell, width);
  }

  if (cell.kind === 'agent-team' && cell.agentTeam) {
    return renderTuiAgentTeamSummary(cell.agentTeam, cell.status, width);
  }

  if (cell.kind === 'question') {
    if (cell.status !== 'resolved' && !cell.content.trim()) return [];
    return renderQuestionReceipt(cell, width);
  }

  if (cell.kind === 'permission') {
    return renderPermissionReceipt(cell, width);
  }

  if (cell.kind === 'inspection' && cell.inspection) {
    return renderTranscriptInspection(cell.inspection, width);
  }

  if (cell.kind === 'error') {
    return [...new Text(chalk.hex(colors.error)(`${GLYPH.failed} Error  ${cell.content}`), 2, 0).render(width)];
  }

  if (cell.kind === 'warning') {
    const title = sanitizeTerminalText(cell.title ?? 'Warning');
    const content = sanitizeTerminalText(cell.content);
    return [...new Text(chalk.hex(colors.warning)(`! ${title}  ${content}`), 2, 0).render(width)];
  }

  return [...new Text(cell.content, 2, 0).render(width)];
}

function renderToolStepRow(
  cell: TranscriptCell,
  evidence: ReturnType<typeof presentTranscriptToolEvidence>,
  bold: boolean,
  width: number,
): string {
  const definition = resolveTranscriptToolDefinition(cell.title);
  const background = isBackgroundBashTranscriptCell(cell);
  const isShell = definition?.family === 'shell';
  const failed = cell.status === 'failed';
  const running = isMutableCell(cell);
  // The verb keeps its place when a step fails; the outcome is said beside the target. A change
  // that did not happen is neither in the past tense nor counted in lines.
  const action = background
    ? formatBackgroundBashAction(cell.status)
    : definition
      ? formatToolAction(cell.title, cell.status, cell.content)
      : `${running ? 'Using' : 'Used'} ${formatToolAction(cell.title, cell.status)}`;
  const rawSummary = cell.toolSummary
    ? sanitizeTerminalText(cell.toolSummary)
    : formatTuiToolSummary(cell.content);
  const summary = isShell ? evidence.summary : rawSummary || evidence.summary;
  const { subject, note } = splitStepNote(summary ?? '');
  const count = note || splitStepNote(evidence.summary ?? '').note;
  const changes = failed ? undefined : timelineChangeCounts(cell);
  const styleTarget =
    isShell && !background && evidence.summaryKind !== 'description'
      ? highlightTuiShellCommand
      : chalk.hex(action.includes(' ') ? colors.muted : colors.text);
  return renderStepRow(
    {
      action,
      color: failed ? colors.error : toolStepColor(definition),
      bold,
      target: subject ? styleTarget(subject) : '',
      note: joinStepNotes(
        failed
          ? chalk.hex(colors.error)(failureLabel(cell))
          : cell.status === 'cancelled'
            ? chalk.hex(colors.muted)('Interrupted')
            : '',
        changes ? renderLineCounts(changes) : count ? chalk.hex(colors.dim)(count) : '',
        isShell && !running && (cell.durationMs ?? 0) >= 1_000
          ? chalk.hex(colors.dim)(formatDuration(cell.durationMs ?? 0))
          : '',
      ),
    },
    width,
  );
}

/** Changes are celadon and commands ochre; looking around stays quiet. */
function toolStepColor(definition: ReturnType<typeof resolveTranscriptToolDefinition>): string {
  if (definition?.family === 'edit' || definition?.family === 'write') return colors.signal;
  return definition?.family === 'shell' ? colors.warning : colors.muted;
}

function failureLabel(cell: TranscriptCell): string {
  const specific = cell.toolErrorCode
    ? resolveTranscriptToolDefinition(cell.title)?.failedActionsByCode?.[cell.toolErrorCode]
    : undefined;
  return specific ?? 'Failed';
}

function anchorAssistantLines(lines: readonly string[], width: number): string[] {
  if (lines.length === 0 || width <= 0) return [];
  const prefix = ' '.repeat(Math.min(ASSISTANT_ANCHOR_WIDTH, width - 1));
  return lines.map((line) => truncateToWidth(`${prefix}${line}`, width, ''));
}

/** A centered horizontal rule with a short label. */
function renderContextResetDivider(cell: TranscriptCell, width: number): string[] {
  const normalizedWidth = Math.max(0, Math.floor(width));
  if (normalizedWidth === 0) return [];
  const label = sanitizeTerminalText(cell.content).trim();
  const labelWidth = visibleWidth(label);
  if (labelWidth + 2 >= normalizedWidth) {
    return [truncateToWidth(chalk.hex(colors.muted)(label), normalizedWidth, '…')];
  }
  const rule = normalizedWidth - labelWidth - 2;
  const left = '─'.repeat(Math.floor(rule / 2));
  const right = '─'.repeat(rule - left.length);
  return [
    `${chalk.hex(colors.line)(left)} ${chalk.hex(colors.muted)(label)} ${chalk.hex(colors.line)(right)}`,
  ];
}

function wrapSemanticMessageZone(lines: string[]): string[] {
  if (lines.length === 0) return lines;
  const lastIndex = lines.length - 1;
  if (lastIndex === 0) {
    lines[0] = `${OSC133_ZONE_START}${OSC133_ZONE_END}${OSC133_ZONE_FINAL}${lines[0] ?? ''}`;
    return lines;
  }
  lines[0] = `${OSC133_ZONE_START}${lines[0] ?? ''}`;
  lines[lastIndex] = `${OSC133_ZONE_END}${OSC133_ZONE_FINAL}${lines[lastIndex] ?? ''}`;
  return lines;
}

function renderDelegatedAgent(cell: TranscriptCell, width: number): string[] {
  const presentation = isMutableCell(cell)
    ? { label: 'Running', color: colors.warning }
    : cell.status === 'succeeded'
      ? { label: 'Done', color: colors.muted }
      : cell.status === 'cancelled'
        ? { label: 'Stopped', color: colors.muted }
        : { label: 'Failed', color: colors.error };
  const agent = sanitizeDelegationLabel(cell.title, 'sub-agent');
  const task = sanitizeDelegationLabel(cell.content, 'Delegated task');
  const lines = [
    renderStepRow(
      {
        action: presentation.label,
        color: presentation.color,
        target: `${chalk.hex(colors.text)(agent)}  ${chalk.hex(colors.muted)(task)}`,
      },
      width,
    ),
  ];
  if ((cell.status === 'failed' || cell.status === 'cancelled') && cell.detail?.trim()) {
    lines.push(...renderExecutionDetailPreview(cell.detail, width, STEP_BODY_INDENT, 2));
  }
  return lines;
}

function sanitizeDelegationLabel(value: string | undefined, fallback: string): string {
  const sanitized = value?.replace(/[\r\n\t]+/gu, ' ').trim();
  return sanitized || fallback;
}

/**
 * Render the user's own prompt as literal text in bold behind the prompt mark.
 * See `wrapLiteralUserText` for why prompts never go through Markdown.
 */
function renderUserIntent(content: string, width: number): string[] {
  const normalizedWidth = Math.max(0, Math.floor(width));
  if (normalizedWidth === 0) return [];
  const mark = `${chalk.hex(colors.signal)(GLYPH.focus)} `;
  const body = wrapLiteralUserText(content, Math.max(1, normalizedWidth - 2));
  return (body.length > 0 ? body : ['']).map((line, index) =>
    truncateToWidth(
      `${index === 0 ? mark : '  '}${chalk.bold(line)}`,
      normalizedWidth,
      '',
    ),
  );
}

function renderUserMessage(cell: TranscriptCell, width: number): string[] {
  const attachments = renderUserAttachments(cell, width);
  const rows = [
    ...(cell.content.trim() ? renderUserIntent(cell.content, width) : []),
    ...attachments,
  ];
  // A cancelled user row (prompt restored to the composer on abort) stays in
  // the history with a muted marker, matching the cancelled-todo precedent.
  if (cell.status === 'cancelled') {
    return [chalk.hex(colors.muted)(`${GLYPH.failed} Cancelled`), ...rows];
  }
  return rows;
}

function renderPendingSteerMessage(cell: TranscriptCell, width: number): string[] {
  const normalizedWidth = Math.max(0, Math.floor(width));
  if (normalizedWidth === 0) return [];
  const presentation = pendingSteerPresentation(cell.status);
  const railIndent = ' '.repeat(Math.min(2, Math.max(0, normalizedWidth - 1)));
  const marker = chalk.hex(presentation.color)(presentation.marker);
  const label = chalk.bold.hex(presentation.color)(presentation.label);
  const heading = `${railIndent}${marker} ${label}`;
  const headingWidth = visibleWidth(heading);
  const contentWidth = Math.max(1, normalizedWidth - headingWidth - 3);
  // Steer text is user input, so it stays literal like the main prompt row.
  const body = cell.content.trim()
    ? wrapLiteralUserText(cell.content, contentWidth).map(trimTerminalLineEnd)
    : [];
  const attachments = (cell.attachments ?? []).map((attachment) => {
    const kind = transcriptAttachmentKind(attachment);
    return chalk.hex(colors.muted)(`${kind} · ${sanitizeTerminalText(attachment.fileName)}`);
  });
  const contentLines = [...attachments, ...body];
  if (contentLines.length === 0) {
    return [truncateToWidth(heading, normalizedWidth, '')];
  }

  const prefix = `${heading}${chalk.hex(colors.dim)(' · ')}`;
  const continuation = ' '.repeat(Math.min(normalizedWidth, visibleWidth(prefix)));
  return contentLines.map((line, index) =>
    truncateToWidth(
      `${index === 0 ? prefix : continuation}${line}`,
      normalizedWidth,
      chalk.hex(colors.muted)('…'),
    ),
  );
}

function pendingSteerPresentation(status: TranscriptCell['status']): {
  marker: '↳' | typeof GLYPH.failed;
  label: string;
  color: string;
} {
  if (status === 'pending' || status === 'running') {
    return { marker: '↳', label: 'Next', color: colors.signal };
  }
  if (status === 'failed') {
    return { marker: GLYPH.failed, label: 'May not have applied', color: colors.error };
  }
  return { marker: GLYPH.failed, label: 'Not applied', color: colors.muted };
}

function trimTerminalLineEnd(line: string): string {
  const trimmedWidth = visibleWidth(stripAnsi(line).trimEnd());
  return truncateToWidth(line, trimmedWidth, '');
}

function renderUserAttachments(cell: TranscriptCell, width: number): string[] {
  const normalizedWidth = Math.max(0, Math.floor(width));
  if (normalizedWidth === 0 || !cell.attachments?.length) return [];
  return cell.attachments.flatMap((attachment) => {
    const kind = transcriptAttachmentKind(attachment);
    const name = sanitizeTerminalText(attachment.fileName) || 'attachment';
    const mime = sanitizeTerminalText(attachment.mimeType) || 'application/octet-stream';
    const size =
      attachment.sizeBytes === undefined ? '' : ` · ${formatAttachmentBytes(attachment.sizeBytes)}`;
    return [
      truncateToWidth(
        `  ${chalk.hex(colors.muted)(kind)}  ${chalk.hex(colors.text)(name)}  ${chalk.hex(colors.dim)(`${mime}${size}`)}`,
        normalizedWidth,
        chalk.hex(colors.muted)('…'),
      ),
    ];
  });
}

function transcriptAttachmentKind(attachment: TranscriptAttachment): 'Image' | 'Video' | 'File' {
  if (attachment.type === 'image') return 'Image';
  if (attachment.mimeType.startsWith('video/')) return 'Video';
  return 'File';
}

function formatAttachmentBytes(sizeBytes: number): string {
  if (sizeBytes < 1024) return `${String(sizeBytes)} B`;
  if (sizeBytes < 1024 * 1024) return `${formatAttachmentUnit(sizeBytes / 1024)} KB`;
  if (sizeBytes < 1024 * 1024 * 1024) {
    return `${formatAttachmentUnit(sizeBytes / (1024 * 1024))} MB`;
  }
  return `${formatAttachmentUnit(sizeBytes / (1024 * 1024 * 1024))} GB`;
}

function formatAttachmentUnit(value: number): string {
  return value >= 10 || Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1);
}

// Bound work before ANSI styling, wrapping and width measurement. The cell retains
// the full text for expanded details and the Transcript inspector.
const THINKING_PREVIEW_MAX_CHARS = 2_000;

function boundThinkingPreview(detail: string, edge: 'head' | 'tail'): string {
  if (detail.length <= THINKING_PREVIEW_MAX_CHARS) return detail;
  // Do not leave half of a UTF-16 surrogate pair at the cut boundary.
  return edge === 'head'
    ? detail.slice(0, THINKING_PREVIEW_MAX_CHARS).replace(/[\uD800-\uDBFF]$/u, '')
    : detail.slice(-THINKING_PREVIEW_MAX_CHARS).replace(/^[\uDC00-\uDFFF]/u, '');
}

function renderExecutionDetail(detail: string, width: number, rawPrefix = STEP_BODY_INDENT): string[] {
  const prefix = chalk.hex(colors.dim)(rawPrefix);
  const contentWidth = Math.max(1, width - visibleLength(rawPrefix));
  return new Text(chalk.hex(colors.muted)(sanitizeTerminalText(detail)), 0, 0)
    .render(contentWidth)
    .map((line) => truncateToWidth(`${prefix}${line}`, Math.max(0, width), ''));
}

function renderExecutionDetailPreview(
  detail: string,
  width: number,
  rawPrefix: string,
  maxLines: number,
  expandHint?: string,
  edge: 'head' | 'tail' = 'tail',
  sourceTruncated = false,
): string[] {
  const rendered = renderExecutionDetail(detail, width, rawPrefix);
  if (rendered.length <= maxLines && !sourceTruncated) return rendered;

  const omitted = rendered.length - maxLines;
  const prefix = chalk.hex(colors.dim)(rawPrefix);
  const direction = edge === 'head' ? 'more' : 'earlier';
  const omission = sourceTruncated
    ? `${direction} content`
    : `${omitted} ${maxLines > 0 ? `${direction} ` : ''}${omitted === 1 ? 'line' : 'lines'}`;
  const hint = chalk.hex(colors.muted)(`… ${omission}${expandHint ? ` · ${expandHint}` : ''}`);
  const hintLine = truncateToWidth(
    `${prefix}${hint}`,
    Math.max(0, width),
    chalk.hex(colors.muted)('…'),
  );
  return edge === 'head'
    ? [...rendered.slice(0, maxLines), hintLine]
    : [hintLine, ...rendered.slice(-maxLines)];
}

function renderTodoCell(cell: TranscriptCell, width: number): string[] {
  const items = cell.todoItems ?? [];
  const completed = items.filter((item) => item.status === 'completed').length;
  const cancelled = items.filter((item) => item.status === 'cancelled').length;
  const lines = [
    renderStepRow(
      {
        action: 'Todo',
        color: colors.muted,
        target: `${chalk.hex(colors.text)(`${completed} of ${items.length} done`)}${
          cancelled > 0 ? chalk.hex(colors.muted)(`  ${cancelled} cancelled`) : ''
        }`,
      },
      width,
    ),
  ];
  const rail = ' '.repeat(width >= 60 ? STEP_TARGET_COLUMN : STEP_BODY_INDENT.length);

  for (const item of items) {
    const presentation = todoItemPresentation(item.status);
    const contentWidth = Math.max(1, width - rail.length - 2);
    const wrapped = new Text(presentation.text(item.content), 0, 0).render(contentWidth);
    wrapped.forEach((line, index) => {
      const prefix = `${rail}${index === 0 ? presentation.marker : ' '} `;
      lines.push(truncateToWidth(`${prefix}${line}`, Math.max(0, width), ''));
    });
  }
  return lines;
}

function todoItemPresentation(status: NonNullable<TranscriptCell['todoItems']>[number]['status']): {
  marker: string;
  text: (content: string) => string;
} {
  if (status === 'completed') {
    return {
      marker: chalk.hex(colors.success)(GLYPH.done),
      text: (content) => chalk.hex(colors.muted).strikethrough(content),
    };
  }
  if (status === 'in_progress') {
    return {
      marker: chalk.hex(colors.accent)(GLYPH.on),
      text: (content) => chalk.hex(colors.text)(content),
    };
  }
  if (status === 'cancelled') {
    return {
      marker: chalk.hex(colors.muted)(GLYPH.failed),
      text: (content) => chalk.hex(colors.muted).strikethrough(content),
    };
  }
  return {
    marker: chalk.hex(colors.muted)(GLYPH.off),
    text: (content) => chalk.hex(colors.muted)(content),
  };
}

function previewLineLimit(cell: TranscriptCell): number {
  const definition = resolveTranscriptToolDefinition(cell.title);
  if (definition?.previewLines) {
    if (cell.status === 'failed') return definition.previewLines.failed;
    if (cell.status === 'succeeded') return definition.previewLines.completed;
    return definition.previewLines.running;
  }
  return cell.status === 'failed' ? 8 : 3;
}

function visibleLength(value: string): number {
  return Array.from(value).length;
}

function renderPermissionReceipt(cell: TranscriptCell, width: number): string[] {
  if (cell.status !== 'resolved') return [];
  const denied = cell.detail?.startsWith('Denied') ?? false;
  const color = denied ? colors.error : resolveTuiDecisionColor('permission', true);
  const marker = denied ? GLYPH.failed : GLYPH.done;
  const title = cell.detail ?? `Resolved: ${cell.title ?? 'tool action'}`;
  const heading = truncateToWidth(
    `${chalk.bold.hex(color)(marker)} ${chalk.bold.hex(colors.text)(title)}`,
    Math.max(0, width),
    '',
  );
  return [heading];
}

function renderQuestionReceipt(cell: TranscriptCell, width: number): string[] {
  const contentWidth = Math.max(1, width - 2);
  const detail = cell.detail
    ? new Text(chalk.hex(colors.muted)(cell.detail), 0, 0)
        .render(contentWidth)
        .map((line) => truncateToWidth(`  ${line}`, Math.max(0, width), ''))
    : [];

  // Plan Review surfaces the frozen plan as readable Markdown so the terminal's
  // native scrollback owns reading it; the decision panel below stays compact.
  if (cell.contentFormat === 'markdown') {
    const resolved = cell.status === 'resolved';
    const marker = resolved ? GLYPH.done : GLYPH.waiting;
    const color = resolved ? colors.success : colors.signal;
    const heading = truncateToWidth(
      `${chalk.bold.hex(color)(marker)} ${chalk.bold.hex(colors.text)(cell.title ?? 'Plan Review')}`,
      Math.max(0, width),
      '',
    );
    const body = new Markdown(cell.content, 0, 0, markdownTheme, {
      color: (text) => chalk.hex(colors.text)(text),
    })
      .render(contentWidth)
      .map((line) => truncateToWidth(`  ${line}`, Math.max(0, width), ''));
    return [heading, ...body, ...detail];
  }

  const presentation =
    cell.status === 'resolved'
      ? { marker: GLYPH.done, title: cell.title ?? 'Answers sent', color: colors.success }
      : cell.status === 'pending'
        ? { marker: GLYPH.on, title: 'Sending answers…', color: colors.accent }
        : { marker: GLYPH.waiting, title: 'Answers so far', color: colors.signal };
  const heading = truncateToWidth(
    `${chalk.bold.hex(presentation.color)(presentation.marker)} ${chalk.bold.hex(colors.text)(presentation.title)}`,
    Math.max(0, width),
    '',
  );
  const content = new Text(chalk.hex(colors.text)(cell.content), 0, 0)
    .render(contentWidth)
    .map((line) => truncateToWidth(`  ${line}`, Math.max(0, width), ''));
  return [heading, ...content, ...detail];
}

export function resolveTuiDecisionColor(
  kind: 'permission' | 'question',
  resolved: boolean,
): string {
  if (resolved) return colors.success;
  return kind === 'permission' ? colors.warning : colors.signal;
}

function isConnectedExecution(cell: TranscriptCell, next: TranscriptCell | undefined): boolean {
  if (!next || !isExecutionCell(cell) || !isExecutionCell(next)) return false;
  if (cell.turnId && next.turnId) return cell.turnId === next.turnId;
  return !cell.turnId && !next.turnId;
}

function isExecutionCell(cell: TranscriptCell): boolean {
  return cell.kind === 'thinking' || cell.kind === 'todo' || cell.kind === 'tool';
}

function isReadToolCell(cell: TranscriptCell): boolean {
  if (cell.kind !== 'tool') return false;
  const title = cell.title?.trim().toLocaleLowerCase().replaceAll('-', '_');
  return (
    title === 'read' ||
    title === 'read_file' ||
    title === 'readfile' ||
    title === 'grep' ||
    title === 'search' ||
    title === 'glob' ||
    title === 'list' ||
    title === 'list_files'
  );
}

function groupNoun(cells: readonly TranscriptCell[]): string {
  const titles = new Set(
    cells
      .map((cell) => cell.title?.trim().toLocaleLowerCase().replaceAll('-', '_'))
      .filter((title): title is string => Boolean(title)),
  );
  if (readGroupCategories(titles).size > 1) return 'operations';
  if (titles.has('grep') || titles.has('search')) return 'searches';
  if (titles.has('glob') || titles.has('list') || titles.has('list_files')) return 'paths';
  return 'files';
}

function renderGroupAction(cells: readonly TranscriptCell[], running: boolean): string {
  const titles = new Set(
    cells
      .map((cell) => cell.title?.trim().toLocaleLowerCase().replaceAll('-', '_'))
      .filter((title): title is string => Boolean(title)),
  );
  if (readGroupCategories(titles).size > 1) return running ? 'Exploring' : 'Explored';
  if (titles.has('grep') || titles.has('search')) return running ? 'Searching' : 'Searched';
  if (titles.has('glob') || titles.has('list') || titles.has('list_files')) {
    return running ? 'Listing' : 'Listed';
  }
  return running ? 'Reading' : 'Read';
}

function readGroupCategories(titles: ReadonlySet<string>): Set<'read' | 'search' | 'list'> {
  const categories = new Set<'read' | 'search' | 'list'>();
  titles.forEach((title) => {
    if (title === 'grep' || title === 'search') categories.add('search');
    else if (title === 'glob' || title === 'list' || title === 'list_files') {
      categories.add('list');
    } else {
      categories.add('read');
    }
  });
  return categories;
}

function renderGroupedToolProgress(cell: TranscriptCell): string {
  const title = cell.title?.trim().toLocaleLowerCase().replaceAll('-', '_');
  if (title === 'grep' || title === 'search') return 'searching';
  if (title === 'glob' || title === 'list' || title === 'list_files') return 'listing';
  return 'reading';
}

function isSameExecutionTurn(left: TranscriptCell, right: TranscriptCell): boolean {
  if (left.turnId && right.turnId) return left.turnId === right.turnId;
  return !left.turnId && !right.turnId;
}

function isConnectedRenderUnit(
  unit: TranscriptRenderUnit,
  next: TranscriptRenderUnit | undefined,
): boolean {
  if (!next) return false;
  const last = unit.kind === 'read-group' ? unit.cells[unit.cells.length - 1] : unit.cell;
  const first = next.kind === 'read-group' ? next.cells[0] : next.cell;
  return Boolean(last && first && isConnectedExecution(last, first));
}

function isPendingSteerUnit(unit: TranscriptRenderUnit): boolean {
  return unit.kind === 'cell' && unit.cell.userPresentation === 'pending-steer';
}

function capitalize(value: string): string {
  return value ? `${value[0]?.toUpperCase() ?? ''}${value.slice(1)}` : value;
}

function formatToolAction(
  title: string | undefined,
  status: TranscriptCell['status'],
  content?: string,
): string {
  const normalized = normalizeToolName(title);
  const running = status === 'pending' || status === 'running';
  const definition = resolveTranscriptToolDefinition(normalized);
  if (definition) {
    if (definition.family === 'read' && isImageReadContent(content)) {
      return running ? 'Reading Image' : 'Read Image';
    }
    const action = running
      ? definition.runningAction
      : status === 'failed'
        ? (definition.attemptedAction ?? definition.completedAction)
        : definition.completedAction;
    const identity = formatTranscriptToolIdentity(normalized, definition);
    return identity ? `${action} ${identity}` : action;
  }
  return normalized.split('_').filter(Boolean).map(capitalize).join(' ');
}

const IMAGE_READ_EXTENSION = /\.(?:avif|bmp|gif|jpe?g|png|svg|webp)$/iu;

function isImageReadContent(content: string | undefined): boolean {
  if (!content) return false;
  let path = content.trim();
  if (path.startsWith('{')) {
    try {
      const input = JSON.parse(path) as { path?: unknown; file_path?: unknown };
      const candidate = input.path ?? input.file_path;
      if (typeof candidate !== 'string') return false;
      path = candidate;
    } catch {
      return false;
    }
  }
  return IMAGE_READ_EXTENSION.test(path.split(/[?#]/u, 1)[0] ?? '');
}

function formatBackgroundBashAction(status: TranscriptCell['status']): string {
  if (status === 'pending' || status === 'running') return 'Starting background task';
  return 'Started background task';
}

function formatThinkingDuration(cell: TranscriptCell): string {
  const durationMs =
    cell.durationMs ?? Math.max(0, Math.floor(cell.updatedAtMs - cell.createdAtMs));
  return durationMs >= 100 ? formatDuration(durationMs) : '';
}

function formatDuration(durationMs: number): string {
  const seconds = durationMs / 1_000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m${Math.round(seconds - minutes * 60)}s`;
}

function isPositiveFinite(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isNonNegativeFinite(value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value) && value >= 0;
}

function formatCompactTokenCount(value: number): string {
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  })
    .format(Math.round(value))
    .replace(/[KMBT]/g, (unit) => unit.toLowerCase());
}
