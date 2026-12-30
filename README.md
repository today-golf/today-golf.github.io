# 오늘부터 골퍼

바람·클럽·타점·퍼펙트존으로 배우는 골프 첫걸음 (iPhone·안드로이드 앱 전용)

- 안내 페이지: https://today-golf.ohsangplay.com (앱 다운로드 링크, 약관)
- 번들 ID / 패키지명: `com.ohsang.play.golf`, 세로 화면 고정
- 게임 서버: `https://api.ohsangplay.com/golf` (지금은 상태 확인만, 온라인 같이하기 등은 여기에 붙인다)

## 구조

```
src/                 화면 소스 (디자인 바꾸는 법: DESIGN.md)
  index.html         화면 뼈대(HTML)
  styles/*.css       화면 스타일 — tokens.css에 색·글꼴·버튼 디자인 값
  theme.js           3D·코스·나무·깃발·공·골퍼 옷 색 (THEME)
  js/*.js            게임 코드 (번호 순서대로 이어 붙임)
  build.py           → game/index.html (앱용), preview.html (아티팩트 미리보기용, 모델을 base64로 넣은 한 파일)
tools/shots.mjs      디자인 확인 스크린샷 (같은 코스로 14장)
game/                앱에 들어가는 게임 화면 (app/scripts/build-web.mjs가 app/www로 복사)
  js/config.js       서버 주소 (앱 빌드 때 앱용으로 바뀜)
  js/three.min.js    Three.js r128 (앱이 인터넷 없이도 뜨게 파일로 둠)
  js/GLTFLoader.js   Three.js r128 GLTF 로더
  assets/golfer.glb  골퍼 캐릭터 (blender/build_golfer.py로 생성)
web/                 안내 페이지 → GitHub Pages (CNAME: today-golf.ohsangplay.com)
  index.html         앱 다운로드 링크 (스토어 주소·출시 예정 표시는 파일 아래 스크립트에서)
  privacy.html terms.html app-ads.txt
worker/              게임 서버 (Cloudflare Worker), /api/health
app/                 스토어 앱 (Capacitor 8). game/을 앱 안에 묶는다
  scripts/build-web.mjs  game/ → app/www/ 복사, 앱용 설정·네이티브 묶음(cap.js) 넣기
  src/native.js      AdMob·진동·브라우저·뒤로가기를 window.GolfNative로
  assets/            아이콘·스플래시 원본 (npx @capacitor/assets generate)
blender/             골퍼 캐릭터 생성 스크립트 (Blender 4.2+ / bpy + MPFB2, MakeHuman CC0 베이스)
.github/workflows/
  pages.yml          web/ 변경 → 안내 페이지 배포
  server.yml         worker/ 변경 → 타입 검사·테스트 후 서버 배포
  android-build.yml  수동 실행 → AAB(서명) 또는 디버그 APK
  ios-testflight.yml 수동 실행 → TestFlight 업로드
```

화면을 고치면 `python3 src/build.py`로 `game/index.html`을 다시 만들어 같이 커밋해요. 디자인 값 위치는 [DESIGN.md](DESIGN.md), Claude Code 작업 규칙은 [CLAUDE.md](CLAUDE.md).

## 게임

- **혼자하기 / 같이하기**(한 기기에서 2~4명 번갈아), 홀 수 1·3·9·18
- **바람**: 방향·세기 랜덤. 한 턴(혼자: 한 번 칠 때, 같이: 모두 한 번씩 친 뒤)마다 유지 60% · 변경 40%
- **클럽 8종**(1W 3W 5I 7I 9I PW SW PT), **타점**(높낮이·드로우/페이드), **힘**은 퍼펙트존 맞추기
- **퍼펙트존**: 핀까지 거리에 따라 위치가 바뀌고 크기는 클럽 레벨에 따라 다름. 맞추면 CRITICAL (닿는 거리면 정확, 안 닿으면 최대 1.1배)
- 골퍼 뒤 3D 시점 + 안내선, 왼쪽 위 지도(보기 전용)

## 골퍼 캐릭터 다시 만들기

```
pip install bpy            # Blender 파이썬 모듈
git clone --depth 1 https://github.com/makehumancommunity/mpfb2 /tmp/mpfb2
mkdir -p ~/.config/blender/<버전>/extensions/user_default && cp -r /tmp/mpfb2/src/mpfb ~/.config/blender/<버전>/extensions/user_default/mpfb
python3 blender/build_golfer.py blender   # → blender/golfer.glb, golfer.blend
cp blender/golfer.glb game/assets/golfer.glb && python3 src/build.py
```

## 설정 (한 번만)

저장소 **Settings → Pages → Source**: GitHub Actions

**Settings → Secrets and variables → Actions → Secrets** (다른 앱과 같은 값)

| 이름 | 용도 |
|---|---|
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | 게임 서버 배포 |
| `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8_BASE64` | iOS 빌드·TestFlight |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` | 안드로이드 서명 (`golf-upload.jks`) |
| `PLAY_SERVICE_ACCOUNT_JSON` (선택) | Play 자동 업로드 |

**Variables** (AdMob, 없으면 구글 테스트 광고 — 광고 자리는 아직 정하지 않음)

| 이름 | 값 |
|---|---|
| `ADMOB_IOS_APP_ID` / `ADMOB_ANDROID_APP_ID` | 앱 ID `ca-app-pub-…~…` |
| `ADMOB_IOS_BANNER_ID` / `ADMOB_ANDROID_BANNER_ID` | 배너 |
| `ADMOB_IOS_REWARDED_ID` / `ADMOB_ANDROID_REWARDED_ID` | 보상형 |

로컬: `cd worker && npm install && npx wrangler dev --port 8787` → `cd game && python3 -m http.server 8080` → `http://localhost:8080/?api=http://localhost:8787`

## 온라인 같이하기

- 방 하나 = Cloudflare Durable Object 하나(`GolfRoom`). 규칙은 `worker/src/match.ts`(순수 함수, 테스트 있음), 연결은 `worker/src/room.ts`, 게임 화면은 `src/js/85-online.js`.
- 서버가 정하는 것: 코스 씨앗·파, 바람(한 바퀴마다 60% 유지, 40% 변경), 치는 순서, 타수, 제한 시간(60초, 끊긴 사람은 20초, 3번 연속이면 기권).
- 샷 계산은 친 사람 화면이 하고 결과를 보내면 다른 화면이 그대로 보여 줘요. 그래서 `genCourse`는 어느 기기에서나 같은 결과가 나와야 해요(`sort(난수)` 같은 코드 금지).
- 초대 링크: `https://today-golf.ohsangplay.com/?room=ABCD` → 안내 페이지의 "앱에서 열기"가 `todaygolf://room/ABCD`로 앱을 열어요.
- 로컬에서 해 보기: `cd worker && npx wrangler dev`, `cd game && python3 -m http.server 8080` → 브라우저 창 두 개로 `http://localhost:8080/?api=http://localhost:8787`
