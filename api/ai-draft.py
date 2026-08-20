"""
POST /api/ai-draft
재고부족 품목 정보를 받아 Gemini API로 구매요청 이메일 초안(제목/본문)을 생성해 반환한다.

Request JSON: { itemName, currentQty, threshold, manager, note }
Response JSON: { subject, body }
"""

import json
import os
import re
from http.server import BaseHTTPRequestHandler

from google import genai
from google.genai import types

MODEL_NAME = "gemini-2.5-flash"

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


class handler(BaseHTTPRequestHandler):
    def _send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
            raw = self.rfile.read(length) if length > 0 else b"{}"
            data = json.loads(raw or b"{}")
        except (ValueError, json.JSONDecodeError):
            self._send_json(400, {"error": "요청 본문을 해석할 수 없습니다."})
            return

        item_name = (data.get("itemName") or "").strip()
        if not item_name:
            self._send_json(400, {"error": "품목명이 필요합니다."})
            return

        data.setdefault("currentQty", "알 수 없음")
        data.setdefault("threshold", "알 수 없음")

        api_key = os.environ.get("GEMINI_API_KEY")
        if not api_key:
            self._send_json(500, {"error": "서버에 GEMINI_API_KEY가 설정되어 있지 않습니다."})
            return

        try:
            client = genai.Client(api_key=api_key)
            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=build_user_prompt(data),
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_PROMPT,
                    response_mime_type="application/json",
                    max_output_tokens=600,
                ),
            )
            text = response.text
        except Exception as exc:  # noqa: BLE001 - 클라이언트에 안전한 오류만 전달
            self._send_json(502, {"error": f"AI 요청 중 오류가 발생했습니다: {exc}"})
            return

        parsed = extract_json(text)
        if not parsed or "subject" not in parsed or "body" not in parsed:
            # JSON 파싱 실패 시 최소한의 대체 응답 제공
            parsed = {
                "subject": f"[재고부족 알림] {item_name} 구매요청",
                "body": (text or "").strip()
                or f"{item_name}의 재고가 부족합니다. 구매를 검토해주세요.",
            }

        self._send_json(200, {"subject": parsed["subject"], "body": parsed["body"]})

    def do_GET(self):
        self._send_json(405, {"error": "POST 요청만 지원합니다."})
