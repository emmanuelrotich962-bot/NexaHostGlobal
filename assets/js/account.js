import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendPasswordResetEmail, updateProfile, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const feedback = id => document.getElementById(id);
const showMessage = (id, message, isError = false) => {
  const node = feedback(id);
  if (node) {
    node.textContent = message;
    node.dataset.state = isError ? "error" : "success";
  }
};
const configReady = firebaseConfig.apiKey !== "PASTE_FIREBASE_WEB_API_KEY" &&
  firebaseConfig.appId !== "PASTE_FIREBASE_WEB_APP_ID";

let auth = null;
if (configReady) {
  auth = getAuth(initializeApp(firebaseConfig));
} else {
  showMessage("login-feedback", "Firebase setup is not finished. Add your Web App apiKey and appId in assets/js/firebase-config.js.", true);
}

const tabs = [...document.querySelectorAll(".account-tab")];
const panels = [...document.querySelectorAll(".account-panel")];
function showPanel(id) {
  panels.forEach(panel => panel.hidden = panel.id !== id);
  tabs.forEach(tab => {
    const active = tab.dataset.panel === id;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
}
tabs.forEach(tab => tab.addEventListener("click", () => showPanel(tab.dataset.panel)));
document.querySelectorAll("[data-show]").forEach(button =>
  button.addEventListener("click", () => showPanel(button.dataset.show))
);

const loginForm = document.getElementById("login-form");
loginForm?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!auth) return showMessage("login-feedback", "Firebase web app configuration is required first.", true);
  const email = loginForm.email.value.trim();
  const password = loginForm.password.value;
  const button = loginForm.querySelector("button[type=submit]");
  button.disabled = true;
  showMessage("login-feedback", "Signing in…");
  try {
    await signInWithEmailAndPassword(auth, email, password);
    window.location.assign("dashboard.html");
  } catch (error) {
    showMessage("login-feedback", friendlyError(error), true);
  } finally { button.disabled = false; }
});

const registerForm = document.getElementById("register-form");
registerForm?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!auth) return showMessage("register-feedback", "Firebase web app configuration is required first.", true);
  const name = registerForm.name.value.trim();
  const email = registerForm.email.value.trim();
  const password = registerForm.password.value;
  if (name.length < 2) return showMessage("register-feedback", "Enter your name (at least 2 characters).", true);
  if (password.length < 8) return showMessage("register-feedback", "Use a password with at least 8 characters.", true);
  const button = registerForm.querySelector("button[type=submit]");
  button.disabled = true;
  showMessage("register-feedback", "Creating your account…");
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName: name });
    window.location.assign("dashboard.html");
  } catch (error) {
    showMessage("register-feedback", friendlyError(error), true);
  } finally { button.disabled = false; }
});

const resetForm = document.getElementById("reset-form");
resetForm?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!auth) return showMessage("reset-feedback", "Firebase web app configuration is required first.", true);
  const email = resetForm.email.value.trim();
  try {
    await sendPasswordResetEmail(auth, email);
    showMessage("reset-feedback", "If an account exists for that address, Firebase will send a password-reset email.");
    resetForm.reset();
  } catch (error) {
    showMessage("reset-feedback", friendlyError(error), true);
  }
});

function friendlyError(error) {
  const code = error?.code || "";
  const messages = {
    "auth/email-already-in-use": "That email is already registered. Try signing in.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Choose a stronger password with at least 8 characters.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/user-disabled": "This account is disabled. Contact support.",
    "auth/too-many-requests": "Too many attempts. Please wait and try again.",
    "auth/network-request-failed": "Network problem. Check your connection and try again.",
    "auth/operation-not-allowed": "Email/password sign-in is not enabled in Firebase Authentication."
  };
  return messages[code] || "We could not complete that request. Please try again.";
}

if (auth) {
  onAuthStateChanged(auth, user => {
    const signedIn = document.getElementById("signed-in-state");
    if (signedIn && user) {
      signedIn.hidden = false;
      signedIn.textContent = "Already signed in as " + (user.email || "your account") + ". Open your dashboard.";
    }
  });
}
