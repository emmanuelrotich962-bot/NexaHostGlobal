import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const link = document.getElementById("admin-private-link");
const homeButton = document.getElementById("admin-home-button");
if ((link || homeButton) && firebaseConfig.apiKey && firebaseConfig.apiKey !== "PASTE_FIREBASE_WEB_API_KEY") {
  const app = initializeApp(firebaseConfig);
  onAuthStateChanged(getAuth(app), async user => {
    if (link) link.hidden = true;
    if (homeButton) homeButton.hidden = true;
    if (!user) return;
    try {
      const token = await user.getIdTokenResult(true);
      if (token.claims.admin === true) {
        if (link) link.hidden = false;
        if (homeButton) homeButton.hidden = false;
      }
    } catch {
      if (link) link.hidden = true;
      if (homeButton) homeButton.hidden = true;
    }
  });
}
