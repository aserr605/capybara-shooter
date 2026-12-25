"""把最新的遊戲和 Firebase 連線合成可以公開放置的網站：python3 build.py <輸出資料夾> <node_modules>"""
import hashlib,re,shutil,sys
from pathlib import Path
here=Path(__file__).resolve().parent;out=Path(sys.argv[1]);nm=Path(sys.argv[2])
s=(here.parent.parent/'capybara-3d-shooter/index.html').read_text('utf8')
def swap(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:60]);s=s.replace(a,b)
tag=lambda f:f'<script src="{f}"></script>\n'
swap('<script src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js"></script>\n',''.join(map(tag,['three.min.js','firebase-app-compat.js','firebase-database-compat.js','peerjs.min.js','config.js','room-firebase.js','room-phone.js','room.js'])))
swap('一人開房，其他人在這裡點房間加入。每個人都要登入自己的 Claude 帳號，並由遊戲擁有者從「分享」邀請。','不用登入。一人開房，把連結或房號傳給朋友就能加入。')
swap('房主的手機就是主機，對戰時請保持遊戲開著。','對戰時請保持遊戲開著。')
swap('這裡無法連線。請先登入 Claude，再從受邀的遊戲連結打開。','現在無法連線，請重新整理再試一次。')
swap('<div id="rooms"></div>','<fieldset id="way" hidden><legend>開房方式</legend><label><input type="radio" name="way" value="fire">網路互聯</label><label><input type="radio" name="way" value="phone">手機／同 Wi-Fi</label><p id="wayT"></p></fieldset><div id="rooms"></div>')
swap('#webJoin[hidden]{display:none}','#webJoin[hidden]{display:none}#way{border:0;margin:0;padding:0;display:flex;flex-wrap:wrap;justify-content:center;gap:4px 18px}#way legend{padding:0;margin:0 auto;font-weight:900}#way label{display:flex;align-items:center;gap:8px;min-height:44px}#way input{width:22px;height:22px;accent-color:var(--teal)}#way p{flex:1 1 100%;font-size:14px}@media(max-height:480px){#way legend,#way:not([hidden])~.tip{display:none}#way p{font-size:13px}#lobby{justify-content:safe center;align-content:safe center;gap:6px}}')
swap("$('webJoin').hidden=!web||!!party||room.busy;","$('webJoin').hidden=!web||!!party||room.busy;web&&room.way($('webJoin').hidden);")
s=re.sub(r'<meta name="claude:search"[^>]*>\n','<meta name="description" content="卡皮巴拉 3D 槍戰，2 到 6 人連線對戰，不用登入。">\n<meta property="og:title" content="卡皮巴拉槍戰">\n',s)
left=re.findall(r'.{0,30}Claude.{0,30}',s);assert not left,left
build=hashlib.sha256(s.encode()).hexdigest()[:8]
swap('<script src="config.js"></script>\n',f'<script>window.CAPY_BUILD="{build}"</script>\n<script src="config.js"></script>\n')
out.mkdir(parents=True,exist_ok=True);(out/'index.html').write_text(s,'utf8')
for f in['room-firebase.js','room-phone.js','room.js','config.js']:shutil.copyfile(here/f,out/f)
for f in['firebase/firebase-app-compat.js','firebase/firebase-database-compat.js','three/build/three.min.js','peerjs/dist/peerjs.min.js']:shutil.copyfile(nm/f,out/Path(f).name)
