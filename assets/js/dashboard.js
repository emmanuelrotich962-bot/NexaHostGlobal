import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut, updateProfile, EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, serverTimestamp, collection, addDoc, getDocs, query, where, deleteDoc } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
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
const ordersList = document.getElementById("customer-orders-list");
const addressForm = document.getElementById("saved-address-form");
const addressList = document.getElementById("saved-address-list");
const addressFeedback = document.getElementById("address-feedback");
const passwordForm = document.getElementById("change-password-form");
const passwordFeedback = document.getElementById("password-feedback");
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

function simpleFeedback(node, message, error = false) {
  if (!node) return;
  node.textContent = message;
  node.dataset.state = error ? "error" : "success";
}

function renderOrders(records) {
  if (!ordersList) return;
  ordersList.replaceChildren();
  if (!records.length) {
    const empty = document.createElement("p");
    empty.className = "muted-tag";
    empty.textContent = "No orders are linked to your account yet.";
    ordersList.append(empty);
    return;
  }
  records.forEach(order => {
    const card = document.createElement("article");
    card.className = "ticket-card";
    const heading = document.createElement("div");
    heading.className = "ticket-card-heading";
    const title = document.createElement("strong");
    title.textContent = order.orderNumber ? "Order " + order.orderNumber : "Order";
    const state = document.createElement("span");
    state.className = "muted-tag";
    const allowed = ["pending", "processing", "shipped", "completed", "cancelled"];
    state.textContent = allowed.includes(order.status) ? order.status : "status unavailable";
    heading.append(title, state);
    const summary = document.createElement("p");
    summary.textContent = order.itemsSummary || "Order details are being prepared.";
    const tracking = document.createElement("small");
    tracking.textContent = order.trackingReference ? "Tracking reference: " + order.trackingReference : "Tracking reference not yet available.";
    const total = document.createElement("small");
    total.textContent = Number.isFinite(order.totalAmount) ? "Total: " + (order.currency || "") + " " + order.totalAmount.toFixed(2) : "Order total not available.";
    card.append(heading, summary, total, tracking);
    ordersList.append(card);
  });
}

async function loadOrders(user) {
  if (!ordersList || !db) return;
  ordersList.textContent = "Loading your orders…";
  try {
    const snapshot = await getDocs(query(collection(db, "orders"), where("ownerUid", "==", user.uid)));
    const records = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    records.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    renderOrders(records);
  } catch (error) {
    ordersList.textContent = error?.code === "permission-denied"
      ? "Order access is waiting for the Firestore security rules deployment."
      : "Your orders could not be loaded. Please try again later.";
  }
}

function renderSavedAddresses(records) {
  if (!addressList) return;
  addressList.replaceChildren();
  if (!records.length) {
    const empty = document.createElement("p");
    empty.className = "muted-tag";
    empty.textContent = "You have not saved a delivery address yet.";
    addressList.append(empty);
    return;
  }
  records.forEach(record => {
    const card = document.createElement("article");
    card.className = "ticket-card";
    const name = document.createElement("strong");
    name.textContent = record.fullName + (record.isDefault ? " — Default" : "");
    const details = document.createElement("p");
    details.textContent = [record.phone, record.address, record.town, record.county, record.country].filter(Boolean).join(", ");
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button button-small";
    remove.textContent = "Remove address";
    remove.addEventListener("click", async () => {
      if (!currentUser) return;
      remove.disabled = true;
      try {
        await deleteDoc(doc(db, "users", currentUser.uid, "addresses", record.id));
        await loadSavedAddresses(currentUser);
        simpleFeedback(addressFeedback, "Address removed.");
      } catch {
        simpleFeedback(addressFeedback, "Could not remove this address. Check Firestore rules and try again.", true);
        remove.disabled = false;
      }
    });
    card.append(name, details, remove);
    addressList.append(card);
  });
}

async function loadSavedAddresses(user) {
  if (!addressList || !db) return;
  addressList.textContent = "Loading saved addresses…";
  try {
    const snapshot = await getDocs(collection(db, "users", user.uid, "addresses"));
    const records = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    records.sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));
    renderSavedAddresses(records);
  } catch (error) {
    addressList.textContent = error?.code === "permission-denied"
      ? "Saved addresses are waiting for the Firestore security rules deployment."
      : "Saved addresses could not be loaded.";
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
    await Promise.all([loadTickets(user), loadOrders(user), loadSavedAddresses(user)]);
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

  addressForm?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!currentUser) return simpleFeedback(addressFeedback, "Please sign in again before saving.", true);
    const values = Object.fromEntries(new FormData(addressForm).entries());
    const record = {
      fullName: String(values.fullName || "").trim(),
      phone: String(values.phone || "").trim(),
      address: String(values.address || "").trim(),
      town: String(values.town || "").trim(),
      county: String(values.county || "").trim(),
      country: String(values.country || "").trim(),
      isDefault: document.getElementById("saved-address-default").checked,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    if ([record.fullName, record.phone, record.address, record.town, record.country].some(value => !value)) {
      return simpleFeedback(addressFeedback, "Complete the recipient, phone, address, town and country fields.", true);
    }
    const save = document.getElementById("save-address");
    save.disabled = true;
    simpleFeedback(addressFeedback, "Saving delivery address…");
    try {
      if (record.isDefault) {
        const existing = await getDocs(collection(db, "users", currentUser.uid, "addresses"));
        await Promise.all(existing.docs.map(item => updateDoc(item.ref, { isDefault: false, updatedAt: serverTimestamp() })));
      }
      await addDoc(collection(db, "users", currentUser.uid, "addresses"), record);
      addressForm.reset();
      document.getElementById("saved-address-country").value = "Kenya";
      simpleFeedback(addressFeedback, "Delivery address saved.");
      await loadSavedAddresses(currentUser);
    } catch (error) {
      simpleFeedback(addressFeedback, error?.code === "permission-denied"
        ? "Firestore rules do not yet allow saved addresses. Deploy the latest rules first."
        : "Could not save this address. Please try again.", true);
    } finally { save.disabled = false; }
  });

  passwordForm?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!currentUser) return simpleFeedback(passwordFeedback, "Please sign in again.", true);
    const currentPassword = passwordForm.elements.currentPassword.value;
    const newPassword = passwordForm.elements.newPassword.value;
    const confirmPassword = passwordForm.elements.confirmPassword.value;
    if (newPassword.length < 8) return simpleFeedback(passwordFeedback, "Use at least 8 characters for the new password.", true);
    if (newPassword !== confirmPassword) return simpleFeedback(passwordFeedback, "The new passwords do not match.", true);
    const button = document.getElementById("change-password-button");
    button.disabled = true;
    simpleFeedback(passwordFeedback, "Verifying your current password…");
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
      passwordForm.reset();
      simpleFeedback(passwordFeedback, "Your password has been updated.");
    } catch (error) {
      const messages = {
        "auth/wrong-password": "Your current password is incorrect.",
        "auth/invalid-credential": "Your current password is incorrect.",
        "auth/weak-password": "Choose a stronger password with at least 8 characters.",
        "auth/requires-recent-login": "Please sign in again, then retry changing your password."
      };
      simpleFeedback(passwordFeedback, messages[error?.code] || "Password could not be updated. Check your current password and try again.", true);
    } finally { button.disabled = false; }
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
