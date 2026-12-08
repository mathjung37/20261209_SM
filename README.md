# 학교 행사자료 정리 웹앱

공문과 학생 명단 파일을 한 번에 업로드하면 OpenAI API가 행사 정보와 날짜·활동별 학생 명단을 추출하고, 지정된 Google 스프레드시트에 행사별 탭을 생성합니다. 프론트엔드는 GitHub Pages, 백엔드는 Cloud Run에 배포하도록 분리되어 있습니다.

## 지원 파일

- PDF
- PNG, JPG, WEBP
- HWPX
- XLSX

## 로컬 실행

1. `.env.local`의 `OPENAI_API_KEY`에 OpenAI API 키를 입력합니다.
2. 의존성을 설치합니다.
3. 프론트엔드와 백엔드를 각각 실행합니다.

```powershell
npm install
npm run dev
npm run dev:server
```

브라우저에서 `http://localhost:3000`을 엽니다. 백엔드는 `http://localhost:8080`에서 실행됩니다.

## 배포 구조

- `npm run build` 결과물인 `out/`은 GitHub Pages에 배포합니다.
- `Dockerfile`은 Cloud Run 백엔드 배포에 사용합니다.
- GitHub 저장소 변수 `NEXT_PUBLIC_API_BASE_URL`에 Cloud Run 주소를 등록합니다.
- Cloud Run의 `CORS_ORIGIN`에는 실제 GitHub Pages 주소를 등록합니다.

## Google 인증

로컬 개발에서는 Google Cloud CLI의 서비스 계정 대행 토큰을 사용합니다. JSON 서비스 계정 키는 사용하지 않습니다. Cloud Run 배포 시에는 해당 서비스에 `school-event-sheet-writer` 서비스 계정을 직접 연결하고 `GOOGLE_AUTH_MODE=adc`로 설정합니다.

## 보안

- `.env.local`은 Git에 포함되지 않습니다.
- 테스트 및 운영 버전 모두 사용자 로그인이 없습니다.
- 배포 주소를 아는 사람은 누구나 파일을 업로드하고 OpenAI API 사용 및 시트 기록을 실행할 수 있습니다.
- 기본 파일 크기·개수 제한과 IP별 시간당 요청 제한을 적용합니다. 운영 배포 시 Cloud Armor 등 인프라 수준의 속도 제한을 추가하는 것이 안전합니다.
