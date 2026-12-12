import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const customerLink = document.getElementById("customer-dashboard-link");
const adminLink = document.getElementById("admin-private-link");
const homeAdminButton = document.getElementById("admin-home-button");

const hidePrivateLinks = () => {
  if (customerLink) customerLink.hidden = true;
  if (adminLink) adminLink.hidden = true;
  if (homeAdminButton) homeAdminButton.hidden = true;
};

hidePrivateLinks();
if ((customerLink || adminLink || homeAdminButton) &&
    firebaseConfig.apiKey &&
    firebaseConfig.apiKey !== "PASTE_FIREBASE_WEB_API_KEY") {
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  onAuthStateChanged(getAuth(app), async user => {
    hidePrivateLinks();
    if (!user) return;
    if (customerLink) customerLink.hidden = false;
    try {
      const token = await user.getIdTokenResult(true);
      if (token.claims.admin === true) {
        if (adminLink) adminLink.hidden = false;
        if (homeAdminButton) homeAdminButton.hidden = false;
      }
    } catch {
      if (adminLink) adminLink.hidden = true;
      if (homeAdminButton) homeAdminButton.hidden = true;
    }
  });
}
