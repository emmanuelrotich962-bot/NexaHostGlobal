"use strict";

// Public API health indicator. This confirms basic browser-to-API reachability;
// it does not imply that account, payment, registrar, or hosting features exist.
(() => {
  const status = document.getElementById("api-status");
  if (!status) return;

  const API_HEALTH_URL = "https://nexahostglobal-staging-api.onrender.com/health";
  const REQUEST_TIMEOUT_MS = 5000;
  let checking = false;

  async function checkApi() {
    if (checking) return;
    checking = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    status.textContent = "Checking API connection…";
    status.dataset.state = "checking";

    try {
      const response = await fetch(API_HEALTH_URL, {
        method: "GET",
        mode: "cors",
        credentials: "omit",
        cache: "no-store",
        signal: controller.signal,
        headers: { Accept: "application/json" }
      });

      if (!response.ok) {
        throw new Error("API returned HTTP " + response.status);
      }

      const payload = await response.json();
      if (payload.status !== "ok" || payload.service !== "nexahostglobal-api") {
        throw new Error("Unexpected API health response");
      }

      status.textContent = "API connection: Online. Website can reach the NexaHostGlobal API.";
      status.dataset.state = "online";
    } catch (error) {
      status.textContent = error && error.name === "AbortError"
        ? "API connection check timed out. The API may be waking up or temporarily unavailable."
        : "API connection could not be confirmed. Please try again shortly.";
      status.dataset.state = "offline";
    } finally {
      clearTimeout(timeout);
      checking = false;
    }
  }

  checkApi();
  window.setInterval(checkApi, 60000);
})();
