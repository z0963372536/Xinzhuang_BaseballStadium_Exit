# 使用素材清單（Used Assets）

本文件整理專案程式碼中實際載入並使用的外部素材（不含僅存放於 `public/assets/` 但未在程式中引用的檔案）。

---

## 1. 3D 模型（`.glb`）

| 檔案名稱 | 用途 | 作者 / 授權 | 引用位置 |
| --- | --- | --- | --- |
| `trash_can-ccby_YuryMisiyuk.glb` | 柱旁垃圾桶 | YuryMisiyuk（CC-BY） | `geo/pillars.js` |
| `fire_extinguisher_ccby_azzajess.glb` | 洗手間牆旁滅火器 | azzajess（CC-BY） | `geo/stairs.js` |
| `pitcher_baseball_ccby_CHRIST-STUDY.glb` | 指導教練區神秘黑影投手異變 | CHRIST-STUDY（CC-BY） | `game/loop.js` |
| `baseball_ccby_hammaadakhtar.glb` | 防護網消失異變之飛來棒球 | hammaadakhtar（CC-BY） | `game/loop.js` |
| `broadleaf tree_ccby_Sereib.glb` | 球場周邊闊葉樹 | Sereib（CC-BY） | `geo/surroundings.js` |
| `weeping_willow_ccby_Pasha.glb` | 景觀湖畔垂柳 | Pasha（CC-BY） | `geo/surroundings.js` |
| `plant_series__palm_tree_ccby_UPWARD.glb` | 球場周邊棕櫚樹 | UPWARD（CC-BY） | `geo/surroundings.js` |

---

## 2. 音效素材（`.mp3`）

皆於 `game/nightAudio.js` 中載入使用：

| 檔案名稱 | 用途 | 來源標記（檔名資訊） |
| --- | --- | --- |
| `freesound_community-night-ambience-59071.mp3` | 夜間環境底噪 | freesound_community（ID: 59071） |
| `freesound_community-scooter-drive-by-96779.mp3` | 機車經過環境音 | freesound_community（ID: 96779） |
| `soundque-car-passing-sound-soundque-field-recording-442774.mp3` | 汽車經過環境音 | soundque（ID: 442774） |
| `freesound_community-elevator-ding-at-arenco-tower-dubai-38520.mp3` | 電梯到達提示音（叮） | freesound_community（ID: 38520） |
| `freesoundfx-elevator-door-opening-2-sounds-included-462112.mp3` | 電梯開關門音效 | freesoundfx（ID: 462112） |
| `freesound_community-elevatorlowersnd-77873.mp3` | 電梯運行音效 | freesound_community（ID: 77873） |
| `freesound_community-light-switch-turn-on-47753.mp3` | 關燈異變切換開關音效 | freesound_community（ID: 47753） |

---

## 3. 圖片 / 貼圖素材

| 檔案名稱 | 用途 | 引用位置 |
| --- | --- | --- |
| `blue-power.jpg` | 服務台後方藍牆主視覺與外野大螢幕異變圖 | `geo/booths.js`、`game/loop.js` |
| `fa_ccby_fubon.jpg` | 外野大螢幕異變隨機圖片（Fubon Angels，CC-BY） | `game/loop.js` |
| `guardians-banner.jpg` | 本壘後方主題壁畫橫幅 | `geo/booths.js` |
| `g-shield.jpg` | 商店牆面盾牌標誌貼圖 | `geo/booths.js` |
| `g-store.png` | 商店招牌 / 標誌貼圖 | `geo/booths.js` |
| `g-logo-white.png` | 球場草皮 / 場內白色隊徽 | `geo/infield.js` |
| `white-paint-tex.jpg` | 柱子與大廳天花板非純白油性漆貼圖（Nano Banana 生成） | `stadium.js`、`geo/concourse.js`、`geo/booths.js` |
| `night-sky-new-moon.jpg` | 新月（無月亮）暗夜星空背景貼圖（Nano Banana 生成） | `stadium.js` |
