import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the build ships the release notes that the welcome and /changelog read', () => {
  const headings = ['CHANGELOG.md', 'CHANGELOG.ko.md'].map((name) =>
    readFileSync(new URL(`../dist/${name}`, import.meta.url), 'utf8').match(/^## \S+/gmu),
  );
  assert.ok(headings[0]?.length);
  assert.deepEqual(headings[0], headings[1]);
});

test('the built image preview worker processes a synthetic PNG and exits cleanly', { timeout: 15000 }, async (t) => {
  const { Worker } = await import('node:worker_threads');
  const worker = new Worker(new URL('../dist/image-preview-worker.js', import.meta.url), {
    workerData: {
      bytes: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAGUlEQVR4nGP4n8LwnxLMMGrAqAGjBgwXAwCOqWIfmQV0zAAAAABJRU5ErkJggg==', 'base64'),
      mimeType: 'image/png',
      maxWidth: 960,
    },
  });
  // Allow normal Worker/WASM teardown after the reply. A message alone does
  // not prove a clean exit; force termination is only timeout/failure cleanup.
  t.after(() => worker.terminate());
  const preview = await new Promise((resolve, reject) => {
    let response;
    worker.once('message', (value) => { response = value; });
    worker.once('error', reject);
    worker.once('exit', (code) => {
      if (code !== 0) reject(new Error(`Preview worker exited with code ${code}`));
      else resolve(response);
    });
  });
  assert.equal(typeof preview, 'string');
  assert.deepEqual([...Buffer.from(preview, 'base64').subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
});

test('the built PTC QuickJS worker runs a program with a tool call', { timeout: 15000 }, async (t) => {
  const { Worker } = await import('node:worker_threads');
  const worker = new Worker(new URL('../dist/quickjs-worker.js', import.meta.url));
  t.after(() => worker.terminate());
  const result = await new Promise((resolve, reject) => {
    worker.once('error', reject);
    worker.on('message', (message) => {
      if (message.type === 'ready') {
        worker.postMessage({
          type: 'start',
          code: 'const r = await tools.echo({ n: 41 }); return r.n + 1;',
          toolNames: ['echo'],
          limits: { maxConsoleBytes: 1024, maxHeapBytes: 32 * 1024 * 1024, maxComputeMs: 5000, maxToolCalls: 4 },
        });
      } else if (message.type === 'tool_call') {
        worker.postMessage({ type: 'tool_result', requestId: message.requestId, resultJson: message.argsJson });
      } else if (message.type === 'completed' || message.type === 'failed') {
        resolve(message);
      }
    });
  });
  assert.equal(result.type, 'completed', JSON.stringify(result.error));
  assert.equal(result.valueJson, '42');
});

test('the built Browser program QuickJS worker runs a program and exits cleanly', { timeout: 15000 }, async (t) => {
  const { Worker } = await import('node:worker_threads');
  const worker = new Worker(new URL('../dist/browser-program-worker.js', import.meta.url));
  t.after(() => worker.terminate());
  const result = await new Promise((resolve, reject) => {
    worker.once('error', reject);
    worker.on('message', (message) => {
      if (message.type === 'done') resolve(message);
    });
    worker.postMessage({
      type: 'start',
      code: 'return 6 * 7;',
      maxHeapBytes: 32 * 1024 * 1024,
      deadlineAt: Date.now() + 5000,
    });
  });
  assert.equal(result.ok, true, JSON.stringify(result.error));
  assert.equal(result.valueJson, '42');
});
