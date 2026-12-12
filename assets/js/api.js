"use strict";

// Firebase Hosting serves the website frontend. Backend services are not
// connected yet, so do not show a misleading Render API availability check.
(() => {
  const status = document.getElementById("api-status");
  if (!status) return;

  status.textContent = "Website frontend is prepared for Firebase Hosting. Backend API, customer accounts, payments, domain registration and hosting provisioning are not connected yet.";
  status.dataset.state = "offline";
})();
