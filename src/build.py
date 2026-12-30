# 화면 소스(src/)를 모아서 두 가지를 만들어요.
#   game/index.html : 앱용 게임 화면 (js/config.js, js/three.min.js, js/GLTFLoader.js, assets/golfer.glb를 파일로 불러옴)
#   preview.html    : 미리보기(아티팩트)용 한 파일 (Three.js는 CDN, 골퍼 모델·바닥 질감은 base64로 안에 넣음)
#
#   src/index.html    화면 뼈대(HTML). <!--STYLES--> <!--SCRIPTS--> 자리에 아래 파일들이 들어감
#   src/styles/*.css  화면 스타일 — tokens.css(색·글꼴·모서리 같은 디자인 값)가 맨 먼저
#   src/theme.js      3D·코스·효과 색과 크기 (THEME) — 게임 코드보다 먼저
#   src/js/*.js       게임 코드 (파일 이름 순서대로 이어 붙임, 전부 같은 범위를 공유)
#
#   python3 src/build.py
import base64, pathlib
d = pathlib.Path(__file__).parent
root = d.parent
s = (d / 'index.html').read_text(encoding='utf-8')
CSS_ORDER = ['tokens.css', 'hud.css', 'stage.css', 'panel.css', 'screens.css']
css_files = CSS_ORDER + sorted(p.name for p in (d / 'styles').glob('*.css') if p.name not in CSS_ORDER)
css = ''.join((d / 'styles' / f).read_text(encoding='utf-8') for f in css_files)
js = "'use strict';\n" + (d / 'theme.js').read_text(encoding='utf-8') + '\n' + ''.join(
    p.read_text(encoding='utf-8') for p in sorted((d / 'js').glob('*.js')))
THREE = '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
LOADER = '<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js"></script>'
for m in ('<!--STYLES-->', '<!--SCRIPTS-->', '<!--CONFIG-->', '<!--GOLFER-->', THREE, LOADER):
    assert m in s, m
s = s.replace('<!--STYLES-->', '<style>\n' + css + '</style>').replace('<!--SCRIPTS-->', '<script>\n' + js + '</script>')
game = (s.replace('<!--CONFIG-->', '<script src="js/config.js"></script>')
         .replace('<!--GOLFER-->\n', '')
         .replace(THREE, '<script src="js/three.min.js"></script>')
         .replace(LOADER, '<script src="js/GLTFLoader.js"></script>'))
(root / 'game' / 'index.html').write_text(game, encoding='utf-8')
tex = ''.join('<script id="tex-%s" type="text/plain">data:image/%s;base64,%s</script>\n' % (p.stem, 'webp' if p.suffix == '.webp' else 'jpeg', base64.b64encode(p.read_bytes()).decode())
              for p in sorted((root / 'game' / 'assets' / 'tex').glob('*.*')))
glb = base64.b64encode((root / 'game' / 'assets' / 'golfer.glb').read_bytes()).decode()
preview = (s.replace('<!--CONFIG-->\n', '')
            .replace('<!--GOLFER-->', '<script id="golferGLB" type="application/octet-stream">' + glb + '</script>\n' + tex.rstrip()))
(root / 'preview.html').write_text(preview, encoding='utf-8')
print('game/index.html, preview.html 생성 완료')
