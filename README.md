# 畫廊

三間展廳，36 件作品。

## 在電腦上開啟

直接雙擊 index.html 不會動，瀏覽器會擋下本機檔案的讀取。請在這個資料夾開終端機，執行其中一行：

    npx serve .
    python3 -m http.server 8000

再用瀏覽器打開終端機顯示的網址（第二種是 http://localhost:8000）。

## 放到網路上

整個資料夾是靜態網站，不用建置，可以直接上傳到任何靜態網站空間。

## 檔案

- index.html：頁面與程式
- gallery.json：作品名稱、作者、年份、短評與掛畫位置，改文字就改這裡
- art/：作品圖，-1024 是遠看用，-2560 是湊近看用（較大的那份）
- light.webp、floor.jpg：展廳光影與地板
- vendor/：three.js 0.180.0（MIT 授權）

中文字型從 Google Fonts 載入，離線時改用系統字型。

## 作品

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
