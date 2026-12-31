# 畫廊

三間展廳，36 件作品。

## 在電腦上開啟

直接雙擊 index.html 不會動，瀏覽器會擋下本機檔案的讀取。請在這個資料夾開終端機，執行其中一行：

    npx serve .
    python3 -m http.server 8000

再用瀏覽器打開終端機顯示的網址（第二種是 http://localhost:8000）。

## 放到網路上

用 Vercel：到 https://vercel.com/new 匯入這個 GitHub repo，設定都用預設值，之後合併到 main 就會自動更新。

也可以手動上傳。整個資料夾是靜態網站，不用建置。上傳 index.html、art/、data/、src/、styles/、vendor/、light.webp、floor.jpg 和 favicon.ico、favicon.svg、apple-touch-icon.png 到任何靜態網站空間即可。

## 常見的修改

| 想改什麼 | 改哪裡 |
|---|---|
| 作品名稱、作者、年份、媒材、短評 | data/exhibition.json 的 works，改完執行 `npm run readme` |
| 展覽名稱、標語 | data/exhibition.json 和 index.html 都要改，沒對上測試會提醒 |
| 換一張作品圖 | 覆蓋 art/ 裡同名的 -1024 和 -2560 兩個檔，長寬比要和原圖相同 |
| 畫框樣式 | data/scene.json 該作品的 frame，可用的樣式在 src/frames.js |
| 介面顏色、版面 | styles/main.css |

## 新增畫作

第一次使用前先執行 `npm install`（需要 Node.js 22 以上）。

    npm run add-work -- 照片.jpg --id sunset --title "夕陽" --medium "水彩" --artist "Chiao" --year 2026 --note "短評"

工具會自動找空位、產生兩種尺寸的圖、算好燈光，並更新件數和 README。照片請先裁切到只剩畫作本身。

- 先看會掛在哪裡：加上 `--dry-run`
- 指定展廳：`--room 2`；畫作長邊（公尺）：`--size 0.6`；畫框：`--frame walnut`；白邊：`--mat 0.06`
- 看所有空位：`npm run add-work -- --spaces`
- 看完整說明：`npm run add-work -- --help`
- 反悔：`npm run remove-work -- sunset`

### 限制

- 原本的 36 件作品不能移除或移動，它們的燈光已經算進 data/light-base.webp，產生它的工具不在這個 repo 裡。換成同長寬比的圖則沒問題。
- 新作品的燈光是依原圖反推的公式計算，只算直射光，不算在房間裡反彈的微弱光線。

## 檔案

- index.html：頁面結構
- styles/main.css：介面樣式
- data/exhibition.json：展覽與作品的文字，works 的順序就是參觀順序
- data/scene.json：烘焙產生的建築、掛畫位置與光影座標，欄位說明在 src/data.js 和 src/scene/charts.js
- art/：作品圖，-1024 是遠看用，-2560 是湊近看用（較大的那份）
- light.webp、floor.jpg：展廳光影與地板。light.webp 由工具產生，請不要手動修改
- data/light-base.webp：最初 36 件作品的光影，工具每次都從它重新計算，請保留
- scripts/：新增、移除作品的工具
- favicon.svg、favicon.ico、apple-touch-icon.png：分頁與手機主畫面圖示
- vercel.json、.vercelignore：Vercel 部署設定
- vendor/：three.js 0.180.0（MIT 授權）

程式在 src/，從 main.js 開始看：

- main.js：載入資料、把各模組接起來、畫面更新
- visitor.js：訪客的位置、走路、在畫前縮放
- navigation.js：哪裡能站、怎麼繞路
- framing.js：看一幅畫要站多遠
- input.js：滑鼠、觸控、鍵盤
- ui.js：說明牌、目錄、平面圖
- tour.js、sound.js、pictures.js：自動導覽、腳步聲、作品圖的載入與釋放
- scene/：展廳、燈具、畫框、地板與材質

中文字型從 Google Fonts 載入，離線時改用系統字型。

## 開發

網站本身不需要安裝任何東西，以下工具只用來檢查。需要 Node.js 22 以上。

    npm install
    npm run check     # 格式、語法、模組引用、README 作品表、測試
    npm run format    # 自動排版

推上 GitHub 後會自動執行同一套檢查。

更新 three.js：從 npm 套件 three 的 build/ 複製 three.module.min.js 和 three.core.min.js 到 vendor/，連同 LICENSE 一起更新，再把三間展廳走一遍確認畫面。

## 作品

這張表由 `npm run readme` 產生，請不要手動修改。

<!-- works:start -->
| 編號 | 名稱 | 作者、年份 | 圖檔 |
|---|---|---|---|
| 1 | OLDMAN | Chiao，2016 | art/oldman-2560.jpg |
| 2 | LOSE | Chiao，2016 | art/lose-2560.jpg |
| 3 | 並肩 | — | art/elder-2560.jpg |
| 4 | WOLF | Chiao，2016 | art/wolf-2560.jpg |
| 5 | 文昌君 | 喬，2009 | art/wenchang-2560.jpg |
| 6 | MAN | Chiao，2016 | art/man-2560.jpg |
| 7 | Doodle 排線 | Chiao，2016 | art/doodle-2560.jpg |
| 8 | 四季紙盒 | — | art/seasons-2560.jpg |
| 9 | 側臉 | — | art/profile-2560.jpg |
| 10 | 獨眼弓手 | — | art/archer-2560.jpg |
| 11 | 練習頁 | — | art/suit-2560.jpg |
| 12 | 松下 | — | art/scholar-2560.jpg |
| 13 | 雲山 | — | art/karst-2560.jpg |
| 14 | 火場 | — | art/fireman-2560.jpg |
| 15 | 江上漁舟 | 張喬婷，2005 | art/river-2560.jpg |
| 16 | 深山林木 | — | art/gorge-2560.jpg |
| 17 | 海岸山岩風光 | 張喬婷，2005 | art/coast-2560.jpg |
| 18 | 落葉行吟 | 張喬婷，2005 | art/autumn-2560.jpg |
| 19 | 林間招手 | — | art/forest-2560.jpg |
| 20 | 田邊芭蕉 | — | art/banana-2560.jpg |
| 21 | 雙鷹 | 張喬婷 | art/eagles-2560.jpg |
| 22 | 自信心受創 | 2009 | art/comic-2560.jpg |
| 23 | 豹 | — | art/leopard-2560.jpg |
| 24 | WANTED：夜巷 | — | art/alley-2560.jpg |
| 25 | 虎 | Chiao，2016 | art/tiger-2560.jpg |
| 26 | WANTED | — | art/wanted-2560.jpg |
| 27 | 塔與老街 | 2010 | art/pagoda-2560.jpg |
| 28 | 孤高のプライド 雲雀恭彌 | 野口，2009 | art/hibari-2560.jpg |
| 29 | 關羽雲長 | 張喬婷，2005 | art/guanyu-2560.jpg |
| 30 | 小豬與彩色鉛筆 | 喬，2009 | art/pig-2560.jpg |
| 31 | 花間貓武士 | Joe | art/cat-2560.jpg |
| 32 | 石像 | — | art/statue-2560.jpg |
| 33 | 十二名探 | — | art/sleuths-2560.jpg |
| 34 | 長頸鹿 | Chiao，2018 | art/giraffe-2560.jpg |
| 35 | 鼠鼠 | 喬，2017 | art/bear-2560.jpg |
| 36 | 黑衣紳士 | Chiao，2014 | art/gent-2560.jpg |
<!-- works:end -->
