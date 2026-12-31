/**
 * The words for keys that work the same everywhere. A panel names only what is its own
 * (`Enter apply`) and takes the rest from here, so one key never goes by two names.
 */
export const KEY_HINT = {
  select: '↑↓ select',
  scroll: '↑↓ scroll',
  page: 'PgUp/PgDn page',
  search: 'type to search',
  confirm: 'Enter confirm',
  /** Leaves the panel; nothing was pending. */
  close: 'Esc close',
  /** Returns to the step or panel before this one. */
  back: 'Esc back',
  /** Drops something the user had started. */
  cancel: 'Esc cancel',
  stop: 'Ctrl+C stop',
} as const;

/** Joins the hints that apply right now; rendering turns the separators into gaps. */
export function keyHints(...hints: readonly (string | false | undefined)[]): string {
  return hints.filter(Boolean).join(' · ');
}
