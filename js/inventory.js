const MANAGER_EMAIL_KEY = "changgojigi_manager_email";

document.addEventListener("DOMContentLoaded", () => {
  renderItemSelect();
  renderLogTable();
  loadManagerEmail();

  document.getElementById("item-form").addEventListener("submit", onItemSubmit);
  document.getElementById("log-form").addEventListener("submit", onLogSubmit);
  document
    .getElementById("save-manager-email")
    .addEventListener("click", onSaveManagerEmail);
});

function renderItemSelect() {
  const select = document.getElementById("log-item");
  const items = getItems();
  const current = select.value;
  select.innerHTML =
    '<option value="">품목을 선택하세요</option>' +
    items
      .map(
        (it) =>
          `<option value="${it.id}">${escapeHtml(it.name)} (현재 ${it.qty}개)</option>`
      )
      .join("");
  if (current) select.value = current;
}

function renderLogTable() {
  const logs = getLogs();
  const body = document.getElementById("log-table-body");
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

function onItemSubmit(e) {
  e.preventDefault();
  const notice = document.getElementById("item-form-notice");
  notice.innerHTML = "";

  const name = document.getElementById("item-name").value.trim();
  const qty = document.getElementById("item-qty").value;
  const threshold = document.getElementById("item-threshold").value;

  if (!name) {
    notice.innerHTML = `<div class="notice notice-error">품목명을 입력해주세요.</div>`;
    return;
  }

  addItem({ name, qty, threshold });
  e.target.reset();
  document.getElementById("item-qty").value = 0;
  document.getElementById("item-threshold").value = 0;
  notice.innerHTML = `<div class="notice notice-success">"${escapeHtml(
    name
  )}" 품목이 등록되었습니다.</div>`;
  renderItemSelect();
}

function onLogSubmit(e) {
  e.preventDefault();
  const notice = document.getElementById("log-form-notice");
  notice.innerHTML = "";

  const itemId = document.getElementById("log-item").value;
  const amount = Number(document.getElementById("log-amount").value);
  const memo = document.getElementById("log-memo").value.trim();
  const type = e.submitter && e.submitter.dataset.type === "out" ? "out" : "in";

  if (!itemId) {
    notice.innerHTML = `<div class="notice notice-error">품목을 선택해주세요.</div>`;
    return;
  }
  if (!amount || amount <= 0) {
    notice.innerHTML = `<div class="notice notice-error">수량을 1 이상 입력해주세요.</div>`;
    return;
  }

  const item = getItemById(itemId);
  if (!item) {
    notice.innerHTML = `<div class="notice notice-error">품목을 찾을 수 없습니다. 새로고침 후 다시 시도해주세요.</div>`;
    return;
  }

  const delta = type === "in" ? amount : -amount;
  const updated = updateItemQty(itemId, delta);
  addLog({ itemId, itemName: item.name, type, amount, memo });

  notice.innerHTML = `<div class="notice notice-success">${escapeHtml(item.name)} ${
    type === "in" ? "입고" : "출고"
  } ${amount}건이 기록되었습니다. (현재 재고: ${updated.qty})</div>`;

  e.target.reset();
  renderItemSelect();
  renderLogTable();

  if (type === "out" && isLowStock(updated)) {
    triggerLowStockAlert(updated);
  }
}

function loadManagerEmail() {
  const email = localStorage.getItem(MANAGER_EMAIL_KEY) || "";
  document.getElementById("manager-email").value = email;
}

function onSaveManagerEmail() {
  const email = document.getElementById("manager-email").value.trim();
  const notice = document.getElementById("manager-notice");
  if (!email) {
    notice.innerHTML = `<div class="notice notice-error">이메일을 입력해주세요.</div>`;
    return;
  }
  localStorage.setItem(MANAGER_EMAIL_KEY, email);
  notice.innerHTML = `<div class="notice notice-success">담당자 이메일이 저장되었습니다.</div>`;
}

async function triggerLowStockAlert(item) {
  const notice = document.getElementById("log-form-notice");
  const toEmail = localStorage.getItem(MANAGER_EMAIL_KEY);
  if (!toEmail) {
    notice.innerHTML += `<div class="notice notice-info">⚠️ 재고부족 상태입니다. 담당자 이메일을 설정하면 자동 알림을 받을 수 있습니다.</div>`;
    return;
  }

  const subject = `[창고지기] "${item.name}" 재고부족 알림`;
  const body = `${item.name}의 현재 재고가 ${item.qty}개로, 설정된 안전재고(${item.threshold}개) 이하로 떨어졌습니다. 재고 확인 및 구매를 검토해주세요.`;

  try {
    const res = await fetch("/api/send-alert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toEmail, subject, body }),
    });
    if (!res.ok) throw new Error("send-alert failed: " + res.status);
    notice.innerHTML += `<div class="notice notice-info">📧 재고부족 알림 메일을 담당자(${escapeHtml(
      toEmail
    )})에게 발송했습니다.</div>`;
  } catch (err) {
    notice.innerHTML += `<div class="notice notice-error">재고부족 알림 메일 발송에 실패했습니다. (배포 후 RESEND_API_KEY 환경변수 설정이 필요합니다)</div>`;
  }
}
