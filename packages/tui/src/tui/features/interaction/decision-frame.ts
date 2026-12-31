import {
  panelContentWidth,
  renderPanelFrame,
  renderPanelRow,
  type TuiPanelTone,
} from '../../widgets/panel-frame.js';

export type TuiDecisionTone = TuiPanelTone;

export interface TuiQuestionnaireFrame {
  readonly title: string;
  readonly meta?: string;
  readonly navigation?: readonly string[];
  readonly body: readonly string[];
  readonly footer?: string;
}

/** Too short for a panel: only the rows that decide something, still at the draft column. */
export function renderDecisionRows(lines: readonly string[], width: number): string[] {
  return width <= 0 ? [] : lines.map((line) => renderPanelRow(line, width));
}

export function questionnaireFrameContentWidth(width: number): number {
  return panelContentWidth(width);
}

export function renderQuestionnaireFrame(
  frame: TuiQuestionnaireFrame,
  width: number,
  tone: TuiDecisionTone,
  options: { readonly dense?: boolean } = {},
): string[] {
  return renderPanelFrame(
    {
      ...frame,
      body: [...(frame.navigation ?? []), ...frame.body],
    },
    width,
    undefined,
    tone,
    options,
  );
}
