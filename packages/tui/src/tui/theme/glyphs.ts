/** One meaning per sign, wherever it appears. */
export const GLYPH = {
  /** The row the keys act on. */
  focus: '›',
  /** In use or switched on. */
  on: '●',
  /** Not in use or switched off. */
  off: '○',
  done: '✓',
  failed: '×',
  /** Waits for the user. */
  waiting: '◆',
  goal: '◎',
} as const;
