# 학교 Paratera로 ComicLingo 테스트하기

이 안내는 `feature/paratera-budget` 브랜치용입니다. 학교 키는 공식 DeepSeek용 키와 구분합니다. 기존 사이트는 그대로 두세요.

## 1. 사용량 기록 준비

무료 Render의 임시 파일은 재배포 후 사라질 수 있어 사용량 기록만 외부 [Turso](https://turso.tech/)에 저장합니다. 학습 기록이나 반려동물 데이터는 옮기지 않습니다. 학교의 외부 서비스 이용 정책과 요금제를 확인하세요.

1. Turso에서 전용 데이터베이스를 하나 만들고 SQL 콘솔에서 [초기화 SQL](paratera-budget.sql)을 한 번 실행합니다.
2. 해당 DB의 주소와 읽기·쓰기가 가능한 전용 토큰을 준비합니다. 주소가 libsql://로 시작하면 앞부분만 https://로 바꿉니다. 예시는 `https://이름-계정.turso.io`입니다.
3. 테스트 기간 내내 같은 DB를 사용하세요. 새 DB를 지정하거나 기록을 삭제하면 누적액이 초기화됩니다. 기존 DB에 초기화 SQL을 다시 실행해도 기록은 유지됩니다.

## 2. 테스트 서비스 설정

학교에 쿠폰 적용 여부와 외부 서버 호출 허용 여부를 먼저 확인하세요. 외부 접속을 제한할 수 있는 별도 테스트 환경에서만 켜세요. 공개 주소를 아는 사람도 공용 예산을 소진할 수 있습니다.

Render → New → Web Service에서 기존 저장소와 `feature/paratera-budget` 브랜치를 선택합니다. Node를 선택하고 빌드 명령은 `npm ci --include=dev && npm run build`, 시작 명령은 `npm run db:seed && npm start`로 설정합니다.

| Environment 변수 | 값 |
|---|---|
| NODE_VERSION | 24.19.0 |
| NODE_ENV | production |
| DATA_DIR | /tmp/comiclingo |
| IMAGE_PROVIDER | local |
| LLM_PROVIDER | 처음에는 mock, 테스트할 때만 paratera |
| PARATERA_API_KEY | 학교에서 만든 비밀 키 |
| AI_LEDGER_URL | 위에서 준비한 Turso HTTPS 주소 |
| AI_LEDGER_TOKEN | 해당 DB 전용 토큰 |

비밀값은 Render 서버 환경 변수에만 입력합니다. GitHub, 스크린샷, 채팅에 올리지 마세요. 기존에 안내된 remote나 deepseek 설정은 학교 모드와 다릅니다. LLM_API_KEY, DEEPSEEK_API_KEY, LLM_MODEL, LLM_BASE_URL은 학교 모드에서 사용하지 않습니다. 모델과 주소는 요금 기준 및 인증키 전송 대상을 고정하기 위해 코드에서 지정합니다.

## 3. 실제 호출 확인

1. mock에서 사이트를 확인한 뒤 LLM_PROVIDER를 paratera로 바꾸고 저장 및 재배포합니다.
2. Live 표시 후 主题学习 → 生成学习内容에서 TOEFL, 中高级, 5개 단어, 海洋污染을 골라 한 번만 생성합니다. 기존 주제 카드는 API 테스트에 해당하지 않습니다.
3. Render Logs에서 `[ComicLingo] Paratera text validated: 6 panels`를 확인하고 영어 대사, 중국어 번역, 6컷과 开始四步练习를 확인합니다. `Paratera blocked`는 예산 부족 또는 기록 불가로 로컬 생성한 경우입니다. 화면에 만화가 보이는 것만으로 실연결을 판단할 수 없습니다.
4. Turso SQL 콘솔에서 아래 조회를 실행하고 학교의 账单明细와 대조합니다. 텍스트 호출은 기본 5회, 형식 재시도 포함 최대 10회입니다. 테스트가 끝나면 mock으로 돌리고 재배포합니다.

```sql
SELECT status, COUNT(*) AS attempts, SUM(input_tokens) AS input_tokens,
       SUM(output_tokens) AS output_tokens, SUM(held_micro_cny)/1000000.0 AS estimated_cny
FROM paratera_calls GROUP BY status;
SELECT COUNT(*) AS attempts, COALESCE(SUM(held_micro_cny),0)/1000000.0 AS total_cny
FROM paratera_calls;
```

## 한도와 오류 해석

- 전 사용자 합산 누적 200위안입니다. 월별로 초기화하지 않습니다. 학교 요금표의 입력 100만 토큰당 2위안, 출력 8위안을 적용하고 캐시 할인은 제외합니다. 요청 본문의 UTF-8 바이트 수에 4096을 더한 입력 추정치와 출력 8192토큰을 먼저 예약합니다. 한도를 넘길 것으로 예상하면 다음 호출을 보내지 않습니다.
- reported는 응답에 토큰 수가 있는 경우입니다. unknown은 사용량을 확정하지 못한 경우, failed는 실패, reserved는 진행 중이거나 정산을 기록하지 못한 경우입니다. 사용량을 모르면 예약액을 유지합니다. 호출 수는 발송 직전 예약한 시도 기준이며 실제 과금 횟수와 다를 수 있습니다.
- 학교가 보고한 사용량, 숨은 추론 토큰, 단가 변경, 추가 요금, 다른 앱의 사용 등으로 실제 청구액이 달라질 수 있습니다. 이 기능은 공급자의 결제 한도를 보장하지 않습니다.
- 401은 키, 403은 모델 권한 및 교외 접근, 400은 JSON 출력 옵션과 토큰 한도, 404는 주소 및 모델명, 429는 요청 한도를 확인하세요. 오류가 계속되면 반복 호출하지 말고 mock으로 돌아가세요.

## 테스트 사이트에서 픽셀 만화 켜기

LLM_PROVIDER=paratera 상태에서 IMAGE_PROVIDER만 paratera로 변경하고 저장 후 배포합니다. 같은 PARATERA_API_KEY와 Turso 테이블을 사용합니다. local로 복구하면 기존 그림을 씁니다. 미리 만든 주제 학습 만화는 그대로 유지됩니다.

生成学习内容에서 새 이야기 한 편을 만드세요. 첫 컷 성공 후 최대 두 컷씩 처리하며 한 편에 이미지 요청 최대 6회를 추가합니다. GLM-CogView3-Flash는 제공된 학교 표에서 무료입니다. 실제 청구액을 응답으로 확인할 수 없어 테스트 예산에서 요청당 0.20위안을 보수적으로 차감하고 유지합니다. 6회면 1.20위안입니다. 실패해도 유지되며 학교 청구 금액은 账单明细에서 확인합니다.

이미지 API의 기본 응답을 data[0].url 또는 data[0].b64_json으로 가정합니다. 신뢰한 HTTPS 호스트만 내려받아 512×288 픽셀 PNG로 저장합니다. 오류가 나면 진행 중인 요청 외에 추가 호출을 중단하고 로컬 그림으로 대체합니다. Render 로그의 request, download, decode로 실패 단계를 확인합니다. HTTP 200도 이미지 다운로드 성공을 보장하지 않습니다.

```sql
SELECT created_at, model, status, http_status, held_micro_cny/1000000.0 AS held_cny
FROM paratera_calls WHERE stage='image' ORDER BY rowid DESC LIMIT 6;
```

## WanX Turbo 선택

테스트 서비스에서 LLM_PROVIDER와 IMAGE_PROVIDER를 paratera로 유지하고 PARATERA_IMAGE_MODEL을 WanX2.1-T2I-Turbo로 지정합니다. 미지정 시 기존 GLM이 선택됩니다. PARATERA_IMAGE_CHECK=1로 배포하면 /api/image-check에서 모델명을 확인하고 한 장만 생성할 수 있습니다. 공개 페이지이므로 확인 후 0으로 변경하세요. 같은 Turso 원장에서 모델별 테스트는 실패 포함 한 번입니다.

학교 예시의 p003/text2image에 1024*1024 한 장을 요청하고 p003/tasks에서 3초마다 결과를 조회합니다. 생성 요청마다 0.20위안을 예약하며 실패해도 유지합니다. 상태 조회는 별도 그림으로 계산하지 않습니다. 6컷 예상 이미지 비용은 1.20위안입니다. 텍스트 비용은 별도이며 공급자 청구액은 학교 사이트에서 확인하세요.
