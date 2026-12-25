# 卡皮巴拉槍戰

不用登入的 2 到 6 人連線對戰，手機瀏覽器就能玩。

- `index.html`：遊戲（由 `src/build.py` 產生）
- `room.js`：依房號選擇連線方式
- `room-phone.js`：手機互聯、同一個 Wi-Fi（PeerJS / WebRTC）
- `room-firebase.js`：網路互聯（Firebase Realtime Database）
- `config.js`：Firebase 資料庫網址，留空時只提供手機互聯
- `src/database.rules.json`：Firebase 安全規則
