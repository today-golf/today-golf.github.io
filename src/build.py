# 화면 소스(golf.html)로 두 가지를 만들어요.
#   game/index.html : 앱용 게임 화면 (js/config.js, js/three.min.js, js/GLTFLoader.js, assets/golfer.glb를 파일로 불러옴)
#   preview.html    : 미리보기(아티팩트)용 한 파일 (Three.js는 CDN, 골퍼 모델은 base64로 안에 넣음)
#   python3 src/build.py
import base64, pathlib
d = pathlib.Path(__file__).parent
root = d.parent
s = (d / 'golf.html').read_text(encoding='utf-8')
THREE = '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
LOADER = '<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js"></script>'
for m in ('<!--CONFIG-->', '<!--GOLFER-->', THREE, LOADER):
    assert m in s, m
game = (s.replace('<!--CONFIG-->', '<script src="js/config.js"></script>')
         .replace('<!--GOLFER-->\n', '')
         .replace(THREE, '<script src="js/three.min.js"></script>')
         .replace(LOADER, '<script src="js/GLTFLoader.js"></script>'))
(root / 'game' / 'index.html').write_text(game, encoding='utf-8')
glb = base64.b64encode((root / 'game' / 'assets' / 'golfer.glb').read_bytes()).decode()
preview = (s.replace('<!--CONFIG-->\n', '')
            .replace('<!--GOLFER-->', '<script id="golferGLB" type="application/octet-stream">' + glb + '</script>'))
(root / 'preview.html').write_text(preview, encoding='utf-8')
print('game/index.html, preview.html 생성 완료')
