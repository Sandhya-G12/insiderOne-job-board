// A small job board: a JSON API and one page.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

import { loadJobs, searchJobs, findJob } from "./lib/jobs.js";
import { loadSaved, saveJob, removeJob } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);

function sendJson(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8"
  });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
  }
  return JSON.parse(body);
}

export function createApp({ savedPath } = {}) {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");

      // List and search jobs
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(
          res,
          200,
          searchJobs(jobs, url.searchParams.get("q"))
        );
      }

      // Get saved jobs
      if (req.method === "GET" && url.pathname === "/api/saved") {
        const ids = await loadSaved(savedPath);
        const jobs = await loadJobs();
        const savedJobs = jobs.filter((job) => ids.includes(job.id));
        return sendJson(res, 200, savedJobs);
      }

      // Save a job
      if (req.method === "POST" && url.pathname === "/api/saved") {
        let body;

        try {
          body = await readBody(req);
        } catch {
          return sendJson(res, 400, { error: "Invalid JSON body" });
        }

        if (!body || typeof body.jobId !== "string") {
          return sendJson(res, 400, {
            error: "A valid jobId is required"
          });
        }

        const jobs = await loadJobs();
        const job = findJob(jobs, body.jobId);

        if (!job) {
          return sendJson(res, 404, { error: "Job not found" });
        }

        await saveJob(job.id, savedPath);
        return sendJson(res, 200, { message: "Job saved", job });
      }

      // Remove a saved job
      if (req.method === "DELETE" &&
          url.pathname.startsWith("/api/saved/")) {
        const jobId = decodeURIComponent(
          url.pathname.slice("/api/saved/".length)
        );

        const jobs = await loadJobs();

        if (!findJob(jobs, jobId)) {
          return sendJson(res, 404, { error: "Job not found" });
        }

        await removeJob(jobId, savedPath);
        return sendJson(res, 200, { message: "Job removed" });
      }

      // Serve the webpage
      if (req.method === "GET" &&
          (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html")
          ? "text/html"
          : "text/javascript";

        const body = await readFile(
          new URL(`./public/${file}`, import.meta.url)
        );

        res.writeHead(200, {
          "content-type": `${type}; charset=utf-8`
        });

        return res.end(body);
      }

      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Start directly with npm start
if (process.argv[1] &&
    import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () =>
    console.log(`Job board on http://localhost:${PORT}`)
  );
}