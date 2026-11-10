# Render에서 새 데모 만들기

새 프로젝트 저장소: https://github.com/sojungkang02/AI-English-Learning-From-Figma
배포 브랜치: `main`
설정 파일: 저장소 루트의 `render.yaml`

[이 저장소로 Render 배포 시작](https://render.com/deploy?repo=https://github.com/sojungkang02/AI-English-Learning-From-Figma)

위 링크가 저장소 선택 화면으로 이동하거나 권한을 요청하면 아래 절차를 따르세요.

## Render에서 할 일

1. https://dashboard.render.com 에 로그인합니다.
2. **New + → Blueprint**를 누릅니다.
3. `sojungkang02/AI-English-Learning-From-Figma` 저장소를 연결합니다. 목록에 없다면 Render의 GitHub 저장소 접근 설정에서 이 저장소를 허용합니다.
4. 브랜치를 `main`으로 선택하고 `render.yaml`을 사용합니다.
5. 무료 서비스 `comiclingo-figma`를 확인하고 **Deploy Blueprint / Apply**를 누릅니다. 버튼 이름은 화면 버전에 따라 다를 수 있습니다.
6. 배포 상태가 **Live**가 되면 서비스 화면에 표시되는 `https://…onrender.com` 주소를 엽니다. 실제 주소는 Render가 생성합니다.

새 서비스를 만들기 때문에 기존 `comiclingo-demo` 사이트의 설정이나 데이터는 변경하지 않습니다. 이름이 이미 사용 중이면 새 이름을 선택해도 됩니다.

## 설정 파일 내용

- Runtime: Node.js 24.x
- Plan: Free
- Build: `npm ci --include=dev && npm run build`
- Start: `npm run db:seed && npm start`
- Health: `/api/health`
- `LLM_PROVIDER=mock`, `IMAGE_PROVIDER=local`: API 키 없이 이용하는 로컬 데모
- `DATA_DIR=/tmp/comiclingo`: 데모용 로컬 SQLite

**별도 유료 AI API 키는 필요하지 않습니다.** 실제 외부 AI 생성은 이 무료 데모와 별도 설정입니다.

## 확인

- 홈에 원본 숲 이미지가 표시됩니다.
- 주제 학습에 원본 주제 이미지 3장과 그림체 예시 4장이 표시됩니다.
- 만화 읽기 → 빈칸 선택 → 직접 철자 입력 후 포인트와 복습 단어가 저장됩니다.
- 펫 방·감정·레벨·상점 이미지가 로드됩니다.
- `/api/health`의 `status`가 `ok`, `release`가 `figma-adventures-v1`입니다.

무료 서비스는 비활성 상태에서 중지되어 첫 접속이 느릴 수 있습니다. `/tmp`의 학습·포인트·펫 데이터는 재배포·재시작 시 초기화될 수 있으므로 중요한 기록을 장기 보관하는 운영 서비스로 사용하지 마세요. 영구 보관이 필요하면 영구 디스크나 운영 DB를 별도로 준비해야 합니다.

이 환경에서는 로컬 운영 빌드와 브라우저 기능을 검증했습니다. Render 계정의 실제 서비스 생성과 원격 배포 성공은 별도 확인이 필요합니다.
