import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const configReady = firebaseConfig.apiKey !== "PASTE_FIREBASE_WEB_API_KEY" &&
  firebaseConfig.appId !== "PASTE_FIREBASE_WEB_APP_ID";
const status = document.getElementById("dashboard-status");
const identity = document.getElementById("customer-identity");
const signOutButton = document.getElementById("sign-out");

if (!configReady) {
  status.textContent = "Firebase setup is incomplete. Add the Web App apiKey and appId, then reload. Sign-in is not available yet.";
  identity.textContent = "Setup required";
  signOutButton.disabled = true;
} else {
  const auth = getAuth(initializeApp(firebaseConfig));
  onAuthStateChanged(auth, user => {
    if (!user) {
      window.location.replace("account.html");
      return;
    }
    identity.textContent = user.displayName || user.email || "Customer";
    status.textContent = "Signed in securely. This dashboard is your account workspace; domain, hosting, invoices and support data will appear after those services are connected.";
    signOutButton.disabled = false;
  });
  signOutButton.addEventListener("click", async () => {
    signOutButton.disabled = true;
    try { await signOut(auth); window.location.replace("account.html"); }
    catch { status.textContent = "Sign-out could not be completed. Check your connection and try again."; signOutButton.disabled = false; }
  });
}

const navButtons=[...document.querySelectorAll(".dashboard-nav")];
const sections=[...document.querySelectorAll(".dashboard-section")];
navButtons.forEach(button=>button.addEventListener("click",()=>{
 const target=button.dataset.section;
 navButtons.forEach(item=>{const active=item===button;item.classList.toggle("active",active);if(active)item.setAttribute("aria-current","page");else item.removeAttribute("aria-current");});
 sections.forEach(section=>section.hidden=section.id!=="section-"+target);
}));
