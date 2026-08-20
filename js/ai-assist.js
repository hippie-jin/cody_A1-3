const AI_TIMEOUT_MS = 9000;

document.addEventListener("DOMContentLoaded", () => {
  populateItemSelect();
  prefillManagerEmail();

  document.getElementById("ai-form").addEventListener("submit", onGenerateDraft);
  document.getElementById("ai-send-btn").addEventListener("click", onSendMail);
});

function populateItemSelect() {
  const select = document.getElementById("ai-item");
  const lowItems = getItems().filter(isLowStock);
  const allItems = getItems();
  const list = lowItems.length > 0 ? lowItems : allItems;

  if (list.length === 0) {
    select.innerHTML = '<option value="">등록된 품목이 없습니다</option>';
    return;
  }

  select.innerHTML =
    '<option value="">품목을 선택하세요</option>' +
    list
      .map(
        (it) =>
          `<option value="${it.id}">${escapeHtml(it.name)} (재고 ${it.qty} / 안전재고 ${
            it.threshold
          })</option>`
      )
      .join("");
}

function prefillManagerEmail() {
  const email = localStorage.getItem("changgojigi_manager_email");
  if (email) document.getElementById("ai-to").value = email;
}

async function onGenerateDraft(e) {
  e.preventDefault();
  const notice = document.getElementById("ai-form-notice");
  const resultCard = document.getElementById("ai-result-card");
  const btn = document.getElementById("ai-submit-btn");
  const btnLabel = document.getElementById("ai-btn-label");
  notice.innerHTML = "";
  resultCard.classList.add("hidden");

  const itemId = document.getElementById("ai-item").value;
  const manager = document.getElementById("ai-manager").value.trim();
  const note = document.getElementById("ai-note").value.trim();

  // 1) 빈 입력 처리
  if (!itemId) {
    notice.innerHTML = `<div class="notice notice-error">품목을 선택해주세요.</div>`;
    return;
  }

  const item = getItemById(itemId);
  if (!item) {
    notice.innerHTML = `<div class="notice notice-error">품목 정보를 찾을 수 없습니다. 새로고침 후 다시 시도해주세요.</div>`;
    return;
  }

  btn.disabled = true;
  btnLabel.innerHTML = `<span class="spinner"></span> AI가 초안을 작성 중입니다...`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const res = await fetch("/api/ai-draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemName: item.name,
        currentQty: item.qty,
        threshold: item.threshold,
        manager,
        note,
      }),
      signal: controller.signal,
    });

    // 2) API 오류(4xx/5xx) 처리
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || `요청 실패 (status ${res.status})`);
    }

    const data = await res.json();
    document.getElementById("ai-subject").value = data.subject || "";
    document.getElementById("ai-body").value = data.body || "";
    resultCard.classList.remove("hidden");
    notice.innerHTML = `<div class="notice notice-success">AI가 구매요청 메일 초안을 생성했습니다. 내용을 검토 후 발송하세요.</div>`;
  } catch (err) {
    // 3) 지연/타임아웃 처리
    if (err.name === "AbortError") {
      notice.innerHTML = `<div class="notice notice-error">AI 응답이 지연되고 있습니다. 잠시 후 다시 시도해주세요.</div>`;
    } else {
      notice.innerHTML = `<div class="notice notice-error">AI 요청 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요. (${escapeHtml(
        err.message
      )})</div>`;
    }
  } finally {
    clearTimeout(timeoutId);
    btn.disabled = false;
    btnLabel.textContent = "AI 초안 생성";
  }
}

async function onSendMail() {
  const notice = document.getElementById("ai-send-notice");
  notice.innerHTML = "";

  const toEmail = document.getElementById("ai-to").value.trim();
  const subject = document.getElementById("ai-subject").value.trim();
  const body = document.getElementById("ai-body").value.trim();

  if (!toEmail || !subject || !body) {
    notice.innerHTML = `<div class="notice notice-error">수신자 이메일, 제목, 본문을 모두 입력해주세요.</div>`;
    return;
  }

  const btn = document.getElementById("ai-send-btn");
  btn.disabled = true;
  btn.textContent = "발송 중...";

  try {
    const res = await fetch("/api/send-alert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toEmail, subject, body }),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || `발송 실패 (status ${res.status})`);
    }
    notice.innerHTML = `<div class="notice notice-success">메일이 발송되었습니다.</div>`;
  } catch (err) {
    notice.innerHTML = `<div class="notice notice-error">메일 발송 중 오류가 발생했습니다. (${escapeHtml(
      err.message
    )})</div>`;
  } finally {
    btn.disabled = false;
    btn.textContent = "메일 발송";
  }
}
