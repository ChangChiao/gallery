// Takes down a work that was hung with add-work: npm run remove-work -- sunset
import { rm } from 'node:fs/promises';
import { bakeLight } from './lib/light.js';
import { pathOf, readProject, run, updateCount, UserError, writeProject } from './lib/project.js';

run(async () => {
  const id = process.argv[2];
  if (!id) throw new UserError('請指定作品代號：npm run remove-work -- <代號>');
  const project = await readProject();
  const { exhibition, scene } = project;
  const place = scene.works.find((w) => w.id === id);
  if (!place) throw new UserError(`沒有代號為 ${id} 的作品`);
  if (!place.added) {
    throw new UserError(
      `${id} 是原本就有的作品，它的燈光已經算進 data/light-base.webp，無法單獨移除`,
    );
  }

  const count = exhibition.works.length;
  exhibition.works = exhibition.works.filter((w) => w.id !== id);
  exhibition.preload = exhibition.preload.filter((other) => other !== id);
  scene.works = scene.works.filter((w) => w.id !== id);
  scene.charts = scene.charts.filter((c) => c.work !== id);
  updateCount(project, count, count - 1);
  const { light, charts } = await bakeLight(scene);
  scene.charts = charts;
  await writeProject(project, light);
  await Promise.all(
    [1024, 2560].map((size) => rm(pathOf(`art/${id}-${size}.jpg`), { force: true })),
  );
  console.log(`已移除 ${id}`);
});
