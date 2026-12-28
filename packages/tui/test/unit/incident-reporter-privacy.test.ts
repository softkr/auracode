import { randomUUID } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createTuiIncidentReporter,
  resolveTuiIncidentDirectory,
} from '../../src/observability/incident-reporter.js';
import type {
  TuiIncidentCapture,
  TuiIncidentReporter,
} from '../../src/observability/incident-reporter.js';

const privateText = 'Unannounced acquisition of Example Company /home/private/client-plan.txt';
const directories: string[] = [];
const reporters: TuiIncidentReporter[] = [];
afterEach(() => {
  vi.unstubAllGlobals();
  for (const reporter of reporters.splice(0)) reporter.completeRun();
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

function temporaryDirectory() {
  const dataDir = mkdtempSync(join(tmpdir(), 'tui-incident-privacy-'));
  directories.push(dataDir);
  return dataDir;
}

function fixture(dataDir = temporaryDirectory()) {
  const fetchRequest = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchRequest);
  const reporter = createTuiIncidentReporter({
    dataDir,
    appVersion: '0.4.12',
    architecture: 'arm64',
    platform: 'darwin',
    nodeVersion: '26.4.0',
  });
  reporters.push(reporter);
  return { reporter, fetchRequest, directory: resolveTuiIncidentDirectory(dataDir) };
}

function input(error: unknown): TuiIncidentCapture {
  return {
    eventType: 'cli_runtime_bridge_error',
    error,
    component: privateText,
    operation: privateText,
    codeLocation: privateText,
    context: {
      [privateText]: privateText,
      appVersion: privateText,
      prompt: privateText,
    },
  };
}

function diskRecords(directory: string) {
  return readdirSync(directory)
    .filter((name) => /^(pending|sent|local)-/.test(name))
    .map((name) => JSON.parse(readFileSync(join(directory, name), 'utf8')));
}

describe('TUI local incident privacy boundary', () => {
  it('keeps one local record without private text and never uses the network', () => {
    const { reporter, fetchRequest, directory } = fixture();
    const getter = vi.fn(() => privateText);
    const error = Object.assign(
      new AggregateError([new Error(privateText)], privateText, {
        cause: new Error(privateText),
      }),
      {
        name: privateText,
        code: 'ECONNRESET',
        status: 503,
        stack: privateText,
      },
    );
    Object.defineProperty(error, 'toJSON', { get: getter });
    reporter.breadcrumb(privateText, { [privateText]: privateText });
    reporter.breadcrumb('cli.runtime.events.disconnected', {
      reason: privateText,
      phase: 'runtime',
    });
    reporter.capture(input(error));
    expect(readdirSync(directory).filter((name) => name.startsWith('local-'))).toHaveLength(1);
    const records = diskRecords(directory);
    expect(records).toHaveLength(1);
    expect(records[0].codeLocation).toBe('tui.cli_runtime_bridge_error');
    const log = JSON.parse(records[0].eventLog);
    expect(log.error).toEqual({
      name: 'AggregateError',
      code: 'ECONNRESET',
      status: 503,
    });
    expect(log.context).toEqual({
      appVersion: '0.4.12',
      platform: 'darwin',
      arch: 'arm64',
      nodeVersion: '26.4.0',
    });
    expect(log.breadcrumbs.at(-1)).toMatchObject({
      name: 'cli.runtime.events.disconnected',
      details: { phase: 'runtime' },
    });
    expect(Object.keys(log).sort()).toEqual(
      [
        'breadcrumbs',
        'context',
        'error',
        'fingerprint',
        'handled',
        'impact',
        'incidentId',
        'phase',
        'runId',
        'schemaVersion',
        'severity',
        'source',
      ].sort(),
    );
    expect(JSON.stringify(records)).not.toContain(privateText);
    expect(getter).not.toHaveBeenCalled();
    expect(fetchRequest).not.toHaveBeenCalled();
  });

  it('drops arbitrary thrown values, custom names/codes and invalid enum inputs, and bounds breadcrumbs', () => {
    const { reporter, directory } = fixture();
    const getter = vi.fn(() => privateText);
    const error = Object.defineProperties(
      {},
      {
        name: { get: getter },
        code: { get: getter },
        status: { get: getter },
        toString: { value: getter },
      },
    );
    for (let i = 0; i < 100; i++)
      reporter.breadcrumb('cli.phase.changed', {
        phase: privateText,
        text: privateText,
      });
    const invalid = {
      ...input(error),
      phase: privateText,
      severity: privateText,
      impact: privateText,
      handled: privateText,
    } as unknown as TuiIncidentCapture;
    reporter.capture(invalid);
    reporter.capture(input(privateText)); // Same minimized category is deduplicated.
    expect(
      reporter.capture({
        ...input(error),
        eventType: privateText,
      } as TuiIncidentCapture),
    ).toBeUndefined();
    const records = diskRecords(directory);
    expect(records).toHaveLength(1);
    const log = JSON.parse(records[0].eventLog);
    expect(log.error).toEqual({ name: 'unknown' });
    expect(log.breadcrumbs).toHaveLength(20);
    expect(log.phase).toBe('runtime');
    expect(log.severity).toBe('error');
    expect(log.impact).toBe('action_failed');
    expect(log.handled).toBe(true);
    expect(Buffer.byteLength(JSON.stringify(log))).toBeLessThan(16 * 1024);
    expect(JSON.stringify(records)).not.toContain(privateText);
    expect(getter).not.toHaveBeenCalled();
  });

  it('purges legacy records left by releases that uploaded incidents', () => {
    const dataDir = temporaryDirectory();
    const directory = resolveTuiIncidentDirectory(dataDir);
    mkdirSync(directory, { recursive: true });
    const legacy = {
      schemaVersion: 1,
      incidentId: randomUUID(),
      eventType: 'cli_process_error',
      occurredAtMs: Date.now(),
      codeLocation: privateText,
      eventLog: JSON.stringify({ error: privateText }),
    };
    for (const prefix of ['pending', 'sent'])
      writeFileSync(join(directory, `${prefix}-legacy.json`), JSON.stringify(legacy));
    const { fetchRequest } = fixture(dataDir);
    expect(diskRecords(directory)).toEqual([]);
    expect(fetchRequest).not.toHaveBeenCalled();
  });
});
