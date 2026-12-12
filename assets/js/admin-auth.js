import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const status = document.getElementById("admin-access-status");
const configReady = firebaseConfig.apiKey !== "PASTE_FIREBASE_WEB_API_KEY" &&
  firebaseConfig.appId !== "PASTE_FIREBASE_WEB_APP_ID";

function deny(message) {
  document.body.classList.remove("admin-auth-pending");
  document.getElementById("admin-app")?.replaceChildren();
  const notice = document.createElement("section");
  notice.className = "container admin-page";
  notice.innerHTML = '<div class="admin-warning" role="alert"></div><a class="button" href="admin-login.html">Admin sign in</a>';
  notice.querySelector(".admin-warning").textContent = message;
  document.body.appendChild(notice);
}

if (!configReady) {
  deny("Administrator sign-in is unavailable until Firebase Web App configuration is complete.");
} else {
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  const auth = getAuth(app);
  onAuthStateChanged(auth, async user => {
    if (!user) {
      window.location.replace("admin-login.html");
      return;
    }
    try {
      const token = await user.getIdTokenResult(true);
      if (token.claims.admin !== true) {
        await signOut(auth);
        deny("Access denied. This account has not been granted the administrator role.");
        return;
      }
      document.getElementById("admin-identity").textContent = user.email || "Administrator";
      status.textContent = "Administrator access verified.";
      document.body.classList.remove("admin-auth-pending");
      document.getElementById("admin-sign-out")?.addEventListener("click", async () => {
        await signOut(auth);
        window.location.replace("admin-login.html");
      });
    } catch {
      deny("Administrator access could not be verified. Please sign in again.");
    }
  });
}
