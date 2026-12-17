> 학교에서 발급한 Paratera 키는 [학교 API 전용 안내](paratera-ko.md)를 따르세요.

# ComicLingo에서 DeepSeek로 첫 만화 만들기

키를 받기 전에는 아무것도 바꾸지 않아도 됩니다. 기본 설정은 mock과 local입니다.
이 버전은 텍스트 생성에만 DeepSeek를 사용합니다. 이미지는 기존 로컬 방식이며 별도 문장 채점도 기존 로컬 방식을 유지합니다.

## 1. 테스트할 서비스 준비

현재 운영 사이트를 그대로 두려면 Render의 New → Web Service에서 같은 GitHub 저장소를 선택하고
브랜치를 `feature/deepseek-text`로 지정합니다. 기존 서비스가 main을 보고 있다면 환경 변수만 바꿔도 새 코드가 적용되지 않습니다.
새 서비스는 Node, 빌드 명령 `npm ci --include=dev && npm run build`, 시작 명령 `npm run db:seed && npm start`,
환경 변수 `NODE_VERSION=24.19.0`, `DATA_DIR=/tmp/comiclingo`를 사용합니다.
새 테스트 서비스에는 기존 기록이 복사되지 않습니다. 무료 Render의 임시 SQLite 기록은 재배포 시 사라질 수 있습니다. Git 브랜치는 코드만 보관합니다.

## 2. 키와 모델 등록

[DeepSeek 플랫폼](https://platform.deepseek.com/)에서 키를 발급하고 사용 가능 잔액을 확인합니다.
[공식 문서](https://api-docs.deepseek.com/)에서 Chat Completions, JSON 출력 및 8192 출력 토큰을 지원하는 모델의 API 이름을 확인합니다.
테스트 서비스의 Environment → Edit에서 아래 네 항목을 입력한 뒤 Save and deploy를 선택합니다.

| 이름 | 입력값 |
|---|---|
| LLM_PROVIDER | deepseek |
| DEEPSEEK_API_KEY | 발급받은 비밀 키 |
| LLM_MODEL | 공식 문서에서 확인한 모델 이름 |
| IMAGE_PROVIDER | local |

키는 Render에만 입력하고 채팅이나 저장소에 올리지 마세요. LLM_BASE_URL과 LLM_API_KEY는 DeepSeek 모드에서 사용하지 않습니다.
아직 앱에 전체 비용 한도가 없습니다. 공개 서비스에서는 다른 사람의 요청도 과금될 수 있으므로 테스트 직전에만 켜고 공급자 측 한도도 확인하세요.

## 3. 확인하고 끄기

1. Live 표시 후 테스트 사이트에서 主题学习 → 生成学习内容로 들어갑니다. 기존 주제 카드 열기는 AI 테스트가 아닙니다.
2. IELTS 또는 TOEFL, 난이도, 단어 5개를 선택합니다. 예시로 海洋污染을 입력하고 한 번만 생성합니다.
3. 영어 대사와 중국어 번역이 포함된 6컷을 확인하고 开始四步练习를 눌러 연습이 열리는지 확인합니다.
4. Render의 Logs에서 해당 시각에 `[ComicLingo] DeepSeek text validated`가 표시되면 텍스트 검증을 통과한 것입니다. DeepSeek 사용 내역도 확인합니다.
5. 테스트 후 LLM_PROVIDER를 mock으로 되돌리고 저장 및 재배포합니다. 사용하지 않는 키는 삭제하세요.

한 편에는 기본 5번의 텍스트 요청이 필요하며 재시도 시 최대 10번입니다. 401은 키, 402는 잔액, 400이나 404는 모델 이름과 지원 옵션, 429는 호출 한도를 확인하세요.
키가 없거나 생성에 실패하면 DeepSeek 모드에서는 오류가 표시됩니다. 기존 데모로 돌아가려면 mock을 선택합니다.
