// Everything on top of the 3D view. Knows the DOM, not the scene.
import { byline } from './data.js';
import { DIVIDERS, DOOR_HALF, HALL, ROOMS } from './layout.js';

export const $ = (id) => document.getElementById(id);

const ICONS = {
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14M16 5v14',
  loud: 'M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11',
  muted: 'M16 9.5l5 5M21 9.5l-5 5',
};
const SEAL = '#a8281c';
const PAPER = '#fbfaf6';
const INK = '#1c1b19';
const ROOM_COLORS = ['#c9d1cc', '#efebe0', '#ddcfc2', '#cdd3da', '#dedbd0', '#dccfd0', '#e9e6dd'];
const TIP_MS = 4500;

/** @param onPick called with the index of a work chosen in the catalogue or on the plan */
export function createUi({ exhibition, works, benches, onPick }) {
  const thumbnails = buildCatalogue(exhibition.rooms, works, onPick);
  const plan = buildPlan(works, benches, onPick);
  let tipTimer;

  return {
    showLabel(work) {
      const credit = byline(work);
      $('l-title').textContent = work.title;
      $('l-by').textContent = credit;
      $('l-by').hidden = !credit;
      $('l-meta').textContent = work.medium;
      $('l-note').textContent = work.note || '';
      $('l-note').hidden = !work.note;
      $('label').hidden = false;
      $('stick').classList.remove('on');
    },
    hideLabel({ showStick }) {
      $('label').hidden = true;
      $('stick').classList.toggle('on', showStick);
    },
    setCloseUp(on) {
      $('close-up').textContent = on ? '退後看全貌' : '湊近細看';
    },
    setCount(index) {
      $('count').textContent = `${index < 0 ? '–' : index + 1} / ${works.length}`;
    },
    setTour(on) {
      $('tour').setAttribute('aria-pressed', on);
      $('tour-i').setAttribute('d', on ? ICONS.pause : ICONS.play);
    },
    setSound(on) {
      $('sound').setAttribute('aria-pressed', on);
      $('waves').setAttribute('d', on ? ICONS.loud : ICONS.muted);
    },
    setFade(on) {
      $('fade').style.opacity = on ? 1 : 0;
    },
    setThumbnail(index, url) {
      thumbnails[index].src = url;
    },
    updatePlan: plan.update,
    centrePlan: plan.centre,
    get drawerOpen() {
      return !$('drawer').hidden;
    },
    setDrawer(open) {
      $('drawer').hidden = !open;
      $('list').setAttribute('aria-expanded', open);
      (open ? $('shut') : $('view')).focus();
    },
    showBar() {
      $('intro').hidden = true;
      $('bar').hidden = false;
    },
    tip(text) {
      $('tip').textContent = text;
      $('tip').style.opacity = 1;
      clearTimeout(tipTimer);
      tipTimer = setTimeout(() => {
        $('tip').style.opacity = 0;
      }, TIP_MS);
    },
  };
}

/** Loading state of the start button; available before the data has arrived. */
export const startButton = {
  progress(share) {
    $('enter').textContent = `載入中 ${Math.min(99, Math.round(share * 100))}%`;
  },
  ready() {
    $('enter').disabled = false;
    $('enter').textContent = '走進展廳';
  },
  fail(message) {
    $('enter').disabled = true;
    $('enter').textContent = message;
  },
};

function buildCatalogue(rooms, works, onPick) {
  const thumbnails = [];
  const create = (tag, text = '') => {
    const element = document.createElement(tag);
    element.textContent = text;
    return element;
  };
  rooms.forEach((name, room) => {
    $('rows').append(create('h3', name));
    works.forEach((work, i) => {
      if (work.room !== room) return;
      const row = create('button');
      row.className = 'row';
      row.onclick = () => onPick(i);
      const image = create('img');
      image.alt = '';
      thumbnails[i] = image;
      const text = create('span');
      text.append(
        create('b', `${i + 1}\u3000${work.title}`),
        create('span', byline(work) || work.medium),
      );
      row.append(image, text);
      $('rows').append(row);
    });
  });
  return thumbnails;
}

function buildPlan(works, benches, onPick) {
  const draw = (tag, attributes, parent = $('plan')) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    parent.append(element);
    return element;
  };
  const { west, east, halfDepth: D } = HALL;
  const walls = DIVIDERS.map(([from, to]) => (from + to) / 2);

  ROOMS.forEach(([x, end], i) =>
    draw('rect', { x, y: -D, width: end - x, height: 2 * D, fill: ROOM_COLORS[i] }),
  );
  for (const x of walls) {
    draw('rect', {
      x: x - 0.3,
      y: -DOOR_HALF,
      width: 0.6,
      height: 2 * DOOR_HALF,
      fill: '#e6e1d5',
    });
  }
  const dividers = walls.map((x) => `M${x} ${-D}V${-DOOR_HALF}M${x} ${DOOR_HALF}V${D}`).join('');
  draw('path', {
    d: `M${west} -1.15V${-D}H${east}V${D}H${west}V1.15${dividers}`,
    fill: 'none',
    stroke: INK,
    'stroke-width': 0.32,
  });
  for (const [x, z, width, height] of benches) {
    draw('rect', { x: x - width / 2, y: z - height / 2, width, height, fill: '#a98c68' });
  }

  const dots = works.map((work, i) => {
    const x = work.x + work.normal[0] * 0.75;
    const z = work.z + work.normal[1] * 0.75;
    const group = draw('g', { class: 'd' });
    group.onclick = () => onPick(i);
    const circle = draw(
      'circle',
      { cx: x, cy: z, r: 0.62, fill: PAPER, stroke: INK, 'stroke-width': 0.07 },
      group,
    );
    const number = draw(
      'text',
      { x, y: z + 0.24, 'text-anchor': 'middle', 'font-size': 0.68, 'font-weight': 500, fill: INK },
      group,
    );
    number.textContent = i + 1;
    return { circle, number };
  });
  const you = draw('path', { d: 'M0 -.75L.5 .5L0 .22L-.5 .5Z', fill: SEAL });

  return {
    /** Scrolls the plan, which is wider than the drawer, to the visitor. */
    centre: () => you.scrollIntoView({ block: 'nearest', inline: 'center' }),
    update(me, current) {
      const degrees = ((me.yaw * 180) / Math.PI).toFixed(0);
      you.setAttribute(
        'transform',
        `translate(${me.x.toFixed(2)} ${me.z.toFixed(2)}) rotate(${degrees})`,
      );
      dots.forEach(({ circle, number }, i) => {
        circle.setAttribute('fill', i === current ? SEAL : PAPER);
        number.setAttribute('fill', i === current ? '#fff' : INK);
      });
    },
  };
}
