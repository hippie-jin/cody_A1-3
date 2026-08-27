"""
창고지기 백엔드 (Vercel Python 프레임워크 프리셋 - Flask)

정적 프론트엔드(HTML/CSS/JS)를 그대로 서빙하면서, 아래 두 API를 함께 제공한다.
POST /api/ai_draft   - 재고부족 품목 정보를 받아 Gemini API로 구매요청 이메일 초안(제목/본문) 생성
POST /api/send_alert - Resend API로 재고부족/구매요청 알림 메일 발송
"""

import json
import os
import re

import requests
from flask import Flask, abort, jsonify, request, send_from_directory
from google import genai
from google.genai import types

app = Flask(__name__)

FRONTEND_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_NAME = "gemini-3.6-flash"
RESEND_ENDPOINT = "https://api.resend.com/emails"
REQUEST_TIMEOUT_SECONDS = 8

SYSTEM_PROMPT = (
    "당신은 통합창고 재고 관리 담당자를 돕는 비서입니다. "
    "재고가 부족한 품목 정보를 받아, 구매 담당자에게 보낼 정중하고 간결한 "
    "한국어 업무 이메일 초안을 작성합니다. "
    '반드시 {"subject": "이메일 제목", "body": "이메일 본문"} 형태의 JSON으로만 응답하세요.'
)


def build_user_prompt(data):
    lines = [
        f"품목명: {data['itemName']}",
        f"현재 재고수량: {data['currentQty']}",
        f"설정된 안전재고(임계값): {data['threshold']}",
    ]
    if data.get("manager"):
        lines.append(f"수신 담당자: {data['manager']}")
    if data.get("note"):
        lines.append(f"추가 메모: {data['note']}")
    lines.append("위 정보를 바탕으로 구매요청 이메일 제목과 본문을 JSON으로 작성해주세요.")
    return "\n".join(lines)


def extract_json(text):
    """Gemini 응답에서 JSON 객체만 최대한 안전하게 추출한다."""
    try:
        return json.loads(text)
    except (json.JSONDecodeError, TypeError):
        pass
    match = re.search(r"\{.*\}", text or "", re.DOTALL)
    if match:
        try:
            return json.loads(match.group(0))
        except json.JSONDecodeError:
            pass
    return None


@app.post("/api/ai_draft")
def ai_draft():
    data = request.get_json(silent=True) or {}

    item_name = (data.get("itemName") or "").strip()
    if not item_name:
        return jsonify({"error": "품목명이 필요합니다."}), 400

    data.setdefault("currentQty", "알 수 없음")
    data.setdefault("threshold", "알 수 없음")

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        return jsonify({"error": "서버에 GEMINI_API_KEY가 설정되어 있지 않습니다."}), 500

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=build_user_prompt(data),
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                response_mime_type="application/json",
                max_output_tokens=2048,
            ),
        )
        text = response.text
    except Exception as exc:  # noqa: BLE001 - 클라이언트에 안전한 오류만 전달
        return jsonify({"error": f"AI 요청 중 오류가 발생했습니다: {exc}"}), 502

    parsed = extract_json(text)
    if not parsed or "subject" not in parsed or "body" not in parsed:
        # JSON 파싱 실패 시 최소한의 대체 응답 제공
        parsed = {
            "subject": f"[재고부족 알림] {item_name} 구매요청",
            "body": (text or "").strip()
            or f"{item_name}의 재고가 부족합니다. 구매를 검토해주세요.",
        }

    return jsonify({"subject": parsed["subject"], "body": parsed["body"]})


@app.post("/api/send_alert")
def send_alert():
    data = request.get_json(silent=True) or {}

    to_email = (data.get("toEmail") or "").strip()
    subject = (data.get("subject") or "").strip()
    body_text = (data.get("body") or "").strip()

    if not to_email or not subject or not body_text:
        return jsonify({"error": "toEmail, subject, body는 모두 필수입니다."}), 400

    api_key = os.environ.get("RESEND_API_KEY")
    from_email = os.environ.get("ALERT_FROM_EMAIL", "onboarding@resend.dev")
    if not api_key:
        return jsonify({"error": "서버에 RESEND_API_KEY가 설정되어 있지 않습니다."}), 500

    try:
        resp = requests.post(
            RESEND_ENDPOINT,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "from": from_email,
                "to": [to_email],
                "subject": subject,
                "text": body_text,
            },
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
    except requests.RequestException as exc:
        return jsonify({"error": f"메일 발송 서비스 호출 중 오류가 발생했습니다: {exc}"}), 502

    if resp.status_code >= 400:
        return jsonify({"error": f"메일 발송에 실패했습니다: {resp.text}"}), resp.status_code

    return jsonify({"ok": True})


@app.route("/", defaults={"path": "index.html"})
@app.route("/<path:path>")
def serve_frontend(path):
    """정적 프론트엔드(HTML/CSS/JS/이미지) 파일을 그대로 서빙한다."""
    if path.startswith("api/"):
        abort(404)
    full_path = os.path.join(FRONTEND_DIR, path)
    if os.path.isfile(full_path):
        return send_from_directory(FRONTEND_DIR, path)
    abort(404)
