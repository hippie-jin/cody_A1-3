/* 창고지기 공통 유틸: localStorage 기반 데이터 저장소 + 네비게이션 */

const STORAGE_KEYS = {
  ITEMS: "changgojigi_items",
  LOGS: "changgojigi_logs",
};

/* ---------- 네비게이션 ---------- */
function initNav() {
  const path = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".main-nav a").forEach((a) => {
    if (a.getAttribute("href") === path) {
      a.classList.add("active");
    }
  });

  const toggle = document.querySelector(".nav-toggle");
  const nav = document.querySelector(".main-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", () => nav.classList.toggle("open"));
  }
}

/* ---------- 품목 (Items) ----------
 * Item: { id, name, threshold, qty, createdAt }
 */
function getItems() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.ITEMS)) || [];
  } catch (e) {
    return [];
  }
}

function saveItems(items) {
  localStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(items));
}

function addItem({ name, threshold, qty }) {
  const items = getItems();
  const item = {
    id: "item_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
    name: name.trim(),
    threshold: Number(threshold) || 0,
    qty: Number(qty) || 0,
    createdAt: new Date().toISOString(),
  };
  items.push(item);
  saveItems(items);
  return item;
}

function getItemById(id) {
  return getItems().find((it) => it.id === id) || null;
}

function updateItemQty(id, delta) {
  const items = getItems();
  const item = items.find((it) => it.id === id);
  if (!item) return null;
  item.qty = Math.max(0, item.qty + delta);
  saveItems(items);
  return item;
}

function isLowStock(item) {
  return item.qty <= item.threshold;
}

/* ---------- 입출고 기록 (Logs) ----------
 * Log: { id, itemId, itemName, type: 'in'|'out', amount, memo, createdAt }
 */
function getLogs() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.LOGS)) || [];
  } catch (e) {
    return [];
  }
}

function saveLogs(logs) {
  localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(logs));
}

function addLog({ itemId, itemName, type, amount, memo }) {
  const logs = getLogs();
  const log = {
    id: "log_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
    itemId,
    itemName,
    type,
    amount: Number(amount),
    memo: memo || "",
    createdAt: new Date().toISOString(),
  };
  logs.unshift(log);
  saveLogs(logs);
  return log;
}

/* ---------- 포맷 유틸 ---------- */
function formatDate(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

document.addEventListener("DOMContentLoaded", initNav);
