import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

import { createApp } from "../server.js";

// Create an isolated server for each test
async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), "job-board-"));
  const savedPath = join(dir, "saved.json");

  const server = createApp({ savedPath });
  server.listen(0, "127.0.0.1");

  await once(server, "listening");

  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((err) => err ? reject(err) : resolve());
    });

    await rm(dir, { recursive: true, force: true });
  });

  const jobsResponse = await fetch(`${baseUrl}/api/jobs`);
  const jobs = await jobsResponse.json();

  return { baseUrl, jobs };
}

// Helper to save a job
async function save(baseUrl, jobId) {
  return fetch(`${baseUrl}/api/saved`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ jobId })
  });
}

// Test 1: Initially no saved jobs
test("GET /api/saved returns an empty list", async (t) => {
  const { baseUrl } = await setup(t);

  const response = await fetch(`${baseUrl}/api/saved`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), []);
});

// Test 2: Save a valid job
test("POST /api/saved saves a job", async (t) => {
  const { baseUrl, jobs } = await setup(t);

  const response = await save(baseUrl, jobs[0].id);

  assert.equal(response.status, 200);

  const savedResponse = await fetch(`${baseUrl}/api/saved`);
  const savedJobs = await savedResponse.json();

  assert.equal(savedJobs.length, 1);
  assert.equal(savedJobs[0].id, jobs[0].id);
});

// Test 3: Prevent duplicate saved jobs
test("Saving the same job twice does not create duplicates", async (t) => {
  const { baseUrl, jobs } = await setup(t);

  await save(baseUrl, jobs[0].id);
  await save(baseUrl, jobs[0].id);

  const response = await fetch(`${baseUrl}/api/saved`);
  const savedJobs = await response.json();

  assert.equal(savedJobs.length, 1);
});

// Test 4: Reject unknown job ID
test("POST rejects an unknown job ID", async (t) => {
  const { baseUrl } = await setup(t);

  const response = await save(baseUrl, "unknown-job-id");

  assert.equal(response.status, 404);
});

// Test 5: Reject missing job ID
test("POST rejects a missing job ID", async (t) => {
  const { baseUrl } = await setup(t);

  const response = await save(baseUrl, null);

  assert.equal(response.status, 400);
});

// Test 6: Reject invalid JSON
test("POST rejects invalid JSON", async (t) => {
  const { baseUrl } = await setup(t);

  const response = await fetch(`${baseUrl}/api/saved`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: "{invalid}"
  });

  assert.equal(response.status, 400);
});

// Test 7: Remove a saved job
test("DELETE removes a saved job", async (t) => {
  const { baseUrl, jobs } = await setup(t);

  await save(baseUrl, jobs[0].id);

  const response = await fetch(
    `${baseUrl}/api/saved/${encodeURIComponent(jobs[0].id)}`,
    { method: "DELETE" }
  );

  assert.equal(response.status, 200);

  const savedResponse = await fetch(`${baseUrl}/api/saved`);
  assert.deepEqual(await savedResponse.json(), []);
});

// Test 8: Reject unknown job on delete
test("DELETE rejects an unknown job", async (t) => {
  const { baseUrl } = await setup(t);

  const response = await fetch(
    `${baseUrl}/api/saved/unknown-job-id`,
    { method: "DELETE" }
  );

  assert.equal(response.status, 404);
});