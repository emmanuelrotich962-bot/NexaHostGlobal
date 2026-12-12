import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const body = document.getElementById("customers-body");
const badge = document.getElementById("customer-live-status");
const addButton = document.getElementById("add-customer");
const exportButton = document.getElementById("export-customers");
const feedback = document.getElementById("admin-feedback");
const detailDialog = document.getElementById("customer-dialog");
let records = [];

function setStatus(value, error = false) {
  if (badge) {
    badge.textContent = value;
    badge.style.borderColor = error ? "#a45c5c" : "";
    badge.style.color = error ? "#ffaaa5" : "";
  }
}
function cell(row, value) {
  const td = document.createElement("td");
  td.textContent = value || "—";
  row.append(td);
  return td;
}
function showDetails(record) {
  document.getElementById("detail-name").textContent = record.displayName || "Unnamed customer";
  document.getElementById("detail-email").textContent = record.email || "Not saved in profile yet";
  document.getElementById("detail-services").textContent = "No active services linked yet";
  document.getElementById("detail-status").textContent = "Registered profile";
  const type = detailDialog.querySelector(".dialog-grid div:nth-child(5) strong");
  const source = detailDialog.querySelector(".dialog-grid div:nth-child(6) strong");
  if (type) type.textContent = "Customer";
  if (source) source.textContent = "Firebase Firestore";
  detailDialog.showModal();
}
function render() {
  if (!body) return;
  body.replaceChildren();
  if (!records.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.textContent = "No customer profile records found yet. Customers appear here after saving their account profile.";
    tr.append(td);
    body.append(tr);
    return;
  }
  records.forEach(record => {
    const tr = document.createElement("tr");
    cell(tr, record.displayName || "Unnamed customer");
    cell(tr, record.email || "Email not yet saved");
    cell(tr, "No services linked");
    const status = cell(tr, "Registered");
    const pill = document.createElement("span");
    pill.className = "pill active";
    pill.textContent = "Registered";
    status.replaceChildren(pill);
    const action = document.createElement("td");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "row-action";
    button.textContent = "View";
    button.addEventListener("click", () => showDetails(record));
    action.append(button);
    tr.append(action);
    body.append(tr);
  });
}
async function loadCustomers(db) {
  setStatus("LOADING");
  try {
    const snapshot = await getDocs(collection(db, "users"));
    records = snapshot.docs.map(item => ({ uid: item.id, ...item.data() }));
    records.sort((a, b) => String(a.displayName || a.email || a.uid).localeCompare(String(b.displayName || b.email || b.uid)));
    render();
    setStatus("LIVE FIRESTORE · " + records.length);
  } catch (error) {
    setStatus("ACCESS DENIED", true);
    body.replaceChildren();
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.textContent = error?.code === "permission-denied"
      ? "Firestore denied customer-directory access. Confirm admin custom claim and deploy the latest Firestore rules."
      : "Could not load customer profiles. Check Firebase configuration and connection.";
    tr.append(td);
    body.append(tr);
  }
}
if (addButton) {
  addButton.disabled = true;
  addButton.textContent = "Customer registration is self-service";
  addButton.title = "Customer accounts are created through the secure registration page.";
}
if (exportButton) {
  exportButton.addEventListener("click", () => {
    if (!records.length) {
      if (feedback) feedback.textContent = "There are no live customer profile records to export.";
      return;
    }
    const rows = [["Name", "Email", "Firebase UID"], ...records.map(r => [r.displayName || "", r.email || "", r.uid])];
    const csv = rows.map(row => row.map(value => '"' + String(value).replace(/"/g, '""') + '"').join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "nexahostglobal-customers.csv";
    a.click();
    URL.revokeObjectURL(url);
    if (feedback) feedback.textContent = "Live customer profile CSV exported.";
  });
}
if (!firebaseConfig.apiKey || firebaseConfig.apiKey === "PASTE_FIREBASE_WEB_API_KEY") {
  setStatus("FIREBASE NOT CONFIGURED", true);
} else {
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  onAuthStateChanged(auth, async user => {
    if (!user) return;
    try {
      const token = await user.getIdTokenResult(true);
      if (token.claims.admin !== true) {
        setStatus("ADMIN ROLE REQUIRED", true);
        body.textContent = "Administrator role is required to view customer records.";
        return;
      }
      await loadCustomers(db);
    } catch {
      setStatus("ADMIN VERIFICATION FAILED", true);
    }
  });
}
