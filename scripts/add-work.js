// Hangs a new work: npm run add-work -- photo.jpg --id sunset --title 夕陽 --medium 水彩
import { rm } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { FRAMES } from '../src/frames.js';
import { ROOMS } from '../src/layout.js';
import { bakeLight } from './lib/light.js';
import {
  chineseNumber,
  pathOf,
  readProject,
  run,
  updateCount,
  UserError,
  writeProject,
} from './lib/project.js';
import { CENTRE_HEIGHT, freeSpaces, lampsFor, positionIn, tourIndex } from './lib/walls.js';

const HELP = `新增畫作：

  npm run add-work -- <照片> --id <英文代號> --title <名稱> --medium <媒材> [選項]

必填
  --id       英文小寫、數字、連字號，用在檔名，例如 sunset
  --title    作品名稱
  --medium   媒材，例如 水彩

選填
  --artist   作者
  --year     年份
  --note     短評
  --size     畫作長邊，單位公尺（預設：第二展廳 1.4，其他展廳 0.8）
  --room     展廳 1 到 ${ROOMS.length}（預設：自動挑空位最寬的）
  --frame    畫框 ${Object.keys(FRAMES).join('、')}（預設 oak）
  --mat      畫與框之間的白邊寬度，單位公尺（預設 0.05，不要白邊填 0）
  --dry-run  只顯示會掛在哪裡，不寫入檔案

其他
  npm run add-work -- --spaces     列出所有空位
  npm run remove-work -- <代號>    移除用這個工具新增的作品
`;
const FRAME_WIDTH = { gold: 0.075, white: 0.09, walnut: 0.05, oak: 0.035, black: 0.035 };
const SIDES = { 0: { 1: '西', '-1': '東' }, 2: { 1: '北', '-1': '南' } };

const round = (metres) => Number(metres.toFixed(4));
const wallName = ({ room, ax, s }) => `第${chineseNumber(room + 1)}展廳${SIDES[ax][s]}牆`;

function readOptions() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        ...Object.fromEntries(
          ['id', 'title', 'medium', 'artist', 'year', 'note', 'size', 'room', 'frame', 'mat'].map(
            (name) => [name, { type: 'string' }],
          ),
        ),
        'dry-run': { type: 'boolean' },
        spaces: { type: 'boolean' },
        help: { type: 'boolean' },
      },
    });
  } catch (error) {
    throw new UserError(`${error.message}\n\n${HELP}`);
  }
}

function numberIn(text, name, min, max) {
  const value = Number(text);
  if (!(value >= min && value <= max)) throw new UserError(`--${name} 要介於 ${min} 和 ${max}`);
  return value;
}

/** Picture as upright sRGB with its pixel size. Camera data such as GPS is dropped on export. */
async function openPhoto(file) {
  try {
    const { data, info } = await sharp(file)
      .rotate()
      .flatten({ background: '#ffffff' })
      .toColourspace('srgb')
      .png({ compressionLevel: 1 })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch (error) {
    throw new UserError(
      `讀不到照片 ${file}（${error.message}）\n` +
        'iPhone 的 HEIC 檔請先轉成 JPG：sips -s format jpeg 原檔.heic --out 新檔.jpg',
    );
  }
}

/** Picks the space that leaves the most room around the work. */
function choosePlace(scene, photo, values) {
  const frame = values.frame ?? 'oak';
  if (!Object.hasOwn(FRAMES, frame)) {
    throw new UserError(`沒有 ${frame} 這種畫框，可用：${Object.keys(FRAMES).join('、')}`);
  }
  const mat = numberIn(values.mat ?? 0.05, 'mat', 0, 0.3);
  const wanted = values.room && numberIn(values.room, 'room', 1, ROOMS.length) - 1;
  const size = values.size && numberIn(values.size, 'size', 0.2, 2);
  const options = freeSpaces(scene)
    .filter((space) => wanted === undefined || space.room === wanted)
    .map((space) => {
      const scale = (size ?? (space.room === 1 ? 1.4 : 0.8)) / Math.max(photo.width, photo.height);
      const work = {
        frame,
        fw: FRAME_WIDTH[frame],
        mat,
        w: round(photo.width * scale),
        h: round(photo.height * scale),
      };
      const centre = positionIn(space, work);
      const al = centre === null ? null : round(centre);
      const { room, ax, s, p, from, to } = space;
      return {
        slack: to - from - work.w,
        place: { ...work, ax, s, p, al, room, cy: CENTRE_HEIGHT },
      };
    })
    .filter(({ place }) => place.al !== null)
    .sort((a, b) => b.slack - a.slack);
  if (!options.length) {
    throw new UserError('找不到夠寬的牆面。可以縮小 --size、換 --room，或用 --spaces 查看空位');
  }
  return options[0].place;
}

run(async () => {
  const { values, positionals } = readOptions();
  const project = await readProject();
  const { exhibition, scene } = project;

  if (values.spaces) {
    for (const space of freeSpaces(scene)) {
      console.log(`${wallName(space)}  可用寬度 ${(space.to - space.from).toFixed(2)} 公尺`);
    }
    return;
  }
  if (values.help || !positionals.length) {
    console.log(HELP);
    return;
  }
  if (positionals.length > 1) {
    throw new UserError(`一次只能加一張照片。名稱有空格時要加引號：${positionals.join(' ')}`);
  }
  for (const name of ['id', 'title', 'medium']) {
    if (!values[name]?.trim()) throw new UserError(`缺少 --${name}\n\n${HELP}`);
  }
  const { id, title, medium, artist = '', year = '', note = '' } = values;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) {
    throw new UserError('--id 只能用英文小寫、數字和連字號');
  }
  if (exhibition.works.some((w) => w.id === id)) throw new UserError(`代號 ${id} 已經有作品在用`);

  const photo = await openPhoto(positionals[0]);
  const place = { id, ...choosePlace(scene, photo, values), added: true };
  place.spots = lampsFor(place);
  const index = tourIndex(exhibition.works, scene.works, place);
  const summary =
    `${title}：${wallName(place)}，第 ${index + 1} 號，` +
    `畫面 ${(place.w * 100).toFixed(0)} × ${(place.h * 100).toFixed(0)} 公分`;
  if (values['dry-run']) {
    console.log(`${summary}（尚未寫入）`);
    return;
  }

  const count = exhibition.works.length;
  exhibition.works.splice(index, 0, { id, title, artist, year, medium, note });
  scene.works.push(place);
  updateCount(project, count, count + 1);
  const { light, charts } = await bakeLight(scene);
  scene.charts = charts;

  const files = [1024, 2560].map((size) => ({ size, path: pathOf(`art/${id}-${size}.jpg`) }));
  try {
    await Promise.all(
      files.map(({ size, path }) =>
        sharp(photo.data)
          .resize(size, size, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 85, mozjpeg: true })
          .toFile(path),
      ),
    );
  } catch (error) {
    await Promise.all(files.map(({ path }) => rm(path, { force: true })));
    throw error;
  }
  await writeProject(project, light);

  console.log(`已新增 ${summary}`);
  if (Math.max(photo.width, photo.height) < 2560) {
    console.log(`提醒：照片長邊只有 ${Math.max(photo.width, photo.height)} 像素，湊近看會比較模糊`);
  }
  if (year)
    console.log(`請確認展覽說明的年份仍然正確：「${exhibition.summary}」（data/exhibition.json）`);
});
