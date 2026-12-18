#!/bin/bash
# 올리기 전 자동 점검: 빌드 → 로컬 서버(시험용 로그인·가짜 Gemini) → smoke.js
# 필요: 로컬 Postgres(5433, db kdi) · google-chrome · playwright(npm i -g playwright). 실제 키·실제 DB는 쓰지 않음
set -e
cd "$(dirname "$0")/../.."
npx next build > /tmp/smoke-build.log 2>&1 || { echo "❌ 빌드 실패 (/tmp/smoke-build.log)"; exit 1; }
fuser -k 3300/tcp 3100/tcp >/dev/null 2>&1 || true; sleep 1
(nohup node scripts/smoke/mock-gemini.js > /tmp/smoke-mock.log 2>&1 &)
(DATABASE_URL=${SMOKE_DB:-postgres://kdi@localhost:5433/kdi} BETTER_AUTH_SECRET=smoke_only_secret_not_real_0000000 ENABLE_TEST_LOGIN=1 ADMIN_EMAILS=admin@test.kr \
  BETTER_AUTH_URL=http://127.0.0.1:3100 GEMINI_API_KEY=mock GEMINI_API_BASE=http://127.0.0.1:3300 nohup npx next start -p 3100 > /tmp/smoke-next.log 2>&1 &)
sleep 7
NODE_PATH=${NODE_PATH:-$(npm root -g)} node scripts/smoke/smoke.js
