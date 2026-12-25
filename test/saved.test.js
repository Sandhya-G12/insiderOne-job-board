import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  loadSaved,
  saveJob,
  removeJob
} from "../lib/saved.js";

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), "saved-jobs-"));
  const path = join(dir, "saved.json");

  t.after(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  return path;
}

test("saved jobs are initially empty", async (t) => {
  const path = await setup(t);
  assert.deepEqual(await loadSaved(path), []);
});

test("a job can be saved", async (t) => {
  const path = await setup(t);
  await saveJob("j1", path);
  assert.deepEqual(await loadSaved(path), ["j1"]);
});

test("duplicate saves keep one copy", async (t) => {
  const path = await setup(t);
  await saveJob("j1", path);
  await saveJob("j1", path);
  assert.deepEqual(await loadSaved(path), ["j1"]);
});

test("a saved job can be removed", async (t) => {
  const path = await setup(t);
  await saveJob("j1", path);
  await saveJob("j2", path);
  await removeJob("j1", path);
  assert.deepEqual(await loadSaved(path), ["j2"]);
});

test("removing an unsaved job is safe", async (t) => {
  const path = await setup(t);
  await saveJob("j1", path);
  await removeJob("j2", path);
  assert.deepEqual(await loadSaved(path), ["j1"]);
});