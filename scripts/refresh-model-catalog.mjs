#!/usr/bin/env bun
// Rewrites the bundled models.dev snapshot. Run by hand; the product never downloads it.
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const SOURCE = 'https://models.dev/api.json';
const SNAPSHOT = new URL(
  '../packages/local-runtime-v2/assets/models-dev-catalog.json.gz',
  import.meta.url,
);

/** The newest tool-calling models of each family; several stay when they share a release date. */
export function newestModels(models) {
  const usable = Object.entries(models)
    .filter(([, model]) => model.tool_call === true && model.status !== 'deprecated')
    .map(([id, model]) => ({ id, model, family: model.family ?? id }));
  // `gpt-6-luna-healthcare` or a dated `claude-haiku-4-5-20251001` never stands for its family.
  const candidates = usable.filter(
    ({ id, family }) =>
      !usable.some(
        (other) =>
          other.family === family &&
          id.startsWith(`${other.id}-`) &&
          /^(?:[a-z]|\d{8}$)/iu.test(id.slice(other.id.length + 1)),
      ),
  );
  const newest = new Map();
  for (const { family, model } of candidates) {
    if (!(newest.get(family) >= model.release_date)) newest.set(family, model.release_date);
  }
  return Object.fromEntries(
    candidates
      .filter(({ family, model }) => model.release_date === newest.get(family))
      .map(({ id, model }) => [id, model]),
  );
}

if (import.meta.main) {
  const response = await fetch(SOURCE);
  if (!response.ok) throw new Error(`models.dev answered HTTP ${response.status}`);
  const catalog = Object.fromEntries(
    Object.entries(await response.json())
      .map(([id, provider]) => [id, { ...provider, models: newestModels(provider.models) }])
      .filter(([, provider]) => Object.keys(provider.models).length > 0),
  );
  const snapshot = {
    version: 1,
    source: SOURCE,
    updatedAt: Date.now(),
    etag: response.headers.get('etag'),
    catalog,
  };
  writeFileSync(SNAPSHOT, gzipSync(JSON.stringify(snapshot), { level: 9 }));
  const count = Object.values(catalog).flatMap(({ models }) => Object.keys(models)).length;
  console.log(`Wrote ${count} models of ${Object.keys(catalog).length} providers`);
}
