document.addEventListener("DOMContentLoaded", () => {
  const items = getItems();
  const logs = getLogs();
  const lowItems = items.filter(isLowStock);

  document.getElementById("stat-total-items").textContent = items.length;
  document.getElementById("stat-low-items").textContent = lowItems.length;
  document.getElementById("stat-total-logs").textContent = logs.length;

  renderLowStockBanner(lowItems);
  renderItemTable(items);
  renderRecentLogs(logs.slice(0, 8));
});

function renderLowStockBanner(lowItems) {
  const el = document.getElementById("low-stock-banner");
  if (lowItems.length === 0) {
    el.innerHTML = "";
    return;
  }
  const names = lowItems.map((it) => escapeHtml(it.name)).join(", ");
  el.innerHTML = `
    <div class="alert-banner">
      ⚠️ <strong>재고부족 품목 ${lowItems.length}건</strong> — ${names}
      <br />구매요청 메일 초안이 필요하면 <a href="ai-assist.html">AI 구매요청 도우미</a>를 이용하세요.
    </div>`;
}

function renderItemTable(items) {
  const body = document.getElementById("item-table-body");
  const empty = document.getElementById("item-empty");
  if (items.length === 0) {
    body.innerHTML = "";
    empty.classList.remove("hidden");
    return;
  }
  empty.classList.add("hidden");
  body.innerHTML = items
    .map((it) => {
      const low = isLowStock(it);
      return `
      <tr>
        <td>${escapeHtml(it.name)}</td>
        <td>${it.qty}</td>
        <td>${it.threshold}</td>
        <td><span class="badge ${low ? "badge-low" : "badge-ok"}">${
        low ? "부족" : "정상"
      }</span></td>
      </tr>`;
    })
    .join("");
}

function renderRecentLogs(logs) {
  const body = document.getElementById("recent-log-body");
  const empty = document.getElementById("log-empty");
  if (logs.length === 0) {
    body.innerHTML = "";
    empty.classList.remove("hidden");
    return;
  }
  empty.classList.add("hidden");
  body.innerHTML = logs
    .map(
      (log) => `
      <tr>
        <td>${formatDate(log.createdAt)}</td>
        <td>${escapeHtml(log.itemName)}</td>
        <td><span class="badge ${log.type === "in" ? "badge-in" : "badge-out"}">${
        log.type === "in" ? "입고" : "출고"
      }</span></td>
        <td>${log.amount}</td>
        <td>${escapeHtml(log.memo)}</td>
      </tr>`
    )
    .join("");
}
