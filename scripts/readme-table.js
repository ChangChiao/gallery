// Rewrites the list of works in README.md from data/exhibition.json.
// With --check it only reports whether the list is up to date.
import { readFile, writeFile } from 'node:fs/promises';
import { byline } from '../src/data.js';

const readme = new URL('../README.md', import.meta.url);
const { works } = JSON.parse(
  await readFile(new URL('../data/exhibition.json', import.meta.url), 'utf8'),
);
const table = [
  '| 編號 | 名稱 | 作者、年份 | 圖檔 |',
  '|---|---|---|---|',
  ...works.map((w, i) => `| ${i + 1} | ${w.title} | ${byline(w) || '—'} | art/${w.id}-2560.jpg |`),
].join('\n');

const before = await readFile(readme, 'utf8');
const section = /(<!-- works:start -->\n)[\s\S]*?(\n<!-- works:end -->)/;
if (!section.test(before))
  throw new Error('README.md has lost its works:start / works:end markers');
const after = before.replace(section, (_, start, end) => start + table + end);

if (!process.argv.includes('--check')) {
  await writeFile(readme, after);
} else if (after !== before) {
  console.error('README.md is out of date, run: npm run readme');
  process.exitCode = 1;
}
