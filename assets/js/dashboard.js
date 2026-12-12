import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut, updateProfile } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const configReady = firebaseConfig.apiKey !== "PASTE_FIREBASE_WEB_API_KEY" &&
  firebaseConfig.appId !== "PASTE_FIREBASE_WEB_APP_ID";
const status = document.getElementById("dashboard-status");
const identity = document.getElementById("customer-identity");
const signOutButton = document.getElementById("sign-out");
const profileForm = document.getElementById("profile-form");
const profileName = document.getElementById("profile-name");
const profileEmail = document.getElementById("profile-email");
const profilePhone = document.getElementById("profile-phone");
const profileFeedback = document.getElementById("profile-feedback");
const saveProfileButton = document.getElementById("save-profile");
let currentUser = null;
let db = null;

function profileMessage(message, error = false) {
  if (!profileFeedback) return;
  profileFeedback.textContent = message;
  profileFeedback.dataset.state = error ? "error" : "success";
}

if (!configReady) {
  status.textContent = "Firebase setup is incomplete. Sign-in and profile services are unavailable.";
  identity.textContent = "Setup required";
  signOutButton.disabled = true;
} else {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  db = getFirestore(app);

  onAuthStateChanged(auth, async user => {
    if (!user) {
      window.location.replace("account.html");
      return;
    }
    currentUser = user;
    identity.textContent = user.displayName || user.email || "Customer";
    profileName.value = user.displayName || "";
    profileEmail.value = user.email || "";
    signOutButton.disabled = false;
    status.textContent = "Signed in. Your profile can be saved to your private Firebase account record. Domain, hosting and billing services still need provider integrations.";
    try {
      const profileRef = doc(db, "users", user.uid);
      const snapshot = await getDoc(profileRef);
      if (snapshot.exists()) {
        const data = snapshot.data();
        profileName.value = data.displayName || user.displayName || "";
        profilePhone.value = data.phone || "";
      }
    } catch (error) {
      profileMessage("Could not load your saved profile. Check that Cloud Firestore is enabled and its security rules are deployed.", true);
    }
  });

  signOutButton.addEventListener("click", async () => {
    signOutButton.disabled = true;
    try { await signOut(auth); window.location.replace("account.html"); }
    catch { status.textContent = "Sign-out could not be completed. Check your connection and try again."; signOutButton.disabled = false; }
  });

  profileForm?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!currentUser) return profileMessage("Please sign in again before saving.", true);
    const displayName = profileName.value.trim();
    const phone = profilePhone.value.trim();
    if (displayName.length < 2) return profileMessage("Enter a name with at least 2 characters.", true);
    saveProfileButton.disabled = true;
    profileMessage("Saving your profile…");
    try {
      const profileRef = doc(db, "users", currentUser.uid);
      const snapshot = await getDoc(profileRef);
      const data = { displayName, phone, updatedAt: serverTimestamp() };
      if (snapshot.exists()) {
        await updateDoc(profileRef, data);
      } else {
        await setDoc(profileRef, { ...data, createdAt: serverTimestamp() });
      }
      await updateProfile(currentUser, { displayName });
      identity.textContent = displayName;
      profileMessage("Your profile has been saved.");
    } catch (error) {
      const message = error?.code === "permission-denied"
        ? "Firestore denied this save. Confirm the database exists and the latest firestore.rules are deployed."
        : "Profile could not be saved. Confirm Cloud Firestore is enabled and try again.";
      profileMessage(message, true);
    } finally {
      saveProfileButton.disabled = false;
    }
  });
}

const navButtons = [...document.querySelectorAll(".dashboard-nav")];
const sections = [...document.querySelectorAll(".dashboard-section")];
navButtons.forEach(button => button.addEventListener("click", () => {
  const target = button.dataset.section;
  navButtons.forEach(item => {
    const active = item === button;
    item.classList.toggle("active", active);
    if (active) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
  sections.forEach(section => section.hidden = section.id !== "section-" + target);
}));
