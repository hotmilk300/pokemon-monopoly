# pokemon-monopoly

寶可夢主題大富翁網頁遊戲（同人非官方、非商業、私人試玩）。
基底參考經典《富甲天下3》，地圖與寶可夢取初代黃板＋金銀世代。

完整設計見 [docs/GDD.md](docs/GDD.md)（v1.3）。

## 玩法摘要

- 四人成局：先做單人（1 人類＋3 AI），同台熱座輪流滑鼠為主，保留連線空間。
- 電腦版為主，手機橫屏可玩。
- 80 格環形地圖、32 個可佔領據點（16 徽章道館＋16 城鎮）。
- 收集寶可夢當守館將領：每隻唯一、親密度拐怪、44 條羈絆、經驗培養自動進化。
- 戰鬥全自動可加速/跳過：單挑（攻擊/防禦）＋華麗大戰（敏捷/表演）雙線。
- 勝利：讓其他玩家破產，或取得資格後打贏隱藏道館（集齊夢幻＋時拉比只是資格之一，
  特化培育路線也能通關）。
- 回合上限可自訂（15/20/25/30）或無盡模式。

## 結構（規劃）

```
docs/     GDD、設計歷史、平衡紀錄、reskin 計畫
src/      engine（純邏輯）/ ui（呈現）/ ai
data/     pokemon / characters / bonds / map / items JSON
assets/   原創像素（不用官方 sprite）
sim/      AI 對 AI 數值模擬（地端跑 1,000 局驗收）
tests/
```

## 部署（規劃）

private repo + Cloudflare Pages，push main 自動部署，連結給朋友試玩。
不用 GitHub Pages（免費版需 public repo，IP 風險高）。

## 未來

若試玩好玩，將人物/寶可夢/IP 全面換皮成原創世界觀再公開發行，
策略見 [docs/reskin-plan.md](docs/reskin-plan.md)。

## 免責

Fan-made, unofficial, non-commercial. Pokémon and character names are
trademarks of Nintendo / Creatures Inc. / GAME FREAK inc.
本專案與任天堂、Creatures、GAME FREAK 無關，不使用官方 sprite 與音樂。
