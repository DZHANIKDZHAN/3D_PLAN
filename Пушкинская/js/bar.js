/* Барная зона: положения оборудования и стойки, рассчитанные из data/oborudovanie.js и data/mebel.js.
   Без 3D — используется планами, тестами и (позже) 3D-моделью. */
import { back1, BACK_W } from './geometry.js';
import { barLine } from '../data/oborudovanie.js';
import { barCounter } from '../data/mebel.js';

export const BAR_H = barLine.height;
let x = 0;
export const BAR_ITEMS = barLine.items.map(it => {
  const x0 = x; x += it.length;
  const yb = back1((x0 + x) / 2);
  return { ...it, x0, x1: x, y0: yb - it.depth, y1: yb };
});
export const BAR_LEN = x;                                   // длина линии оборудования
export const BAR_GAP = BACK_W - x;                          // зазор до правой стены
export const EQ_FRONT = back1(0) - Math.max(...barLine.items.map(i => i.depth));   // передняя кромка оборудования
export const COUNTER = (() => {
  const c = barCounter, y1 = EQ_FRONT - c.aisle;
  return { ...c, x0: c.fromLeft, x1: c.fromLeft + c.length, y0: y1 - c.depth, y1 };
})();
