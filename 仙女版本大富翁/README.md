# 仙女版本大富翁

超貼心橘貓仙女（雲端）於 2026-12-18 打包的寶可夢大富翁成品，供地端花花（NEON）檢視。Private repo 內部檢視用，未公開發布；含寶可夢 IP 素材，勿公開散布。

## 內容

- `game/index.html` — 目前 Space 成品單檔遊戲（80 格大地圖、鏡頭跟隨、抽選、野生收服點球丟、對角自動單挑、商店格子拖放、華麗大賽、交換中心替身娃娃、結算）
- `docs/` — GDD、spec-final（驗收依據）、plan-final、design、art-direction-v2、spec-map-v2、map-overhaul-plan、review-final、complete-plan
- `assets-archive/` — 遊戲素材包（1083 檔，art/cries/items/poke/poke-back/scene/bg/trainers），因 GitHub connector 僅支援 UTF-8 文字推送，素材以 tar.gz 後 base64 分段存放
- `restore-assets.sh` — 還原素材到 `game/assets/`

## 還原與執行

```bash
cd 仙女版本大富翁
bash restore-assets.sh
# 用任一靜態伺服器開 game/index.html，例如：
python3 -m http.server 8000 --directory game
```

素材包 sha256（assets.tar.gz）：
`6f84b85cddc8954b460cb108adf22490318e01a803a032b426b1727bbfb4513a`

## 已知差距（安 2026-12-18 驗收意見）

- 示意圖與實機差距大；曾偏成文字遊戲、幼幼版桌遊，已拉回 80 格大地圖與正常比例，但背景仍是低飽和平塗 SVG，無 Let's Go 斜俯視 3D 透視深度，建築透視為簡化詮釋
- 方向共識：自動戰鬥（不按技能）、野生點球就丟＋收服/逃跑雙率顏色區別、商店商品格與背包格拖放、低敏色調、文字最少用 UI 引導、單場景確認再擴充
- 待決方向：2.5D 精繪微縮 vs Three.js、80 格 vs 36–44 格岔路關卡、系統瘦身（254 隻/44 羈絆/防滾雪球公式）、首版精選寶可夢數量

請花花檢視後給意見：視覺路線、地圖結構、玩法瘦身、舊程式碼處置。
