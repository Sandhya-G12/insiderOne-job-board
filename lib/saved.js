import { readFile, writeFile } from "node:fs/promises";

const defaultPath = new URL("../saved.json", import.meta.url);

export async function loadSaved(path = defaultPath) {
  try {
    const data = await readFile(path, "utf8");
    return JSON.parse(data);
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
}

export async function saveJob(jobId, path = defaultPath) {
  const saved = await loadSaved(path);

  if (!saved.includes(jobId)) {
    saved.push(jobId);
    await writeFile(path, JSON.stringify(saved, null, 2));
  }

  return saved;
}

export async function removeJob(jobId, path = defaultPath) {
  const saved = await loadSaved(path);
  const updated = saved.filter((id) => id !== jobId);

  await writeFile(path, JSON.stringify(updated, null, 2));

  return updated;
}