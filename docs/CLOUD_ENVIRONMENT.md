# 클라우드 환경 실행 기록

작업 경로: `/workspace/AI-English-Learning-From-Figma`.
원본 참고 경로: `/workspace/AI-Learning-Chinese-Version` (변경 없음).
기존 격리 환경의 체크아웃을 사용합니다. 사용자가 요청하지 않는 한 Git worktree를 만들지 않습니다.

검증한 런타임: Node.js 24.22.1, npm 11.9.0, Chromium `/usr/bin/chromium`.
원본의 Node.js 24.x 요구사항과 잠금 파일을 유지합니다.

## 의존성 준비

```bash
set -euo pipefail
cd /workspace/AI-English-Learning-From-Figma
node -e "if (Number(process.versions.node.split('.')[0]) !== 24) throw new Error('Node.js 24.x is required');"
npm ci --cache /workspace/.npm-cache
npm run db:seed
```

기본 로컬 모드에는 API 키가 필요하지 않습니다. 원격 AI는 선택 사항입니다.

## 새 작업에서 시작

설치된 의존성과 `.data/` DB는 유지할 수 있지만 서버 프로세스는 다시 시작해야 합니다.

```bash
cd /workspace/AI-English-Learning-From-Figma
npm run dev
```

내부 확인: `curl -fsS http://127.0.0.1:3000/api/health`가 `status: ok`, `release: figma-adventures-v1`을 반환해야 합니다. 브라우저에서 홈 화면 및 `/api/adventure/session`의 응답, 주제 이동을 확인합니다. 온보딩 화면에서는 localhost를 공개 미리보기 링크로 제공하지 않습니다.

검증:

```bash
npm test
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:e2e
```

운영 빌드: 이 작업에서 시작한 개발 서버만 종료한 뒤 `npm run build`, 이어서 `npm start`를 실행합니다. 동일한 `.next` 경로에서 dev 서버와 build를 동시에 실행하지 마세요.

## 설정 저장 상태

환경 플랫폼의 초안 조회·저장이 `INVALID_ARGUMENT`으로 실패했습니다. `install_script`와 `start_skill`의 플랫폼 저장 여부는 **확인되지 않았습니다**. 위 문서는 저장소에 보존한 재현 절차입니다. 환경 게시(Publish)와 Render 서비스 생성·배포는 수행하지 않았습니다. 이후 데모 배포 요청에 따라 GitHub의 `main` 브랜치에는 코드를 업로드했습니다.

이 문서와 실제 명령 실행은 환경 설정 게시나 새 작업 스냅샷 복원 성공을 의미하지 않습니다.

## 원본 이미지 적용

Figma.zip의 원본 PNG 31장을 `public/artwork/`에 복사했습니다. 파일 출처와 해시: `public/artwork/manifest.json`. 이미지 상태 선택: `lib/artwork.ts`. 추가 패키지나 환경 변수는 필요하지 않습니다.
