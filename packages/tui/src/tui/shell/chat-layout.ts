import {
  LAYOUT_NODE,
  ScrollView,
  type Terminal,
  type TuiMouseEvent,
  VStack,
} from '../engine/public.js';
import type { Component } from '../rendering/component.js';
import { stripAnsi, truncateToWidth, visibleWidth } from '../rendering/text.js';
import { tuiChalk as chalk, tuiColors as colors } from '../theme/runtime.js';
import { resolveTuiLayoutPolicy } from './layout-policy.js';

const OSC133_ZONE_PREFIX = /^(?:\x1b\]133;[ABC](?:\x07|\x1b\\))+/;

export type TuiSurface = 'welcome' | 'conversation';
export type TuiViewportPolicy = 'document' | 'fixed';

export interface TuiChatLayoutParts {
  surface: () => TuiSurface;
  welcome: Component;
  notice?: Component;
  transcript: Component;
  interaction: Component;
  activity: Component;
  goal?: Component;
  followUp: Component;
  tasks?: Component;
  composer: Component;
  status: Component;
  /** Single-pane fullscreen layout; terminals too small for it keep the plain one. */
  singlePane?: {
    readonly active: () => boolean;
    /** One row above the conversation, drawn at the full width. */
    readonly header: Component;
    /** Directly above the activity line and composer. */
    readonly changes: Component;
  };
}

interface HeightAwareComponent extends Component {
  renderViewport(width: number, height: number): string[];
}

/** A status line that can leave out what the welcome above it already says. */
interface StatusComponent extends Component {
  renderViewport(width: number, height: number, belowWelcome?: boolean): string[];
}

/** Lines the rows below the prompt up with the draft, which stands after the prompt mark. */
const DOCK_INDENT = 2;

interface ActiveAwareComponent extends Component {
  isActive(): boolean;
}

/** A transcript whose leading rows can be marked final for native scrollback. */
interface StableRowsAwareComponent extends Component {
  getStableRowCount(): number;
  /** Whether leading final rows were dropped; the welcome above them is then gone too. */
  isTrimmed?(): boolean;
  takeDiscardedRows?(): number;
}

/** A welcome that renders a static banner and a separate live notice above a conversation. */
interface PreludeAwareComponent extends Component {
  renderPrelude(width: number): string[];
  renderPreludeNotice(width: number): string[];
}

/** A status line that lets the activity line stand in for it while a run is live. */
interface RunCompanionAwareComponent extends Component {
  renderRunCompanion(width: number): string | undefined;
}

interface MouseAwareComponent extends Component {
  handleMouse(event: TuiMouseEvent): boolean;
}

export class TuiChatLayout implements Component {
  private viewportLayoutKey: string | undefined;
  /** Rows above the transcript in the latest regular conversation frame. */
  private documentPreludeRows = 0;
  private discardedRows = 0;

  takeDiscardedRows(): number {
    const rows = this.discardedRows;
    this.discardedRows = 0;
    return rows;
  }

  getViewportLayoutKey(): string | undefined {
    return this.viewportLayoutKey;
  }
  readonly fullscreenLayoutRoot: Component;
  private readonly fullscreenBodyViewport: ScrollView;
  private pendingFullscreenFrame:
    | { readonly width: number; readonly frame: FullscreenChatFrame }
    | undefined;
  private fullscreenFooterFrame:
    | { readonly width: number; readonly frame: FullscreenChatFrame }
    | undefined;
  private fullscreenBodyMouseTarget: Component | undefined;
  private fullscreenBodyHorizontalPadding = 0;
  private fullscreenBodyMouseRange: ChatFrameRange | undefined;
  private fullscreenTranscriptStart = 0;
  private fullscreenBodyRows = 0;
  /** Body row of a step that is about to change height. */
  private toggledRow: number | undefined;

  constructor(
    private readonly terminal: Terminal,
    private readonly parts: TuiChatLayoutParts,
    private readonly viewport: () => TuiViewportPolicy = () => 'document',
  ) {
    const body: MouseAwareComponent = {
      render: (width) => this.renderFullscreenBody(width),
      handleMouse: (event) => this.handleFullscreenBodyMouse(event),
      invalidate: () => {
        this.pendingFullscreenFrame = undefined;
        this.fullscreenBodyMouseTarget = undefined;
        this.fullscreenBodyMouseRange = undefined;
      },
    };
    const goalSection = this.createFullscreenFooterSection(0);
    const followUpSection = this.createFullscreenFooterSection(1);
    const tasksSection = this.createFullscreenFooterSection(2);
    const changesSection = this.createFullscreenFooterSection(3, this.parts.singlePane?.changes);
    const activitySection = this.createFullscreenFooterSection(4);
    const composerSection = this.createFullscreenFooterSection(5);
    const statusSection = this.createFullscreenFooterSection(6);
    const footerLayout = new VStack([
      {
        component: goalSection,
        basis: 'auto',
        shrink: 1,
        minSize: 0,
      },
      {
        component: followUpSection,
        basis: 'auto',
        shrink: 1,
        minSize: 0,
      },
      {
        component: tasksSection,
        basis: 'auto',
        shrink: 1,
        minSize: 0,
      },
      {
        component: changesSection,
        basis: 'auto',
        shrink: 1,
        minSize: 0,
      },
      {
        component: activitySection,
        basis: 'auto',
        shrink: 1,
        minSize: 0,
      },
      {
        component: composerSection,
        basis: 'auto',
        shrink: 1,
        minSize: isActiveAwareComponent(this.parts.interaction) ? 1 : 0,
        visible: () => !this.isActiveInteraction(),
      },
      {
        component: statusSection,
        basis: 'auto',
        shrink: 1,
        minSize: 1,
        visible: () => !this.isSinglePane() || this.parts.status.render(1).length > 0,
      },
    ]);
    const footer = {
      render: (width: number) => this.renderFullscreenFooter(width),
      invalidate: () => {
        this.pendingFullscreenFrame = undefined;
        this.fullscreenFooterFrame = undefined;
      },
      [LAYOUT_NODE]: () => footerLayout[LAYOUT_NODE](),
    };
    this.fullscreenBodyViewport = new ScrollView(body, {
      follow: 'end',
      primary: true,
      overscroll: 'contain',
      scrollbar: 'always',
      scrollbarGutter: 3,
    });
    const header = this.parts.singlePane?.header;
    this.fullscreenLayoutRoot = new VStack([
      ...(header
        ? [{ component: header, basis: 1, shrink: 0, visible: () => this.isSinglePane() }]
        : []),
      {
        component: this.fullscreenBodyViewport,
        basis: 0,
        grow: 1,
        shrink: 1,
        minSize: 1,
      },
      { component: footer, basis: 'auto', shrink: 1, minSize: 1 },
    ]);
  }

  followBottom(): void {
    if (this.fullscreenBodyViewport.isFollowingEnd) {
      this.fullscreenBodyViewport.scrollToEnd();
    }
  }

  forceFollowBottom(): void {
    this.fullscreenBodyViewport.scrollToEnd();
  }

  /** The next frame keeps this transcript row in place and shows what opens below it. */
  anchorToggledStep(transcriptRow: number): void {
    this.toggledRow = this.fullscreenTranscriptStart + transcriptRow;
  }

  private settleToggledStep(bodyRows: number): void {
    const row = this.toggledRow;
    const opened = bodyRows - this.fullscreenBodyRows;
    this.fullscreenBodyRows = bodyRows;
    if (row === undefined) return;
    this.toggledRow = undefined;
    const viewport = this.fullscreenBodyViewport;
    const { scrollTop, viewportHeight } = viewport;
    const topShowingStep = Math.min(row, row + 1 + opened - viewportHeight);
    // Scroll limits must know the new height; the layout pass repeats this call itself.
    viewport.updateLayout(bodyRows, viewportHeight, () => undefined);
    viewport.scrollTo(opened > 0 ? Math.max(scrollTop, topShowingStep) : scrollTop);
  }

  private isSinglePane(): boolean {
    return this.viewport() === 'fixed' && this.parts.singlePane?.active() === true;
  }

  /** Terminal rows left for the conversation and footer. */
  private frameRows(): number {
    return (this.terminal.rows || 24) - (this.isSinglePane() ? 1 : 0);
  }

  invalidate(): void {
    this.parts.welcome.invalidate();
    this.parts.notice?.invalidate();
    this.parts.transcript.invalidate();
    this.parts.interaction.invalidate();
    this.parts.activity.invalidate();
    this.parts.goal?.invalidate();
    this.parts.followUp.invalidate();
    this.parts.tasks?.invalidate();
    this.parts.composer.invalidate();
    this.parts.status.invalidate();
    this.pendingFullscreenFrame = undefined;
    this.fullscreenFooterFrame = undefined;
    this.fullscreenBodyMouseTarget = undefined;
    this.fullscreenBodyMouseRange = undefined;
  }

  getSurface(): TuiSurface {
    return this.parts.surface();
  }

  render(width: number): string[] {
    const frame = resolveChatFrame(width, this.terminal.rows);
    const surface = this.getSurface();
    const renderPart = (component: Component): readonly string[] =>
      insetLines(component.render(frame.contentWidth), frame.horizontalPadding);
    // Match Pi's editorContainer replacement: the mounted selector owns visibility even when a
    // transition frame is empty; rendered row count is only a fallback for legacy components.
    const interactionMounted = isActiveAwareComponent(this.parts.interaction)
      ? this.parts.interaction.isActive()
      : undefined;
    const viewportInteractionActive =
      isHeightAwareComponent(this.parts.interaction) && interactionMounted === true;
    const fullInteraction =
      interactionMounted === false || viewportInteractionActive
        ? []
        : renderPart(this.parts.interaction);
    const interactionActive = interactionMounted ?? fullInteraction.length > 0;
    const dockFrame = resolveDockFrame(frame);
    const run = this.parts.activity.render(dockFrame.contentWidth);
    const activity = insetLines(run, dockFrame.horizontalPadding);
    const composerRows = interactionActive ? [] : renderPart(this.parts.composer);
    const followUp = interactionActive ? [] : renderPart(this.parts.followUp);
    const goal = !interactionActive && this.parts.goal ? renderPart(this.parts.goal) : [];
    const notice = surface === 'welcome' && this.parts.notice ? renderPart(this.parts.notice) : [];
    const status = this.renderStatus(
      dockFrame,
      activity.length +
        composerRows.length +
        followUp.length +
        goal.length +
        notice.length +
        (interactionActive
          ? Math.max(
              'fullscreenViewport' in this.parts.interaction &&
                this.parts.interaction.fullscreenViewport === true
                ? 4
                : 1,
              fullInteraction.length,
            )
          : 0) +
        2,
      surface === 'welcome' && !interactionActive && this.viewport() === 'document',
    );
    const dock = this.dockRunLine(dockFrame, run, status);
    const interaction =
      interactionActive && isHeightAwareComponent(this.parts.interaction)
        ? insetLines(
            this.parts.interaction.renderViewport(
              frame.contentWidth,
              Math.max(
                1,
                (this.terminal.rows || 24) -
                  dock.length -
                  (surface === 'conversation' ? 2 : 0),
              ),
            ),
            frame.horizontalPadding,
          )
        : fullInteraction;
    const tasks = interactionActive
      ? []
      : this.renderTasks(
          frame,
          goal.length + followUp.length + composerRows.length + dock.length,
          surface === 'conversation' ? 2 : Math.max(1, notice.length + 1),
        );
    // Lists above the prompt keep clear of its rule.
    const crowded = notice.length + goal.length + followUp.length + tasks.length > 0;
    const composer = crowded && composerRows.length > 0 ? ['', ...composerRows] : composerRows;
    // Activity/transcript updates may preserve host scrolling. Every transient
    // section participates here so new controls cannot silently leave blank rows.
    const viewportLayout = [
      surface, interactionActive, interaction.length, composer.length, followUp.length,
      goal.length, notice.length, tasks.length, dock.length - activity.length,
    ];
    if (surface === 'welcome') {
      if (interactionActive) {
        this.viewportLayoutKey = JSON.stringify([...viewportLayout, 0]);
        return this.fitDocumentFrame(
          this.viewport() === 'fixed'
            ? [interaction, composer, dock]
            : [interaction, goal, followUp, tasks, composer, dock],
        );
      }
      const tailEntries = [
        ...(notice.length > 0 ? [notice] : []),
        goal,
        followUp,
        tasks,
        composer,
        dock,
      ];
      const tailRows = tailEntries.reduce((total, lines) => total + lines.length, 0);
      const availableWelcomeRows = Math.max(1, this.terminal.rows - tailRows);
      const welcome =
        this.viewport() === 'fixed' && isHeightAwareComponent(this.parts.welcome)
          ? insetLines(
              this.parts.welcome.renderViewport(frame.contentWidth, availableWelcomeRows),
              frame.horizontalPadding,
            )
          : renderPart(this.parts.welcome);
      this.viewportLayoutKey = JSON.stringify([...viewportLayout, welcome.length]);
      return this.fitDocumentFrame([welcome, ...tailEntries]);
    }

    if (this.viewport() === 'document') {
      return this.renderDocumentConversation(frame, viewportLayout, [
        interaction,
        goal,
        followUp,
        tasks,
        composer,
        dock,
      ]);
    }
    const footerEntries =
      interactionActive && this.viewport() === 'fixed'
        ? [interaction, composer, dock]
        : [interaction, goal, followUp, tasks, composer, dock];
    const transcript = renderPart(this.parts.transcript);
    const welcome = renderPart(this.parts.welcome);
    this.viewportLayoutKey = JSON.stringify([...viewportLayout, welcome.length]);
    const prelude = joinWelcomeAndTranscript(welcome, transcript);
    const bodyEntries = [prelude, transcript.length > 0 ? [''] : []];
    return this.fitDocumentFrame([...bodyEntries, ...footerEntries]);
  }

  /**
   * Regular mode writes rows that scroll off the screen into native terminal
   * scrollback, which cannot be edited afterward. Only final rows may get there:
   * the static welcome banner and transcript rows that later updates cannot
   * change. Rows that may still change stay within the screen above the footer;
   * when they do not fit, the screen shows their latest rows and a one-line
   * notice, and the hidden rows enter history once they are final.
   */
  private renderDocumentConversation(
    frame: ChatFrameLayout,
    viewportLayout: readonly unknown[],
    footerSections: readonly (readonly string[])[],
  ): string[] {
    const insetPart = (lines: readonly string[]) => insetLines(lines, frame.horizontalPadding);
    const welcomePart = this.parts.welcome;
    const welcome = isPreludeAwareComponent(welcomePart)
      ? insetPart(welcomePart.renderPrelude(frame.contentWidth))
      : insetPart(welcomePart.render(frame.contentWidth));
    const accountNotice = isPreludeAwareComponent(welcomePart)
      ? insetPart(welcomePart.renderPreludeNotice(frame.contentWidth))
      : [];
    const transcriptPart = this.parts.transcript;
    const transcript = insetPart(transcriptPart.render(frame.contentWidth));
    const stableAware = isStableRowsAwareComponent(transcriptPart);
    const transcriptFinalRows = stableAware
      ? Math.max(0, Math.min(transcript.length, transcriptPart.getStableRowCount()))
      : transcript.length;
    // Once the transcript drops final rows, the banner above them is long in history.
    const trimmed = stableAware && transcriptPart.isTrimmed?.() === true;
    const transcriptDiscarded = stableAware ? (transcriptPart.takeDiscardedRows?.() ?? 0) : 0;
    if (transcriptDiscarded > 0) {
      this.discardedRows += transcriptDiscarded + (trimmed ? this.documentPreludeRows : 0);
    }
    const shownWelcome = trimmed ? [] : welcome;
    this.viewportLayoutKey = JSON.stringify([
      ...viewportLayout,
      shownWelcome.length,
      accountNotice.length,
    ]);
    const prelude = joinWelcomeAndTranscript(shownWelcome, transcript);
    this.documentPreludeRows = prelude.length - transcript.length;
    const body = [...prelude, ...(transcript.length > 0 ? [''] : [])];
    const finalRows = prelude.length - transcript.length + transcriptFinalRows;
    const [interaction = [], ...afterInteraction] = footerSections;
    const footer = [...interaction, ...accountNotice, ...afterInteraction.flat()];
    const liveBudget = Math.max(0, (this.terminal.rows || 24) - footer.length);
    let live = body.slice(finalRows);
    if (live.length > liveBudget) {
      const shown = Math.max(0, liveBudget - 1);
      const hidden = live.length - shown;
      live = [
        ...(liveBudget > 0
          ? insetPart([renderHeldRowsNotice(hidden, frame.contentWidth, this.heldRowsHint())])
          : []),
        ...live.slice(live.length - shown),
      ];
    }
    return [...body.slice(0, finalRows), ...live, ...footer];
  }

  private heldRowsHint(): string | undefined {
    const interaction = this.parts.interaction;
    return 'heldRowsHint' in interaction && typeof interaction.heldRowsHint === 'function'
      ? (interaction.heldRowsHint() as string | undefined)
      : undefined;
  }

  private renderFullscreenBody(width: number): string[] {
    const frame = this.resolveFullscreenFrame(width);
    this.pendingFullscreenFrame = undefined;
    this.fullscreenBodyMouseTarget = frame.bodyMouseTarget;
    this.fullscreenBodyHorizontalPadding = frame.horizontalPadding;
    this.fullscreenBodyMouseRange = frame.bodyMouseRange;
    this.fullscreenTranscriptStart = frame.bodyMouseRange?.start ?? 0;
    this.settleToggledStep(frame.body.length);
    return [...frame.body];
  }

  private handleFullscreenBodyMouse(event: TuiMouseEvent): boolean {
    const target = this.fullscreenBodyMouseTarget;
    const range = this.fullscreenBodyMouseRange;
    if (!target || !range || !isMouseAwareComponent(target)) return false;
    if (event.y < range.start || event.y >= range.end) return false;
    return target.handleMouse({
      ...event,
      x: Math.max(0, event.x - this.fullscreenBodyHorizontalPadding),
      y: event.y - range.start,
    });
  }

  private createFullscreenFooterSection(index: number, mouseTarget?: Component): Component {
    return {
      ...(mouseTarget && isMouseAwareComponent(mouseTarget)
        ? { handleMouse: (event: TuiMouseEvent) => mouseTarget.handleMouse(event) }
        : {}),
      render: (width) => {
        const frame =
          this.fullscreenFooterFrame?.width === width
            ? this.fullscreenFooterFrame.frame
            : this.resolveFullscreenFrame(width);
        return [...(frame.footerSections[index] ?? [])];
      },
      invalidate: () => {
        this.pendingFullscreenFrame = undefined;
        this.fullscreenFooterFrame = undefined;
      },
    };
  }

  private resolveFullscreenFrame(width: number): FullscreenChatFrame {
    const pending = this.pendingFullscreenFrame;
    if (pending?.width === width) return pending.frame;
    const footerFrame = this.fullscreenFooterFrame;
    if (footerFrame?.width === width) return footerFrame.frame;
    const frame = this.composeFullscreenFrame(width);
    this.pendingFullscreenFrame = { width, frame };
    this.fullscreenFooterFrame = { width, frame };
    return frame;
  }

  private renderFullscreenFooter(width: number): string[] {
    const frame = this.composeFullscreenFrame(width);
    this.pendingFullscreenFrame = { width, frame };
    this.fullscreenFooterFrame = { width, frame };
    return frame.footerSections.flatMap((section) => section);
  }

  private isActiveInteraction(): boolean {
    return isActiveAwareComponent(this.parts.interaction) && this.parts.interaction.isActive();
  }

  private composeFullscreenFrame(width: number): FullscreenChatFrame {
    const frame = resolveChatFrame(width, this.terminal.rows);
    const surface = this.getSurface();
    const renderPart = (component: Component): string[] => [
      ...insetLines(component.render(frame.contentWidth), frame.horizontalPadding),
    ];
    const activity = renderPart(this.parts.activity);
    const interactionMounted = isActiveAwareComponent(this.parts.interaction)
      ? this.parts.interaction.isActive()
      : undefined;
    const viewportInteraction =
      isHeightAwareComponent(this.parts.interaction) &&
      'fullscreenViewport' in this.parts.interaction &&
      this.parts.interaction.fullscreenViewport === true
        ? this.parts.interaction
        : undefined;
    const fullInteraction =
      interactionMounted === false || viewportInteraction ? [] : renderPart(this.parts.interaction);
    const interactionActive = interactionMounted ?? fullInteraction.length > 0;
    if (interactionActive) {
      const status = this.renderStatus(
        frame,
        // Keep search, selection, preview/error and actions ahead of custom status blocks.
        activity.length + (viewportInteraction ? 4 : Math.max(1, fullInteraction.length)),
      );
      const interaction = viewportInteraction
        ? insetLines(
            viewportInteraction.renderViewport(
              frame.contentWidth,
              Math.max(1, this.frameRows() - activity.length - status.length),
            ),
            frame.horizontalPadding,
          )
        : fullInteraction;
      const welcome = this.renderConversationWelcome(renderPart);
      const transcript = renderPart(this.parts.transcript);
      const welcomeAndTranscript = joinWelcomeAndTranscript(welcome, transcript);
      const prelude = [
        ...this.paneTopGap(),
        ...welcomeAndTranscript,
        ...(transcript.length > 0 && interaction.length > 0 ? [''] : []),
      ];
      return {
        body: [...prelude, ...interaction],
        footerSections: [[], [], [], [], activity, [], status],
        bodyMouseTarget: this.parts.interaction,
        bodyMouseRange: { start: prelude.length, end: prelude.length + interaction.length },
        horizontalPadding: frame.horizontalPadding,
      };
    }

    const goal = this.parts.goal ? renderPart(this.parts.goal) : [];
    const followUp = renderPart(this.parts.followUp);
    const composer = renderPart(this.parts.composer);
    const notice = surface === 'welcome' && this.parts.notice ? renderPart(this.parts.notice) : [];
    const changes =
      surface === 'conversation' && this.isSinglePane() && this.parts.singlePane
        ? renderPart(this.parts.singlePane.changes)
        : [];
    const inputRows =
      goal.length + followUp.length + changes.length + activity.length + composer.length;
    const status = this.renderStatus(frame, inputRows + notice.length + 1);
    const tasks = this.renderTasks(
      frame,
      inputRows + status.length,
      surface === 'conversation' ? 1 : Math.max(1, notice.length + 1),
    );
    if (surface === 'welcome') {
      const availableRows = Math.max(
        1,
        this.frameRows() - inputRows - tasks.length - status.length,
      );
      const welcome = isHeightAwareComponent(this.parts.welcome)
        ? insetLines(
            this.parts.welcome.renderViewport(frame.contentWidth, availableRows),
            frame.horizontalPadding,
          )
        : renderPart(this.parts.welcome);
      return {
        body: [...welcome, ...notice],
        footerSections: [goal, followUp, tasks, changes, activity, composer, status],
        horizontalPadding: frame.horizontalPadding,
      };
    }

    const welcome = this.renderConversationWelcome(renderPart);
    const transcript = renderPart(this.parts.transcript);
    const prelude = [...this.paneTopGap(), ...joinWelcomeAndTranscript(welcome, transcript)];
    return {
      body: [...prelude, ...(transcript.length > 0 ? [''] : [])],
      footerSections: [goal, followUp, tasks, changes, activity, composer, status],
      ...(this.isSinglePane()
        ? {
            bodyMouseTarget: this.parts.transcript,
            bodyMouseRange: {
              start: prelude.length - transcript.length,
              end: prelude.length,
            },
          }
        : {}),
      horizontalPadding: frame.horizontalPadding,
    };
  }

  /** The single pane names the workspace in its header, so only account notices stay on top. */
  private renderConversationWelcome(renderPart: (component: Component) => string[]): string[] {
    const { welcome } = this.parts;
    if (!this.isSinglePane() || !isPreludeAwareComponent(welcome)) return renderPart(welcome);
    return renderPart({
      render: (width) => welcome.renderPreludeNotice(width),
      invalidate: () => undefined,
    });
  }

  /** Blank row between the header and the first message. */
  private paneTopGap(): string[] {
    return this.isSinglePane() ? [''] : [];
  }

  private renderStatus(
    frame: ChatFrameLayout,
    reservedRows: number,
    belowWelcome = false,
  ): string[] {
    const status = this.parts.status;
    const lines = isStatusComponent(status)
      ? status.renderViewport(
          frame.contentWidth,
          Math.max(0, this.frameRows() - reservedRows),
          belowWelcome,
        )
      : status.render(frame.contentWidth);
    return [...insetLines(lines, frame.horizontalPadding)];
  }

  /**
   * The rows below the prompt. While a run is live its own line takes the place of the status
   * line, so nothing above the prompt moves when the run starts or ends.
   */
  private dockRunLine(
    frame: ChatFrameLayout,
    run: readonly string[],
    status: readonly string[],
  ): readonly string[] {
    const [line, ...more] = run;
    if (line === undefined) return status;
    const { status: part } = this.parts;
    const lineWidth = visibleWidth(line);
    const companion = isRunCompanionAwareComponent(part)
      ? part.renderRunCompanion(Math.max(0, frame.contentWidth - lineWidth - 3))
      : undefined;
    if (companion === undefined) {
      return ['', ...insetLines(run, frame.horizontalPadding), ...status.slice(1)];
    }
    const gap = Math.max(0, frame.contentWidth - lineWidth - visibleWidth(companion));
    const joined = `${line}${companion ? `${' '.repeat(gap)}${companion}` : ''}`;
    return ['', ...insetLines([joined, ...more], frame.horizontalPadding)];
  }

  private renderTasks(
    frame: ChatFrameLayout,
    reservedRows: number,
    minimumBodyRows: number,
  ): string[] {
    const tasks = this.parts.tasks;
    if (!tasks) return [];
    const lines =
      this.viewport() === 'fixed' && isHeightAwareComponent(tasks)
        ? tasks.renderViewport(
            frame.contentWidth,
            Math.max(0, this.frameRows() - reservedRows - minimumBodyRows),
          )
        : tasks.render(frame.contentWidth);
    return [...insetLines(lines, frame.horizontalPadding)];
  }

  private fitDocumentFrame(entries: readonly (readonly string[])[]): string[] {
    const lines = entries.flatMap((sectionLines) => sectionLines);
    const maxRows =
      this.viewport() === 'fixed'
        ? Math.max(1, this.terminal.rows || 24)
        : Number.POSITIVE_INFINITY;
    const trimmedRows = Math.max(0, lines.length - maxRows);
    return trimmedRows > 0 ? lines.slice(trimmedRows) : lines;
  }
}

interface ChatFrameRange {
  readonly start: number;
  readonly end: number;
}

interface FullscreenChatFrame {
  readonly body: readonly string[];
  readonly footerSections: readonly (readonly string[])[];
  readonly bodyMouseTarget?: Component;
  readonly bodyMouseRange?: ChatFrameRange;
  readonly horizontalPadding: number;
}

interface ChatFrameLayout {
  readonly contentWidth: number;
  readonly horizontalPadding: number;
}

function isHeightAwareComponent(component: Component): component is HeightAwareComponent {
  return 'renderViewport' in component && typeof component.renderViewport === 'function';
}

function isStatusComponent(component: Component): component is StatusComponent {
  return isHeightAwareComponent(component);
}

function isActiveAwareComponent(component: Component): component is ActiveAwareComponent {
  return 'isActive' in component && typeof component.isActive === 'function';
}

function isRunCompanionAwareComponent(
  component: Component,
): component is RunCompanionAwareComponent {
  return 'renderRunCompanion' in component && typeof component.renderRunCompanion === 'function';
}

function isMouseAwareComponent(component: Component): component is MouseAwareComponent {
  return 'handleMouse' in component && typeof component.handleMouse === 'function';
}

function joinWelcomeAndTranscript(
  welcome: readonly string[],
  transcript: readonly string[],
): string[] {
  if (welcome.length === 0) return [...transcript];
  if (transcript.length === 0) return [...welcome];

  const compactWelcome = [...welcome];
  while (compactWelcome.length > 0 && isVisuallyBlank(compactWelcome.at(-1) ?? '')) {
    compactWelcome.pop();
  }
  return [...compactWelcome, ...(isVisuallyBlank(transcript[0] ?? '') ? [] : ['']), ...transcript];
}

function renderHeldRowsNotice(hiddenRows: number, width: number, hint?: string): string {
  const noun = hiddenRows === 1 ? 'line' : 'lines';
  // Singular form is exactly 37 columns. A ~21-column pane then fails the
  // regular-mode differential redraw guard (37 > 21) and stops the TUI.
  // The current interaction may name a way to read the held rows instead.
  return truncateToWidth(
    chalk.hex(colors.muted)(`↑ ${hiddenRows} more ${noun} above · ${hint ?? 'still updating'}`),
    Math.max(0, width),
    '…',
  );
}

function isStableRowsAwareComponent(
  component: Component,
): component is StableRowsAwareComponent {
  return 'getStableRowCount' in component && typeof component.getStableRowCount === 'function';
}

function isPreludeAwareComponent(component: Component): component is PreludeAwareComponent {
  return (
    'renderPrelude' in component &&
    typeof component.renderPrelude === 'function' &&
    'renderPreludeNotice' in component &&
    typeof component.renderPreludeNotice === 'function'
  );
}

function isVisuallyBlank(line: string): boolean {
  return stripAnsi(line).trim().length === 0;
}

function resolveChatFrame(width: number, rows: number): ChatFrameLayout {
  const policy = resolveTuiLayoutPolicy(width, rows || 24);
  const horizontalPadding = Math.min(
    policy.horizontalPadding,
    Math.max(0, Math.floor((policy.columns - 1) / 2)),
  );
  return {
    contentWidth: Math.max(1, policy.columns - horizontalPadding * 2),
    horizontalPadding,
  };
}

/** Narrow terminals have no column to spare, so their rows keep the full width. */
function resolveDockFrame(frame: ChatFrameLayout): ChatFrameLayout {
  if (frame.horizontalPadding === 0) return frame;
  return {
    contentWidth: Math.max(1, frame.contentWidth - DOCK_INDENT),
    horizontalPadding: frame.horizontalPadding + DOCK_INDENT,
  };
}

function insetLines(lines: readonly string[], horizontalPadding: number): readonly string[] {
  if (horizontalPadding === 0) return lines;
  const prefix = ' '.repeat(horizontalPadding);
  return lines.map((line) => {
    if (line.length === 0) return line;
    const semanticPrefix = line.match(OSC133_ZONE_PREFIX)?.[0];
    return semanticPrefix
      ? `${semanticPrefix}${prefix}${line.slice(semanticPrefix.length)}`
      : `${prefix}${line}`;
  });
}
