"use strict";

// The public website checks the Render API's read-only health endpoint.
(() => {
  const status = document.getElementById("api-status");
  if (!status) return;

  const API_BASE = "https://nexahostglobal-api.onrender.com";

  async function checkApi() {
    status.textContent = "Checking the METAHOSTGLOBAL API…";
    status.dataset.state = "checking";

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(API_BASE + "/health", {
        method: "GET",
        headers: { "Accept": "application/json" },
        signal: controller.signal,
        cache: "no-store"
      });

      if (!response.ok) throw new Error("API returned HTTP " + response.status);
      const data = await response.json();
      if (data.status !== "ok") throw new Error("Unexpected API health response");

      status.textContent = "API connected — METAHOSTGLOBAL services are responding.";
      status.dataset.state = "online";
    } catch (error) {
      status.textContent = "API is not responding right now. The website is still available; please try again shortly.";
      status.dataset.state = "offline";
    } finally {
      clearTimeout(timeout);
    }
  }

  checkApi();
})();