# 오늘부터 골퍼 — Claude Code 작업 안내

바람·클럽·타점·퍼펙트존으로 배우는 골프 게임 (iPhone·Android 앱 전용, Capacitor 8 + Three.js r128).
전체 구조는 README.md, 디자인 위치는 **DESIGN.md**를 먼저 읽어요.

## 꼭 지킬 것
- 게임 화면은 `src/`를 고쳐요. `game/index.html`, `preview.html`은 `python3 src/build.py`가 만드는 결과물이라 직접 고치지 않아요. 고친 뒤에는 빌드해서 결과물도 같이 커밋해요.
- 색은 하드코딩하지 말고 화면 UI는 `src/styles/tokens.css` 변수, 3D·코스·효과는 `src/theme.js`의 `THEME`에 넣고 가져다 써요.
- `src/js/*.js`는 파일 이름 순서대로 한 `<script>`로 이어 붙어요(모듈 아님, 전역 공유). 새 파일은 순서 번호를 붙여 넣어요. `THEME`은 모든 파일보다 먼저 정의돼요.
- 디자인을 바꾸면 `node tools/shots.mjs shots`로 스크린샷을 찍어 직접 보고 확인해요 (shots/는 커밋하지 않음).
- 앱 번들 ID `com.ohsang.play.golf`, 서버 `https://api.ohsangplay.com/golf` (worker/). 비밀값·키스토어는 커밋하지 않아요.

## 자주 쓰는 명령
```bash
python3 src/build.py                     # 화면 빌드
node tools/shots.mjs shots               # 디자인 확인 스크린샷 (tools/에서 npm install 먼저)
cd worker && npm test && npm run typecheck   # 서버
cd app && npm run build                  # 앱용 www 만들고 cap sync
```

## 디버그용 훅 (스크린샷 스크립트에서 씀)
- `G.debugCam = {p: V3(x,y,z), l: V3(x,y,z)}` 카메라 고정, `null`로 해제
- `G.debugAng = 숫자` 스윙 자세 고정 (0 어드레스, 2.35 백스윙 꼭대기, -2.75 피니시)
- `openStages(챕터)`, `openStageInfo(번호)`, `G.stage=stageDef(번호);startGame()`
