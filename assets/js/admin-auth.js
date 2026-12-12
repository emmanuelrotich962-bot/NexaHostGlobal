import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const status = document.getElementById("admin-access-status");
const configReady = firebaseConfig.apiKey !== "PASTE_FIREBASE_WEB_API_KEY" &&
  firebaseConfig.appId !== "PASTE_FIREBASE_WEB_APP_ID";

function deny(message) {
  document.body.classList.remove("admin-auth-pending");
  document.getElementById("admin-app")?.replaceChildren();
  const notice = document.createElement("section");
  notice.className = "container admin-page";
  notice.innerHTML = '<div class="admin-warning" role="alert"></div><a class="button" href="account.html">Go to customer sign in</a>';
  notice.querySelector(".admin-warning").textContent = message;
  document.body.appendChild(notice);
}

if (!configReady) {
  deny("Administrator access is unavailable until the Firebase Web App configuration is completed. No admin data is shown.");
} else {
  const auth = getAuth(initializeApp(firebaseConfig));
  onAuthStateChanged(auth, async user => {
    if (!user) {
      window.location.replace("account.html?next=admin");
      return;
    }
    try {
      const token = await user.getIdTokenResult(true);
      if (token.claims.admin !== true) {
        deny("Access denied. This account has not been granted the administrator role.");
        return;
      }
      status.textContent = "Administrator access verified.";
      document.body.classList.remove("admin-auth-pending");
    } catch {
      deny("Administrator access could not be verified. Please sign in again.");
    }
  });
}
