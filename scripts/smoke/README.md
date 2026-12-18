# 올리기 전 자동 점검

실제 사이트에 올리기 전에 반드시 돌려요. **"✅ 모두 통과"가 나와야만 올려요.**

```
scripts/smoke/run.sh
```

- 하는 일: 빌드 → 로컬 서버(시험용 로그인, 가짜 Gemini) → 로그인·업종·사진 2장·포스터(기본형·고급형·AI 글 채우기)·매체 꾸러미·영상 만들기를 한 바퀴 돌며 확인
- 실제 AI 키·실제 데이터베이스는 쓰지 않아요 (가짜 Gemini: `mock-gemini.js`, 시험 사진: `fixtures/`)
- 필요: 로컬 Postgres(5433, db kdi), google-chrome, playwright(`npm i -g playwright`)
