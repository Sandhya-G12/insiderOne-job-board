const list = document.getElementById("jobs");
const search = document.getElementById("search");
const savedList = document.getElementById("saved");
const status = document.getElementById("status");

let savedIds = new Set();

async function request(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Request failed");
  }

  return data;
}

function createJobItem(job, isSaved) {
  const li = document.createElement("li");

  const details = document.createElement("p");
  details.textContent =
    `${job.title} at ${job.company}, ${job.location}. ` +
    `Rs ${job.stipend.toLocaleString("en-IN")} a month.`;

  const button = document.createElement("button");
  button.textContent = isSaved ? "Remove" : "Save";

  if (isSaved) {
    button.className = "remove";
  } else if (savedIds.has(job.id)) {
    button.textContent = "Saved";
    button.disabled = true;
  }

  button.addEventListener("click", async () => {
    button.disabled = true;

    try {
      if (isSaved) {
        await request(`/api/saved/${encodeURIComponent(job.id)}`, {
          method: "DELETE"
        });
      } else {
        await request("/api/saved", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ jobId: job.id })
        });
      }

      await refresh();

      status.textContent = isSaved
        ? "Job removed."
        : "Job saved.";

    } catch (err) {
      status.textContent = err.message;
      button.disabled = false;
    }
  });

  li.append(details, button);
  return li;
}

async function showJobs() {
  const jobs = await request(
    `/api/jobs?q=${encodeURIComponent(search.value)}`
  );

  list.replaceChildren();

  for (const job of jobs) {
    list.append(createJobItem(job, false));
  }

  if (jobs.length === 0) {
    list.textContent = "No matching jobs.";
  }
}

async function showSaved() {
  const jobs = await request("/api/saved");

  savedIds = new Set(jobs.map((job) => job.id));
  savedList.replaceChildren();

  for (const job of jobs) {
    savedList.append(createJobItem(job, true));
  }

  if (jobs.length === 0) {
    savedList.textContent = "No saved jobs yet.";
  }
}

async function refresh() {
  await showSaved();
  await showJobs();
}

search.addEventListener("input", () => {
  showJobs().catch((err) => {
    status.textContent = err.message;
  });
});

refresh().catch((err) => {
  status.textContent = err.message;
});