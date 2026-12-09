# 학교 행사자료 정리 웹앱

공문과 학생 명단 파일을 한 번에 업로드하면 OpenAI API가 행사 정보와 날짜·활동별 학생 명단을 추출하고, 지정된 Google 스프레드시트에 행사별 탭을 생성합니다. 프론트엔드는 GitHub Pages, 기본 백엔드는 Google Apps Script를 사용합니다. 기존 Cloud Run 백엔드는 대체 수단으로 유지합니다.

스프레드시트의 첫 번째 `학생별 참여현황` 탭에는 재학생 명단을 기준으로 행사별 참여 이력이 자동 누적됩니다. 학반번호를 우선 대조하고, 학반번호가 없을 때는 동명이인이 아닌 이름만 대조합니다. 학생 개인정보는 공개 GitHub 저장소의 코드에 포함하지 않고 이 Google Sheet 안에서만 기준 명단으로 관리합니다.

## 지원 파일

- PDF
- PNG, JPG, WEBP
- HWPX
- DOCX
- XLSX

## 로컬 실행

1. 의존성을 설치합니다.
2. 프론트엔드를 실행합니다. `.env.local`의 `NEXT_PUBLIC_API_BASE_URL`은 배포된 Apps Script 주소를 사용합니다.

```powershell
npm install
npm run dev
```

브라우저에서 `http://localhost:3000`을 엽니다. OpenAI API 키는 프론트엔드가 아니라 Apps Script의 `OPENAI_API_KEY` 스크립트 속성에 보관합니다.

## 배포 구조

- `npm run build` 결과물인 `out/`은 GitHub Pages에 배포합니다.
- `Dockerfile`은 Cloud Run 백엔드 배포에 사용합니다.
- GitHub Pages 빌드는 `.github/workflows/deploy-pages.yml`에 설정된 Apps Script 웹앱 주소를 사용합니다.
- 기존 Cloud Run 서버 코드는 대체 수단으로 유지됩니다.
- Cloud Run으로 되돌릴 때는 `NEXT_PUBLIC_API_BASE_URL`과 `CORS_ORIGIN`을 해당 배포 주소에 맞게 변경합니다.

## Google 인증과 Apps Script

Apps Script 웹앱은 배포 소유자인 `mathjung@senedu.kr` 계정 권한으로 대상 스프레드시트에 기록합니다. JSON 서비스 계정 키는 사용하지 않습니다. Cloud Run 대체 백엔드를 다시 배포할 때는 `school-event-sheet-writer` 서비스 계정과 `GOOGLE_AUTH_MODE=adc` 설정을 사용합니다.

## 보안

- `.env.local`은 Git에 포함되지 않습니다.
- 테스트 및 운영 버전 모두 사용자 로그인이 없습니다.
- 배포 주소를 아는 사람은 누구나 파일을 업로드하고 OpenAI API 사용 및 시트 기록을 실행할 수 있습니다.
- 파일은 한 번에 최대 10개, 파일 하나당 12MB, 전체 20MB로 제한합니다.
- Apps Script가 접수번호를 먼저 발급하며, 같은 브라우저에서 페이지를 다시 열면 진행 중인 접수 상태를 복구합니다.
- 접수 후 파일 전송이 2분 안에 끝나지 않거나 분석 상태가 7분을 넘으면 원인과 재시도 방법을 안내합니다.
- 공개 업로드 버전은 주소를 아는 사람이 API 비용을 발생시킬 수 있으므로 시연 후에는 학교 계정 로그인 또는 별도 접근 제한을 추가하는 것이 안전합니다.
