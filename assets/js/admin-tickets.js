import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getFirestore, collection, getDocs, query, orderBy, doc, updateDoc,
  addDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const statusBadge = document.getElementById("ticket-live-status");
const tbody = document.getElementById("tickets-body");
const searchInput = document.getElementById("ticket-search");
const statusFilter = document.getElementById("ticket-status-filter");
const feedback = document.getElementById("ticket-admin-feedback");
const dialog = document.getElementById("live-ticket-dialog");
const form = document.getElementById("live-ticket-form");
const messagesBox = document.getElementById("live-ticket-messages");
const replyInput = document.getElementById("live-ticket-reply");
const saveButton = document.getElementById("save-live-ticket");
const sendButton = document.getElementById("send-live-ticket-reply");

let db;
let adminUser;
let tickets = [];
let selectedTicket = null;

const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

function announce(message, error = false) {
  if (!feedback) return;
  feedback.textContent = message;
  feedback.style.color = error ? "#ffaaa5" : "";
}

function ticketStatusClass(status) {
  if (status === "Resolved" || status === "Closed") return "active";
  if (status === "Open") return "pending";
  return "suspended";
}

function visibleTickets() {
  const term = (searchInput?.value || "").trim().toLowerCase();
  const filter = statusFilter?.value || "";
  return tickets.filter(ticket => {
    const matchesTerm = !term || [
      ticket.id, ticket.ownerUid, ticket.subject, ticket.message,
      ticket.assignee, ticket.status, ticket.priority
    ].some(value => String(value || "").toLowerCase().includes(term));
    return matchesTerm && (!filter || ticket.status === filter);
  });
}

function renderTickets() {
  if (!tbody) return;
  const rows = visibleTickets();
  tbody.replaceChildren();
  if (!rows.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 7;
    cell.textContent = tickets.length
      ? "No tickets match these filters."
      : "There are no customer support tickets yet.";
    row.append(cell);
    tbody.append(row);
    return;
  }
  rows.forEach(ticket => {
    const row = document.createElement("tr");
    const values = [
      ticket.id,
      ticket.ownerUid || "Unknown customer",
      ticket.subject || "(No subject)",
      ticket.assignee || "Unassigned",
      ticket.priority || "Normal",
      ticket.status || "Open"
    ];
    values.forEach((value, index) => {
      const cell = document.createElement("td");
      if (index === 4 || index === 5) {
        const pill = document.createElement("span");
        pill.className = "pill " + (index === 4
          ? (value === "Urgent" || value === "High" ? "urgent" : value === "Normal" ? "pending" : "active")
          : ticketStatusClass(value));
        pill.textContent = value;
        cell.append(pill);
      } else {
        cell.textContent = value;
      }
      row.append(cell);
    });
    const actionCell = document.createElement("td");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "row-action";
    button.textContent = "Open";
    button.addEventListener("click", () => openTicket(ticket.id));
    actionCell.append(button);
    row.append(actionCell);
    tbody.append(row);
  });
}

async function loadTickets() {
  if (!db) return;
  if (statusBadge) statusBadge.textContent = "LOADING";
  try {
    const snapshot = await getDocs(query(collection(db, "supportTickets"), orderBy("createdAt", "desc")));
    tickets = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    renderTickets();
    if (statusBadge) statusBadge.textContent = "LIVE FIRESTORE";
    announce(tickets.length + " live ticket(s) loaded.");
  } catch (error) {
    if (statusBadge) statusBadge.textContent = "NOT CONNECTED";
    tbody.innerHTML = '<tr><td colspan="7">Could not load tickets. Check Firestore access and security-rules deployment.</td></tr>';
    announce(error?.code === "permission-denied"
      ? "Firestore denied access. Confirm the admin claim and deploy the Firestore rules."
      : "Ticket loading failed. Check your connection and Firestore setup.", true);
  }
}

function renderMessages(items) {
  messagesBox.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "admin-hint";
    empty.textContent = "No replies yet.";
    messagesBox.append(empty);
    return;
  }
  items.forEach(item => {
    const card = document.createElement("article");
    card.className = "ticket-message";
    const heading = document.createElement("strong");
    heading.textContent = item.authorUid === adminUser.uid ? "Administrator" : "Customer";
    const body = document.createElement("p");
    body.textContent = item.body || "";
    const date = document.createElement("small");
    date.textContent = item.createdAt?.toDate
      ? item.createdAt.toDate().toLocaleString()
      : "Recently";
    card.append(heading, body, date);
    messagesBox.append(card);
  });
}

async function openTicket(id) {
  selectedTicket = tickets.find(ticket => ticket.id === id);
  if (!selectedTicket) return;
  document.getElementById("live-ticket-title").textContent = selectedTicket.subject || "Support ticket";
  document.getElementById("live-ticket-customer").textContent = "Customer UID: " + (selectedTicket.ownerUid || "unknown");
  document.getElementById("live-ticket-assignee").value = selectedTicket.assignee || "";
  document.getElementById("live-ticket-priority").value = selectedTicket.priority || "Normal";
  document.getElementById("live-ticket-status").value = selectedTicket.status || "Open";
  replyInput.value = "";
  document.getElementById("live-ticket-feedback").textContent = "";
  messagesBox.textContent = "Loading conversation…";
  dialog.showModal();
  try {
    const snapshot = await getDocs(query(
      collection(db, "supportTickets", id, "messages"),
      orderBy("createdAt", "asc")
    ));
    renderMessages(snapshot.docs.map(item => item.data()));
  } catch (error) {
    messagesBox.textContent = error?.code === "permission-denied"
      ? "Conversation access is blocked by Firestore rules."
      : "Could not load the conversation.";
  }
}

function dialogMessage(message, error = false) {
  const target = document.getElementById("live-ticket-feedback");
  target.textContent = message;
  target.style.color = error ? "#ffaaa5" : "";
}

async function saveTicketDetails() {
  if (!selectedTicket) return;
  saveButton.disabled = true;
  try {
    const changes = {
      assignee: document.getElementById("live-ticket-assignee").value.trim() || "Unassigned",
      priority: document.getElementById("live-ticket-priority").value,
      status: document.getElementById("live-ticket-status").value,
      updatedAt: serverTimestamp()
    };
    await updateDoc(doc(db, "supportTickets", selectedTicket.id), changes);
    Object.assign(selectedTicket, changes);
    renderTickets();
    dialogMessage("Ticket details updated.");
    announce("Ticket " + selectedTicket.id + " updated.");
  } catch (error) {
    dialogMessage(error?.code === "permission-denied"
      ? "Firestore denied this update. Confirm admin permissions and deployed rules."
      : "Could not update this ticket. Please try again.", true);
  } finally {
    saveButton.disabled = false;
  }
}

async function sendReply() {
  if (!selectedTicket) return;
  const body = replyInput.value.trim();
  if (body.length < 2) return dialogMessage("Write a reply before sending.", true);
  sendButton.disabled = true;
  try {
    await addDoc(collection(db, "supportTickets", selectedTicket.id, "messages"), {
      authorUid: adminUser.uid,
      body,
      createdAt: serverTimestamp()
    });
    replyInput.value = "";
    dialogMessage("Reply sent and saved to the ticket conversation.");
    const snapshot = await getDocs(query(
      collection(db, "supportTickets", selectedTicket.id, "messages"),
      orderBy("createdAt", "asc")
    ));
    renderMessages(snapshot.docs.map(item => item.data()));
  } catch (error) {
    dialogMessage(error?.code === "permission-denied"
      ? "Firestore denied the reply. Confirm the admin claim and deployed rules."
      : "Reply could not be sent. Please try again.", true);
  } finally {
    sendButton.disabled = false;
  }
}

searchInput?.addEventListener("input", renderTickets);
statusFilter?.addEventListener("change", renderTickets);
saveButton?.addEventListener("click", saveTicketDetails);
sendButton?.addEventListener("click", sendReply);
document.getElementById("close-live-ticket")?.addEventListener("click", () => dialog.close());
dialog?.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});
form?.addEventListener("submit", event => event.preventDefault());

if (!firebaseConfig?.apiKey || firebaseConfig.apiKey === "PASTE_FIREBASE_WEB_API_KEY") {
  announce("Firebase web configuration is missing.", true);
} else {
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  const auth = getAuth(app);
  db = getFirestore(app);
  onAuthStateChanged(auth, async user => {
    if (!user) return;
    try {
      const token = await user.getIdTokenResult();
      if (token.claims.admin !== true) {
        announce("Administrator role is required to view support tickets.", true);
        return;
      }
      adminUser = user;
      await loadTickets();
    } catch {
      announce("Could not verify administrator access.", true);
    }
  });
}
