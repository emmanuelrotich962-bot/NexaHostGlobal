import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut, updateProfile } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, serverTimestamp, collection, addDoc, getDocs, query, where } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const configReady = Boolean(firebaseConfig.apiKey && firebaseConfig.appId) &&
  firebaseConfig.apiKey !== "PASTE_FIREBASE_WEB_API_KEY" &&
  firebaseConfig.appId !== "PASTE_FIREBASE_WEB_APP_ID";
const status = document.getElementById("dashboard-status");
const identity = document.getElementById("customer-identity");
const sidebarName = document.getElementById("customer-sidebar-name");
const sidebarEmail = document.getElementById("customer-sidebar-email");
const avatar = document.getElementById("customer-avatar");
const signOutButton = document.getElementById("sign-out");
const profileForm = document.getElementById("profile-form");
const profileName = document.getElementById("profile-name");
const profileEmail = document.getElementById("profile-email");
const profilePhone = document.getElementById("profile-phone");
const profileAddress = document.getElementById("profile-address");
const profileTown = document.getElementById("profile-town");
const profileCounty = document.getElementById("profile-county");
const profileCountry = document.getElementById("profile-country");
const profileFeedback = document.getElementById("profile-feedback");
const saveProfileButton = document.getElementById("save-profile");
const ticketForm = document.getElementById("support-ticket-form");
const ticketList = document.getElementById("customer-ticket-list");
const ticketSubmit = document.getElementById("submit-ticket");
const ticketFeedback = document.getElementById("ticket-feedback");
let currentUser = null;
let db = null;

function ticketMessage(message, error = false) {
  if (!ticketFeedback) return;
  ticketFeedback.textContent = message;
  ticketFeedback.dataset.state = error ? "error" : "success";
}

function renderTickets(records) {
  if (!ticketList) return;
  ticketList.replaceChildren();
  if (!records.length) {
    const empty = document.createElement("p");
    empty.className = "muted-tag";
    empty.textContent = "You have not submitted any support requests yet.";
    ticketList.append(empty);
    return;
  }
  records.forEach(record => {
    const item = document.createElement("article");
    item.className = "ticket-card";
    const heading = document.createElement("div");
    heading.className = "ticket-card-heading";
    const subject = document.createElement("strong");
    subject.textContent = record.subject || "Support request";
    const status = document.createElement("span");
    status.className = "muted-tag";
    status.textContent = record.status || "open";
    heading.append(subject, status);
    const meta = document.createElement("small");
    meta.textContent = record.category || "General";
    const message = document.createElement("p");
    message.textContent = record.message || "";
    item.append(heading, meta, message);
    ticketList.append(item);
  });
}

async function loadTickets(user) {
  if (!ticketList || !db) return;
  ticketList.textContent = "Loading your requests…";
  try {
    const ticketQuery = query(collection(db, "supportTickets"), where("ownerUid", "==", user.uid));
    const snapshot = await getDocs(ticketQuery);
    const records = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    records.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    renderTickets(records);
  } catch (error) {
    ticketList.textContent = error?.code === "permission-denied"
      ? "Ticket access is waiting for the Firestore security rules deployment."
      : "Your support requests could not be loaded. Please try again later.";
  }
}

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
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  const auth = getAuth(app);
  db = getFirestore(app);

  onAuthStateChanged(auth, async user => {
    if (!user) {
      window.location.replace("account.html");
      return;
    }
    currentUser = user;
    identity.textContent = user.displayName || user.email || "Customer";
    if (sidebarName) sidebarName.textContent = user.displayName || "Customer account";
    if (sidebarEmail) sidebarEmail.textContent = user.email || "Signed in";
    if (avatar) avatar.textContent = (user.displayName || user.email || "NG").trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
    await loadTickets(user);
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
        if (profileAddress) profileAddress.value = data.address || "";
        if (profileTown) profileTown.value = data.town || "";
        if (profileCounty) profileCounty.value = data.county || "";
        if (profileCountry) profileCountry.value = data.country || "";
      }
    } catch (error) {
      profileMessage("Could not load your saved profile. Check that Cloud Firestore is enabled and its security rules are deployed.", true);
    }
  });

  ticketForm?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!currentUser || !db) return ticketMessage("Please sign in again before submitting a request.", true);
    const subject = ticketForm.elements.subject.value.trim();
    const message = ticketForm.elements.message.value.trim();
    const category = ticketForm.elements.category.value;
    if (subject.length < 4 || message.length < 10) return ticketMessage("Enter a subject and a message with at least 10 characters.", true);
    ticketSubmit.disabled = true;
    ticketMessage("Submitting your support request…");
    try {
      await addDoc(collection(db, "supportTickets"), {
        ownerUid: currentUser.uid,
        subject,
        message,
        category,
        createdAt: serverTimestamp(),
        status: "open"
      });
      ticketForm.reset();
      ticketMessage("Your support request has been submitted.");
      await loadTickets(currentUser);
    } catch (error) {
      const text = error?.code === "permission-denied"
        ? "Firestore rules are not deployed yet. Your request was not submitted; please try again after deployment."
        : "We could not submit your request. Check your connection and try again.";
      ticketMessage(text, true);
    } finally {
      ticketSubmit.disabled = false;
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
    const address = profileAddress?.value.trim() || "";
    const town = profileTown?.value.trim() || "";
    const county = profileCounty?.value.trim() || "";
    const country = profileCountry?.value.trim() || "";
    if (displayName.length < 2) return profileMessage("Enter a name with at least 2 characters.", true);
    if ([phone, address, town, county, country].some(value => value.length > 180)) return profileMessage("One of the delivery details is too long.", true);
    saveProfileButton.disabled = true;
    profileMessage("Saving your profile…");
    try {
      const profileRef = doc(db, "users", currentUser.uid);
      const snapshot = await getDoc(profileRef);
      const data = { displayName, email: currentUser.email || "", phone, address, town, county, country, updatedAt: serverTimestamp() };
      if (snapshot.exists()) {
        await updateDoc(profileRef, data);
      } else {
        await setDoc(profileRef, { ...data, createdAt: serverTimestamp() });
      }
      await updateProfile(currentUser, { displayName });
      identity.textContent = displayName;
      if (sidebarName) sidebarName.textContent = displayName;
      if (avatar) avatar.textContent = displayName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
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
