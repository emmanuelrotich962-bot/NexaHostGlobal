import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore, collection, getDocs, query, limit, doc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const statusEl = document.getElementById("orders-live-status");
const body = document.getElementById("orders-body");
const feedback = document.getElementById("orders-feedback");
const dialog = document.getElementById("order-dialog");
const form = document.getElementById("order-form");
if (!statusEl || !body || !dialog || !form) {
  // Orders module is not mounted on this page.
} else {
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const allowedStatuses = ["pending", "processing", "shipped", "completed", "cancelled"];
  let orders = [];
  let selectedOrder = null;

  const setFeedback = (message, error = false) => {
    feedback.textContent = message;
    feedback.dataset.state = error ? "error" : "success";
  };
  const valueText = value => {
    if (value === null || value === undefined || value === "") return "—";
    if (typeof value === "number") return value.toLocaleString("en-KE");
    if (typeof value === "string") return value;
    if (Array.isArray(value)) return value.map(item => {
      if (typeof item === "string") return item;
      return item?.name || item?.title || item?.productName || "Item";
    }).join(", ");
    return value.name || value.title || value.orderNumber || "—";
  };
  const orderDate = value => {
    if (!value) return "—";
    const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
  };
  const orderNumber = order => valueText(order.orderNumber || order.orderId || order.reference || order.id);
  const orderItems = order => valueText(order.itemsSummary || order.itemSummary || order.items || order.products);
  const orderTotal = order => {
    const amount = order.total ?? order.totalAmount ?? order.amount;
    if (amount === undefined || amount === null) return "—";
    const currency = order.currency || "KSh";
    return currency + " " + (typeof amount === "number" ? amount.toLocaleString("en-KE") : String(amount));
  };
  const cell = (row, value) => {
    const td = document.createElement("td");
    td.textContent = valueText(value);
    row.appendChild(td);
    return td;
  };
  function render() {
    const search = (document.getElementById("orders-search")?.value || "").trim().toLowerCase();
    const filter = document.getElementById("orders-status-filter")?.value || "";
    const filtered = orders.filter(order => {
      const haystack = [orderNumber(order), order.ownerUid, orderItems(order), order.trackingReference, order.status].join(" ").toLowerCase();
      return (!search || haystack.includes(search)) && (!filter || String(order.status || "pending").toLowerCase() === filter);
    });
    body.replaceChildren();
    if (!filtered.length) {
      const row = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 8;
      td.textContent = orders.length ? "No orders match this search or status." : "No order records found in Firestore yet.";
      row.appendChild(td);
      body.appendChild(row);
      return;
    }
    filtered.forEach(order => {
      const row = document.createElement("tr");
      cell(row, orderNumber(order));
      cell(row, order.ownerUid || "—");
      cell(row, orderItems(order));
      cell(row, orderTotal(order));
      cell(row, orderDate(order.createdAt || order.orderDate));
      const statusCell = cell(row, String(order.status || "pending").toLowerCase());
      const badge = document.createElement("span");
      badge.className = "pill " + (order.status === "completed" ? "active" : order.status === "cancelled" ? "suspended" : "pending");
      badge.textContent = String(order.status || "pending").toUpperCase();
      statusCell.replaceChildren(badge);
      cell(row, order.trackingReference || "—");
      const actionCell = document.createElement("td");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "row-action";
      button.textContent = "View / update";
      button.addEventListener("click", () => openOrder(order));
      actionCell.appendChild(button);
      row.appendChild(actionCell);
      body.appendChild(row);
    });
  }
  function openOrder(order) {
    selectedOrder = order;
    document.getElementById("order-detail-number").textContent = orderNumber(order);
    document.getElementById("order-detail-owner").textContent = order.ownerUid || "—";
    document.getElementById("order-detail-items").textContent = orderItems(order);
    document.getElementById("order-detail-total").textContent = orderTotal(order);
    document.getElementById("order-status").value = allowedStatuses.includes(String(order.status || "pending").toLowerCase()) ? String(order.status || "pending").toLowerCase() : "pending";
    document.getElementById("order-tracking").value = String(order.trackingReference || "");
    dialog.showModal();
  }
  function closeDialog() {
    if (dialog.open) dialog.close();
    selectedOrder = null;
  }
  document.getElementById("close-order-dialog")?.addEventListener("click", closeDialog);
  document.getElementById("cancel-order")?.addEventListener("click", closeDialog);
  dialog.addEventListener("click", event => { if (event.target === dialog) closeDialog(); });
  document.getElementById("orders-search")?.addEventListener("input", render);
  document.getElementById("orders-status-filter")?.addEventListener("change", render);

  async function loadOrders(user) {
    statusEl.textContent = "LOADING";
    body.innerHTML = '<tr><td colspan="8">Loading orders from Firebase…</td></tr>';
    try {
      const token = await user.getIdTokenResult(true);
      if (token.claims.admin !== true) throw new Error("Administrator permission is required.");
      const snapshot = await getDocs(query(collection(db, "orders"), limit(100)));
      orders = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
      orders.sort((a, b) => {
        const dateA = a.createdAt?.toMillis?.() ?? new Date(a.createdAt || a.orderDate || 0).getTime();
        const dateB = b.createdAt?.toMillis?.() ?? new Date(b.createdAt || b.orderDate || 0).getTime();
        return dateB - dateA;
      });
      statusEl.textContent = "LIVE FIRESTORE · " + orders.length;
      render();
    } catch (error) {
      orders = [];
      statusEl.textContent = "UNAVAILABLE";
      body.innerHTML = '<tr><td colspan="8">Orders could not be loaded. Check Firestore database setup and deployed security rules.</td></tr>';
      setFeedback(error?.message || "Could not load orders.", true);
    }
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!selectedOrder) return;
    const user = auth.currentUser;
    if (!user) { setFeedback("Please sign in again.", true); return; }
    const status = document.getElementById("order-status").value;
    const trackingReference = document.getElementById("order-tracking").value.trim();
    if (!allowedStatuses.includes(status)) { setFeedback("Choose a valid order status.", true); return; }
    const saveButton = document.getElementById("save-order");
    saveButton.disabled = true;
    try {
      const token = await user.getIdTokenResult(true);
      if (token.claims.admin !== true) throw new Error("Administrator permission is required.");
      await updateDoc(doc(db, "orders", selectedOrder.id), {
        status,
        trackingReference,
        updatedAt: serverTimestamp()
      });
      selectedOrder.status = status;
      selectedOrder.trackingReference = trackingReference;
      selectedOrder.updatedAt = new Date();
      render();
      setFeedback("Order " + orderNumber(selectedOrder) + " updated in Firestore.");
      closeDialog();
    } catch (error) {
      setFeedback(error?.message || "Order update failed. Check Firestore rules.", true);
    } finally {
      saveButton.disabled = false;
    }
  });
  onAuthStateChanged(auth, user => {
    if (!user) {
      statusEl.textContent = "SIGN IN REQUIRED";
      body.innerHTML = '<tr><td colspan="8">Sign in with an authorized administrator account.</td></tr>';
      return;
    }
    loadOrders(user);
  });
}
