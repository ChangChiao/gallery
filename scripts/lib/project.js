// Reading and writing the gallery's data files.
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import prettier from 'prettier';

const root = new URL('../../', import.meta.url);
export const pathOf = (relative) => fileURLToPath(new URL(relative, root));
const readJson = async (relative) => JSON.parse(await readFile(pathOf(relative), 'utf8'));

export async function readProject() {
  const [exhibition, scene, html, readme] = await Promise.all([
    readJson('data/exhibition.json'),
    readJson('data/scene.json'),
    readFile(pathOf('index.html'), 'utf8'),
    readFile(pathOf('README.md'), 'utf8'),
  ]);
  return { exhibition, scene, html, readme };
}

/** One line per work and chart, so a change shows up as a small diff. */
export function formatScene(scene) {
  const fields = Object.entries(scene).map(([key, value]) => {
    const isTable = Array.isArray(value) && typeof value[0] === 'object';
    if (!isTable) return `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`;
    const rows = value.map((row) => `    ${JSON.stringify(row)}`).join(',\n');
    return `  ${JSON.stringify(key)}: [\n${rows}\n  ]`;
  });
  return `{\n${fields.join(',\n')}\n}\n`;
}

export async function writeProject({ exhibition, scene, html, readme }, light) {
  const text = await prettier.format(JSON.stringify(exhibition, null, 2), { parser: 'json' });
  await Promise.all([
    writeFile(pathOf('data/exhibition.json'), text),
    writeFile(pathOf('data/scene.json'), formatScene(scene)),
    writeFile(pathOf('index.html'), html),
    writeFile(pathOf('README.md'), readme),
    writeFile(pathOf('light.webp'), light),
  ]);
  execFileSync(process.execPath, [pathOf('scripts/readme-table.js')]);
}

/** 1 to 999 in Chinese numerals. */
export function chineseNumber(n) {
  const digits = '零一二三四五六七八九';
  if (n < 10) return digits[n];
  if (n < 20) return `十${n % 10 ? digits[n % 10] : ''}`;
  if (n < 100) return digits[Math.floor(n / 10)] + `十${n % 10 ? digits[n % 10] : ''}`;
  const rest = n % 100;
  const tens = rest >= 10 && rest < 20 ? `一${chineseNumber(rest)}` : chineseNumber(rest);
  return `${digits[Math.floor(n / 100)]}百${rest ? (rest < 10 ? '零' : '') + tens : ''}`;
}

/** Updates every place that mentions the number of works. */
export function updateCount(project, before, after) {
  const replace = (text) =>
    text
      .replaceAll(`，${chineseNumber(before)}件作品`, `，${chineseNumber(after)}件作品`)
      .replaceAll(`掛著${chineseNumber(before)}幅`, `掛著${chineseNumber(after)}幅`)
      .replaceAll(`，${before} 件作品`, `，${after} 件作品`);
  project.exhibition.tagline = replace(project.exhibition.tagline);
  project.html = replace(project.html);
  project.readme = replace(project.readme);
}

/** Prints an error meant for the user without a stack trace. */
export class UserError extends Error {}
export async function run(main) {
  try {
    await main();
  } catch (error) {
    console.error(error instanceof UserError ? `錯誤：${error.message}` : error);
    process.exitCode = 1;
  }
}
