"""
POST /api/send-alert
재고부족 알림 또는 AI 구매요청 초안 메일을 Resend API를 통해 발송한다.

Request JSON: { toEmail, subject, body }
Response JSON: { ok: true } 또는 { error }
"""

import json
import os
from http.server import BaseHTTPRequestHandler

import requests

RESEND_ENDPOINT = "https://api.resend.com/emails"
REQUEST_TIMEOUT_SECONDS = 8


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

        to_email = (data.get("toEmail") or "").strip()
        subject = (data.get("subject") or "").strip()
        body_text = (data.get("body") or "").strip()

        if not to_email or not subject or not body_text:
            self._send_json(400, {"error": "toEmail, subject, body는 모두 필수입니다."})
            return

        api_key = os.environ.get("RESEND_API_KEY")
        from_email = os.environ.get("ALERT_FROM_EMAIL", "onboarding@resend.dev")
        if not api_key:
            self._send_json(500, {"error": "서버에 RESEND_API_KEY가 설정되어 있지 않습니다."})
            return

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
            self._send_json(502, {"error": f"메일 발송 서비스 호출 중 오류가 발생했습니다: {exc}"})
            return

        if resp.status_code >= 400:
            self._send_json(
                resp.status_code,
                {"error": f"메일 발송에 실패했습니다: {resp.text}"},
            )
            return

        self._send_json(200, {"ok": True})

    def do_GET(self):
        self._send_json(405, {"error": "POST 요청만 지원합니다."})
