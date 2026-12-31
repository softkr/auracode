/**
 * What a finished program shows under its row. The runtime writes its result for the model: notes
 * that carry call ids and codes, then the tool's result in an envelope. The rows above already name
 * the calls that failed, so the short view keeps only the text. The detailed view shows it all.
 */

/** Notes the rows of the calls themselves already say. */
const REPEATED_NOTES: readonly RegExp[] = [
  /^PTC child \S+ \(\S+\) finished with [\w-]+; do not assume its side effect completed\..*\n?/gmu,
  /^PTC child \S+ \(\S+\) failed with \w+(?:; tool message: "(?:[^"\\]|\\.)*")?\.\n?/gmu,
  /^PTC child \S+ approval was [\w-]+; that call did not run and the program continued\.\n?/gmu,
];

const SHORTENED_NOTES: readonly (readonly [RegExp, string])[] = [
  [/^PTC Bash child \S+ completed with exit code (-?\d+)\.$/gmu, 'Exit code $1'],
  [/^PTC child (\S+) \(\S+\) /gmu, '$1 '],
  [/^PTC child \S+ /gmu, 'One call '],
];

const DENIED_CALL = /^Permission denied by user\b/u;

/** `failedCallsShown`: rows for the failed calls are on screen, so their notes can go. */
export function compactProgramOutput(detail: string, failedCallsShown: boolean): string {
  const consoleEnd = detail.lastIndexOf('</ptc_console>');
  const printed = detail.slice(0, Math.max(0, consoleEnd));
  let value = detail.slice(printed.length);
  if (failedCallsShown) for (const note of REPEATED_NOTES) value = value.replace(note, '');
  for (const [note, text] of SHORTENED_NOTES) value = value.replace(note, text);
  value = value.replace(/^([{[].*)(\n?)/gmu, (whole, line: string, end: string) => {
    const text = unwrapToolResult(line);
    if (text === undefined) return whole;
    return failedCallsShown && DENIED_CALL.test(text) ? '' : `${text}${end}`;
  });
  return `${printed}${value}`;
}

/** The text of a tool result a program returned as it got it; nothing for any other value. */
function unwrapToolResult(line: string): string | undefined {
  try {
    const value: unknown = JSON.parse(line);
    const results: readonly unknown[] = Array.isArray(value) ? value : [value];
    if (results.length === 0) return undefined;
    const texts = results.map(toolResultText);
    return texts.every((text) => text !== undefined) ? texts.join('\n') : undefined;
  } catch {
    // Shortened by the payload budget: the output comes third, so its beginning is there.
    const cut = /^\{"status":"\w+","isError":(?:true|false),"output":"((?:[^"\\]|\\.)*)/u.exec(
      line,
    )?.[1];
    if (!cut) return undefined;
    try {
      return JSON.parse(`"${cut.replace(/\\u[\da-f]{0,3}$/iu, '')}"`) as string;
    } catch {
      return undefined;
    }
  }
}

function toolResultText(value: unknown): string | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const { status, isError, output, error } = value as Readonly<Record<string, unknown>>;
  if (typeof status !== 'string' || typeof isError !== 'boolean') return undefined;
  const message =
    error && typeof error === 'object' ? (error as { message?: unknown }).message : undefined;
  if (typeof output === 'string' && output.trim()) return output.replace(/\n+$/u, '');
  if (typeof message === 'string') return message;
  return typeof output === 'string' ? '' : undefined;
}
