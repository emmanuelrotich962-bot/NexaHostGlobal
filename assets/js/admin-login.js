import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const form = document.getElementById("admin-login-form");
const feedback = document.getElementById("admin-login-feedback");
const button = document.getElementById("admin-login-submit");
const ready = firebaseConfig.apiKey !== "PASTE_FIREBASE_WEB_API_KEY" && firebaseConfig.appId !== "PASTE_FIREBASE_WEB_APP_ID";
const auth = ready ? getAuth(initializeApp(firebaseConfig)) : null;
function message(value, error=false) { feedback.textContent=value; feedback.dataset.state=error?"error":"success"; }
form.addEventListener("submit", async event => {
  event.preventDefault();
  if (!auth) return message("Firebase configuration is incomplete.", true);
  const email = form.elements.namedItem("email").value.trim();
  const password = form.elements.namedItem("password").value;
  button.disabled = true;
  message("Verifying administrator account…");
  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const token = await credential.user.getIdTokenResult(true);
    if (token.claims.admin !== true) {
      await signOut(auth);
      message("Access denied. This account is not authorised as an administrator.", true);
      return;
    }
    window.location.replace("admin.html");
  } catch (error) {
    const messages = {
      "auth/invalid-credential":"Email or password is incorrect.",
      "auth/too-many-requests":"Too many attempts. Wait before trying again.",
      "auth/network-request-failed":"Network error. Check your connection.",
      "auth/operation-not-allowed":"Enable Email/Password sign-in in Firebase Authentication."
    };
    message(messages[error?.code] || "Sign-in failed. Please try again.", true);
  } finally { button.disabled=false; }
});
