import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const link = document.getElementById("admin-private-link");
if (link && firebaseConfig.apiKey && firebaseConfig.apiKey !== "PASTE_FIREBASE_WEB_API_KEY") {
  const app = initializeApp(firebaseConfig);
  onAuthStateChanged(getAuth(app), async user => {
    link.hidden = true;
    if (!user) return;
    try {
      const token = await user.getIdTokenResult(true);
      if (token.claims.admin === true) link.hidden = false;
    } catch {
      link.hidden = true;
    }
  });
}
