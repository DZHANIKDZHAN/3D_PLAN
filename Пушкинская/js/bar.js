/* Барная зона: положения оборудования и стойки, рассчитанные из data/oborudovanie.js и data/mebel.js.
   Без 3D — используется планами, тестами и (позже) 3D-моделью. */
import { back1, BACK_W } from './geometry.js';
import { barLine } from '../data/oborudovanie.js';
import { barCounter } from '../data/mebel.js';

let x = 0;
export const BAR_ITEMS = barLine.items.map(it => {
  const x0 = x; x += it.length;
  const yb = back1((x0 + x) / 2);
  return { ...it, h: it.h ?? barLine.height, x0, x1: x, y0: yb - it.depth, y1: yb };
});
export const BAR_LEN = x;                                   // длина линии оборудования
export const BAR_GAP = BACK_W - x;                          // зазор до правой стены; меньше нуля — не помещается

export const COUNTER = (() => {
  const c = barCounter, x0 = c.fromLeft, x1 = c.fromLeft + c.length;
  // проход считается от самой выступающей позиции напротив стойки
  const facing = BAR_ITEMS.filter(i => i.x1 > x0 && i.x0 < x1);
  const front = Math.min(...(facing.length ? facing : BAR_ITEMS).map(i => i.y0));
  return { ...c, x0, x1, front, y0: front - c.aisle - c.depth, y1: front - c.aisle };
})();
export const EQ_FRONT = COUNTER.front;                      // передняя кромка оборудования напротив стойки
