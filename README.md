# 창고지기 (ChanggoJigi)

통합창고의 입고·출고를 종이 기록지 대신 웹에서 관리하고, 품목별 안전재고 수량 아래로 재고가 떨어지면 담당자에게 이메일로 알림을 보내는 웹 서비스입니다. AI(Gemini API)가 재고부족 상황에 맞는 구매요청 이메일 초안을 자동으로 작성해줍니다.

## 배포 URL

**https://cody-a1-3.vercel.app**

## 서비스 소개

- **누구를 위한 서비스인가요?** 통합창고를 운영하는 현장 관리자, 구매 담당자
- **무엇을 해결하나요?** 종이 기록지로 입출고를 관리하면서 재고부족을 뒤늦게 발견하는 문제를 줄이고, 부족 상황 발생 시 담당자에게 알림과 구매요청 메일 초안까지 자동으로 제공합니다.
- **페이지 구성**
  - `index.html` — 대시보드 (전체 재고 현황, 재고부족 배너, 최근 입출고)
  - `inventory.html` — 입출고 관리 (품목 등록, 안전재고 설정, 입고/출고 기록, 담당자 이메일 설정)
  - `ai-assist.html` — AI 구매요청 도우미 (Gemini가 이메일 초안 생성 → 검토 후 발송)
  - `about.html` — 서비스 소개 및 FAQ

## 기술 스택

| 영역 | 기술 |
|---|---|
| 프론트엔드 | 순수 HTML / CSS / JavaScript (프레임워크 미사용) |
| 백엔드 | Vercel Functions (Python, Flask - `app.py`) |
| AI | Google Gemini API (`gemini-2.5-flash`) |
| 이메일 발송 | Resend API |
| 데이터 저장 | 브라우저 `localStorage` (품목/입출고 기록, 데모·과제 범위) |
| 배포 | Vercel |

## 프로젝트 구조

```
├── index.html / inventory.html / ai-assist.html / about.html
├── css/style.css
├── js/
│   ├── common.js       # localStorage 데이터 유틸, 네비게이션
│   ├── dashboard.js
│   ├── inventory.js
│   └── ai-assist.js
├── app.py                 # Flask 앱: 정적 프론트 서빙 + API
│   ├── POST /api/ai_draft    - Gemini로 구매요청 메일 초안 생성
│   └── POST /api/send_alert  - Resend로 이메일 발송
├── docs/서비스기획서.md
├── requirements.txt
└── .env.example
```

## 로컬 실행 방법

정적 페이지(HTML/CSS/JS)는 브라우저에서 바로 열어도 되지만, `/api` 서버리스 함수까지 함께 테스트하려면 Vercel CLI를 사용합니다.

```bash
npm install -g vercel      # 최초 1회
pip install -r requirements.txt
vercel dev                 # 로컬에서 프론트+백엔드 함께 실행
```

`vercel dev` 실행 전, 아래 "환경 변수 설정" 항목을 참고해 `.env` 파일을 준비하세요.

## 환경 변수 설정

API 키는 절대 코드나 README, 스크린샷에 직접 노출하지 않고 환경 변수로만 관리합니다. `.env.example`을 참고해 `.env` 파일을 만들고 실제 값을 채워 넣으세요(`.env`는 `.gitignore`에 포함되어 커밋되지 않습니다).

| 변수명 | 설명 | 발급처 |
|---|---|---|
| `GEMINI_API_KEY` | AI 구매요청 초안 생성용 Gemini API 키 | https://aistudio.google.com/apikey (무료 발급) |
| `RESEND_API_KEY` | 재고부족/구매요청 이메일 발송용 Resend API 키 | https://resend.com (무료 티어 제공) |
| `ALERT_FROM_EMAIL` | 발신자 이메일 (도메인 미인증 시 기본값 사용 가능) | 기본값: `onboarding@resend.dev` |

로컬 개발: `.env` 파일에 위 값을 채워 넣습니다.
배포 환경: Vercel 대시보드 → 프로젝트 → **Settings → Environment Variables**에 동일한 키/값을 등록합니다.

> ⚠️ API 키가 노출되었다고 의심되면 즉시 해당 콘솔(Google AI Studio / Resend)에서 키를 폐기하고 재발급하며, 실수로 커밋된 이력이 있다면 정리해야 합니다.

## 배포 방법 (GitHub → Vercel)

1. 이 프로젝트 폴더에서 Git 저장소를 초기화하고 GitHub에 새 저장소를 만들어 push합니다.
   ```bash
   git init
   git add .
   git commit -m "Initial commit: 창고지기 웹 서비스"
   git branch -M main
   git remote add origin https://github.com/<your-id>/changgojigi.git
   git push -u origin main
   ```
2. [vercel.com](https://vercel.com) 에 로그인 → **Add New Project** → 방금 만든 GitHub 저장소 선택 → Import.
3. Vercel이 `app.py`(Flask)를 Python 함수 엔트리포인트로 인식합니다(별도 빌드 설정 불필요). `app.py`가 API 처리와 정적 프론트엔드 파일 서빙을 함께 담당합니다.
4. **Environment Variables**에 `GEMINI_API_KEY`, `RESEND_API_KEY`, `ALERT_FROM_EMAIL`을 등록합니다.
5. **Deploy**를 눌러 배포합니다. 배포가 끝나면 발급된 URL로 접속해 네비게이션 이동, 반응형, AI 기능이 모두 정상 동작하는지 확인합니다.
6. 문제가 발견되면 코드를 수정 후 다시 `git push` 하면 Vercel이 자동으로 재배포합니다.

## AI 기능 사용법

1. `inventory.html`에서 품목을 등록하고 안전재고(임계값)를 설정합니다.
2. 출고를 기록해 재고가 안전재고 이하가 되면(담당자 이메일이 설정된 경우) 자동으로 알림 메일 발송을 시도합니다.
3. `ai-assist.html`에서 재고부족 품목을 선택하면 Gemini가 구매요청 이메일 제목/본문 초안을 생성합니다.
4. 내용을 검토·수정한 뒤 "메일 발송" 버튼으로 실제 발송합니다.

## 증빙 자료 체크리스트

- [ ] 데스크톱 화면 스크린샷 (대시보드 포함)
<img width="1088" height="916" alt="스크린샷 2026-08-28 111252" src="https://github.com/user-attachments/assets/ec8c43f9-4f6d-4586-8c11-60963d1a4676" />
- [ ] 모바일 화면 스크린샷 (개발자도구 반응형 모드 또는 실제 기기)
<img width="603" height="1311" alt="IMG_0981" src="https://github.com/user-attachments/assets/8a341a0e-964d-4b41-b6f5-3310d70d5772" />
- [ ] AI 기능 동작 스크린샷 (입력 → AI 초안 생성 결과)
<img width="1079" height="785" alt="스크린샷 2026-08-28 111413" src="https://github.com/user-attachments/assets/9de6998f-d470-4c81-95b2-9bb8d9b8425f" />
