# 畫廊

七間展廳，93 件作品。

## 在電腦上開啟

直接雙擊 index.html 不會動，瀏覽器會擋下本機檔案的讀取。請在這個資料夾開終端機，執行其中一行：

    npx serve .
    python3 -m http.server 8000

再用瀏覽器打開終端機顯示的網址（第二種是 http://localhost:8000）。

## 放到網路上

整個資料夾是靜態網站，不用建置。上傳 index.html、art/、data/、src/、styles/、vendor/、light.webp、floor.jpg、favicon.ico、favicon.svg 到任何靜態網站空間即可。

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
- 指定展廳（1 到 7）：`--room 2`；畫作長邊（公尺）：`--size 0.6`；畫框：`--frame walnut`；白邊：`--mat 0.06`
- 看所有空位：`npm run add-work -- --spaces`
- 看完整說明：`npm run add-work -- --help`
- 反悔：`npm run remove-work -- sunset`

### 限制

- 原本的 36 件作品不能移除或移動，它們的燈光已經算進 data/light-base.webp，產生它的工具不在這個 repo 裡。換成同長寬比的圖則沒問題。
- 新作品的燈光是依原圖反推的公式計算，只算直射光，不算在房間裡反彈的微弱光線。
- 第四到第七展廳是後來往西加蓋的，環境光由 scripts/lib/light.js 的 ambientLight 計算，尺寸在 src/layout.js。

## 檔案

- index.html：頁面結構
- styles/main.css：介面樣式
- data/exhibition.json：展覽與作品的文字，works 的順序就是參觀順序
- data/scene.json：烘焙產生的建築、掛畫位置與光影座標，欄位說明在 src/data.js 和 src/scene/charts.js
- art/：作品圖，-1024 是遠看用，-2560 是湊近看用（較大的那份）
- light.webp、floor.jpg：展廳光影與地板。light.webp 由工具產生，請不要手動修改
- data/light-base.webp：最初三間展廳、36 件作品的光影，工具每次都從它重新計算，請保留
- scripts/：新增、移除作品的工具
- favicon.svg、favicon.ico：網頁圖示，ico 內含 16、32、48 像素三種尺寸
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

更新 three.js：從 npm 套件 three 的 build/ 複製 three.module.min.js 和 three.core.min.js 到 vendor/，連同 LICENSE 一起更新，再把七間展廳走一遍確認畫面。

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
| 8 | 四季紙盒 | 約 2009 | art/seasons-2560.jpg |
| 9 | 側臉 | — | art/profile-2560.jpg |
| 10 | 獨眼弓手 | — | art/archer-2560.jpg |
| 11 | 練習頁 | 約 2014 | art/suit-2560.jpg |
| 12 | 松下 | — | art/scholar-2560.jpg |
| 13 | 雲山 | 2008 以前 | art/karst-2560.jpg |
| 14 | 火場 | — | art/fireman-2560.jpg |
| 15 | 江上漁舟 | 2005 | art/river-2560.jpg |
| 16 | 深山林木 | — | art/gorge-2560.jpg |
| 17 | 海岸山岩風光 | 2005 | art/coast-2560.jpg |
| 18 | 落葉行吟 | 2005 | art/autumn-2560.jpg |
| 19 | 林間招手 | — | art/forest-2560.jpg |
| 20 | 田邊芭蕉 | 2008 以前 | art/banana-2560.jpg |
| 21 | 雙鷹 | — | art/eagles-2560.jpg |
| 22 | 自信心受創 | 2009 | art/comic-2560.jpg |
| 23 | 豹 | — | art/leopard-2560.jpg |
| 24 | WANTED：夜巷 | — | art/alley-2560.jpg |
| 25 | 虎 | Chiao，2016 | art/tiger-2560.jpg |
| 26 | WANTED | — | art/wanted-2560.jpg |
| 27 | 塔與老街 | 2010 | art/pagoda-2560.jpg |
| 28 | 孤高のプライド 雲雀恭彌 | 野口，2009 | art/hibari-2560.jpg |
| 29 | 關羽雲長 | 2005 | art/guanyu-2560.jpg |
| 30 | 小豬與彩色鉛筆 | 喬，2009 | art/pig-2560.jpg |
| 31 | 花間貓武士 | Joe | art/cat-2560.jpg |
| 32 | 石像 | — | art/statue-2560.jpg |
| 33 | 十二名探 | — | art/sleuths-2560.jpg |
| 34 | 長頸鹿 | Chiao，2018 | art/giraffe-2560.jpg |
| 35 | 鼠鼠 | 喬，2017 | art/bear-2560.jpg |
| 36 | 黑衣紳士 | Chiao，2014 | art/gent-2560.jpg |
| 37 | 長頸恐龍 | 約 2014 | art/sauropod-2560.jpg |
| 38 | 獵食恐龍 | 約 2014 | art/raptor-2560.jpg |
| 39 | 短髮青年 | Chiao，2014 | art/youth-2560.jpg |
| 40 | IRON MAN | Chiao，2013 | art/ironman-2560.jpg |
| 41 | 持槍武將 | 喬，2006 | art/general-2560.jpg |
| 42 | 抱胸的魯夫 | 2008 以前 | art/luffy-pencil-2560.jpg |
| 43 | 鐵道 | Chiao，2014 | art/railway-2560.jpg |
| 44 | 攻堅 | Chiao，2015 | art/swat-2560.jpg |
| 45 | 生日貓 | Chiao，2014 | art/birthday-cat-2560.jpg |
| 46 | 父親節快樂 | 約 2015 | art/father-2560.jpg |
| 47 | 關公像 | 約 2014 | art/guandi-2560.jpg |
| 48 | 德川家康 | 2008 以前 | art/tokugawa-2560.jpg |
| 49 | 山水圖 | 2008 以前 | art/shanshui-2560.jpg |
| 50 | 雙燕 | 2004 | art/swallows-2560.jpg |
| 51 | 楓之谷 雙刀 | 喬，2007 | art/maple-thief-2560.jpg |
| 52 | 舉手指的法師 | 喬，2008 | art/mage-2560.jpg |
| 53 | RYOMA ECHIZEN | 喬，2008 | art/ryoma-2560.jpg |
| 54 | NANA | 喬，2008 | art/nana-2560.jpg |
| 55 | 彩虹主持人 | 喬，2008 | art/host-2560.jpg |
| 56 | 草地上的朋友 | 喬，2008 | art/picnic-2560.jpg |
| 57 | THE POLAR EXPRESS | 約 2010 | art/polar-2560.jpg |
| 58 | うちはサスケ | CT，2012 | art/sasuke-2560.jpg |
| 59 | MONKEY・D・LUFFY | CT，2012 | art/luffy-2560.jpg |
| 60 | 火拳艾斯 | CT，2012 | art/ace-2560.jpg |
| 61 | 托拉法爾加・羅 | 喬，2015 | art/law-2560.jpg |
| 62 | 紅髮側臉 | 約 2015 | art/redhead-2560.jpg |
| 63 | 太空梭 | Chiao，2015 | art/shuttle-2560.jpg |
| 64 | 四季紙盒：秋與冬 | 約 2009 | art/seasons-back-2560.jpg |
| 65 | Just for you | 約 2009 | art/just-for-you-2560.jpg |
| 66 | 大喜之日 | 約 2010 | art/groom-2560.jpg |
| 67 | It's my show | 約 2010 | art/my-show-2560.jpg |
| 68 | Just Fighting!! | 約 2010 | art/fighting-2560.jpg |
| 69 | HELP!! | 約 2010 | art/help-2560.jpg |
| 70 | Dream | 約 2010 | art/dream-head-2560.jpg |
| 71 | DREAM | 約 2011 | art/dream-2560.jpg |
| 72 | 躺著的貓 | Chiao，約 2014 | art/nap-2560.jpg |
| 73 | 草地前的西裝 | Chiao，2014 | art/green-field-2560.jpg |
| 74 | 水都 | 約 2013 | art/venice-2560.jpg |
| 75 | 看雲 | Chiao，約 2013 | art/clouds-2560.jpg |
| 76 | TAIPEI ZOO | 約 2014 | art/zoo-2560.jpg |
| 77 | 天祐高雄 | Chiao，2014 | art/kaohsiung-2560.jpg |
| 78 | 戴眼鏡的人 | Chiao，約 2013 | art/glasses-2560.jpg |
| 79 | 郵差：草稿 | 約 2016 | art/postman-study-2560.jpg |
| 80 | 郵差 | 約 2016 | art/postman-2560.jpg |
| 81 | 馬卡龍 | 約 2016 | art/sweet-2560.jpg |
| 82 | 燈下悟空 | 2016 | art/wukong-2560.jpg |
| 83 | 燈籠巷 | 約 2016 | art/lanterns-2560.jpg |
| 84 | 打烊後的咖啡館 | 約 2015 | art/cafe-2560.jpg |
| 85 | 龍 | 約 2015 | art/dragon-2560.jpg |
| 86 | Nick | 2016 | art/nick-2560.jpg |
| 87 | 戰士與守衛 | 喬，約 2015 | art/gladiator-2560.jpg |
| 88 | 舉劍 | 喬，約 2015 | art/sword-2560.jpg |
| 89 | 火星 | 約 2015 | art/embers-2560.jpg |
| 90 | 機械側臉 | 約 2014 | art/robot-2560.jpg |
| 91 | 節目單 | 約 2014 | art/program-2560.jpg |
| 92 | 領巾 | Chiao，2015 | art/scarf-2560.jpg |
| 93 | 一口甜點 | Joe，2014 | art/dessert-2560.jpg |
<!-- works:end -->
