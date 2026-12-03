/* Барная зона: положения оборудования у стены и гостевого бара, рассчитанные из data/oborudovanie.js
   и data/mebel.js. Без 3D — используется планами, тестами и (позже) 3D-моделью. */
import { back1, BACK_W, W1, R1, SW } from './geometry.js';
import { barLine, counterTop } from '../data/oborudovanie.js';
import { guestBar, furniture } from '../data/mebel.js';

let x = 0;
export const BAR_ITEMS = barLine.items.map(it => {
  const x0 = x; x += it.length;
  const yb = back1((x0 + x) / 2);
  return { ...it, h: it.h ?? barLine.height, x0, x1: x, y0: yb - it.depth, y1: yb };
});
export const BAR_LEN = x;                                   // длина линии оборудования
export const BAR_GAP = BACK_W - x;                          // зазор до правой стены; меньше нуля — не помещается

/* передняя кромка оборудования напротив отрезка x0…x1 (самая выступающая позиция) */
export function frontOf(x0, x1){
  const f = BAR_ITEMS.filter(i => i.x1 > x0 && i.x0 < x1);
  return Math.min(...(f.length ? f : BAR_ITEMS).map(i => i.y0));
}
/* правая стена чуть наклонена: 344 у фасада, 343,5 у задней стены */
const xRight = y => W1 + (BACK_W - W1) * y / R1;

/* Гостевой бар: столешница, линия каркаса, витрина справа и места на столешнице */
export const GUEST = (() => {
  const g = guestBar;
  let x1 = W1 - g.fromRight, x0 = x1 - g.length, front = frontOf(x0, x1);
  const yBack = front - g.aisle, yTop = yBack - g.top.depth, yBody = yBack - g.body.depth;
  x1 = xRight((yTop + yBack) / 2) - g.fromRight; x0 = x1 - g.length; front = frontOf(x0, x1);
  const v = g.vitrine, vy0 = v.behindSheet ? yBody + g.inside.panel : yTop;   // за лицевым листом стойки
  const vit = { ...v, x0: x1 - v.length, x1, y0: vy0, y1: vy0 + v.depth };
  let zx = vit.x0;
  const zones = g.zones.map(z => { const len = z.length ?? (zx - x0); const r = { ...z, x0: zx - len, x1: zx }; zx -= len; return r; });
  // LED-экран на лицевой стороне: по центру под нужной зоной, но в пределах столешницы
  const s = g.ledScreen, sw = s.cols * s.module.w, sh = s.rows * s.module.h;
  const under = zones.find(z => z.id === s.under) ?? zones[0];
  const sx0 = Math.max(x0 + s.margin, Math.min((under.x0 + under.x1) / 2 - sw / 2, vit.x0 - s.margin - sw));
  const sz1 = g.height - g.top.thickness - s.fromTop;
  const screen = { ...s, x0: sx0, x1: sx0 + sw, z0: sz1 - sh, z1: sz1, w: sw, h: sh };
  return { ...g, x0, x1, front, yBack, yTop, yBody, vit, zones, screen,
    vitAisle: frontOf(vit.x0, vit.x1) - vit.y1,             // проход за витриной
    passLeft: x0 - SW };                                     // свободно между левым концом стойки и лестницей
})();
export const EQ_FRONT = GUEST.front;                        // передняя кромка оборудования напротив стойки

/* рабочие столы 1 этажа и оборудование на столешницах: z0 — высота столешницы, на которой стоит */
export const TABLES1 = furniture.filter(f => f.floor === 1);
const supportOf = id => BAR_ITEMS.find(i => i.id === id) || TABLES1.find(t => t.id === id);
export const TOP_ITEMS = counterTop.map(c => {
  const s = supportOf(c.on);
  return { ...c, support: s || null, z0: s ? s.h : 86, x0: c.x - c.w / 2, x1: c.x + c.w / 2, y0: c.y - c.d / 2, y1: c.y + c.d / 2 };
});
/* итог по технике бара 1 этажа: мощность, напряжение 380, точки воды и слива */
export const LOAD1 = (() => {
  const all = [...barLine.items, ...counterTop, { power: guestBar.vitrine.power || 0, voltage: guestBar.vitrine.voltage }];
  return {
    kw: Math.round(all.reduce((s, i) => s + (i.power || 0), 0) * 100) / 100,
    v380: all.filter(i => i.voltage === 380 && i.power).map(i => i.name),
    water: all.filter(i => i.water || i.sink).length,
    drain: all.filter(i => i.drain || i.sink).length,
  };
})();
