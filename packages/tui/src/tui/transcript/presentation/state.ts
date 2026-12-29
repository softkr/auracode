import {
  resolveTranscriptCellDisplayMode,
  type TranscriptCell,
  type TranscriptDisplayMode,
} from '../model.js';

export type TranscriptMainMode = 'compact' | 'detailed';

/** What a click chose for one step; `full` also shows the rows past the step limit. */
export type TranscriptStepChoice = 'closed' | 'open' | 'full';

export interface TranscriptDisplayModeResolver {
  readonly revision: number;
  resolveMainDisplayMode(cell: TranscriptCell): TranscriptDisplayMode;
  toggleMainMode?(): TranscriptMainMode;
  stepChoice?(cell: TranscriptCell): TranscriptStepChoice | undefined;
  setStepChoice?(cell: TranscriptCell, choice: TranscriptStepChoice): void;
}

export class TranscriptPresentationController implements TranscriptDisplayModeResolver {
  private mode: TranscriptMainMode = 'compact';
  private revisionValue = 0;
  private readonly stepChoices = new Map<string, TranscriptStepChoice>();

  get revision(): number {
    return this.revisionValue;
  }

  get mainMode(): TranscriptMainMode {
    return this.mode;
  }

  setMainMode(mode: TranscriptMainMode): TranscriptMainMode {
    if (this.mode === mode) return this.mode;
    this.mode = mode;
    this.stepChoices.clear();
    this.revisionValue += 1;
    return this.mode;
  }

  toggleMainMode(): TranscriptMainMode {
    return this.setMainMode(this.mode === 'compact' ? 'detailed' : 'compact');
  }

  stepChoice(cell: TranscriptCell): TranscriptStepChoice | undefined {
    return this.stepChoices.get(cell.id);
  }

  setStepChoice(cell: TranscriptCell, choice: TranscriptStepChoice): void {
    this.stepChoices.set(cell.id, choice);
    this.revisionValue += 1;
  }

  resolveMainDisplayMode(cell: TranscriptCell): TranscriptDisplayMode {
    const choice = this.stepChoices.get(cell.id);
    if (choice) return choice === 'closed' ? 'collapsed' : 'expanded';
    if (this.mode === 'detailed' && isExpandableCell(cell)) return 'expanded';
    if (cell.kind === 'tool') return 'collapsed';
    if (cell.kind === 'thinking') {
      return cell.status === 'pending' || cell.status === 'running' ? 'preview' : 'collapsed';
    }
    return resolveTranscriptCellDisplayMode(cell);
  }
}

function isExpandableCell(cell: TranscriptCell): boolean {
  return cell.kind === 'thinking' || cell.kind === 'tool' || cell.kind === 'diff';
}
