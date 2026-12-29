/** Most starts are done before this; saying so earlier would only make the screen flicker. */
const STARTUP_STATUS_DELAY_MS = 1_200;

export interface TuiStartupStatus {
  stop(): void;
}

/** Says that the server is still starting, once the wait is long enough to wonder about. */
export function startTuiStartupStatus(
  render: (status: string | undefined) => void,
): TuiStartupStatus {
  let shown = false;
  const notify = (status: string | undefined) => {
    try {
      render(status);
    } catch {
      // Startup feedback must never affect Runtime or TUI initialization.
    }
  };
  const timer = setTimeout(() => {
    shown = true;
    notify('Starting server…');
  }, STARTUP_STATUS_DELAY_MS);
  timer.unref?.();

  return {
    stop() {
      clearTimeout(timer);
      if (shown) notify(undefined);
      shown = false;
    },
  };
}
