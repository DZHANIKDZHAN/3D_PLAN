// Проверка прогулки: node tests/walk.test.mjs
// Проводит человека по маршруту через зоны из js/walk-zones.js. Точки маршрута считаются из размеров,
// поэтому тест сам подстраивается под правки data/razmery.js. Код выхода 1 — где-то не пройти.
import * as G from '../js/geometry.js';
import { tryMove } from '../js/walk-zones.js';

const fp = { x: 0, y: 0, foot: 0 };
function go(tx, ty){
  for (let i = 0; i < 4000; i++) {
    const dx = tx - fp.x, dy = ty - fp.y, d = Math.hypot(dx, dy);
    if (d < 1) break;
    const s = Math.min(5, d), bx = fp.x, by = fp.y;
    tryMove(fp, dx / d * s, dy / d * s);
    if (fp.x === bx && fp.y === by) break;
  }
  return { x: Math.round(fp.x), y: Math.round(fp.y), floor: Math.round(fp.foot) };
}
let failed = 0;
function step(label, tx, ty, check){
  const r = go(tx, ty), good = check(r);
  if (!good) failed++;
  console.log(`${good ? 'ок    ' : 'ОШИБКА'} ${label.padEnd(38)} x=${r.x} y=${r.y} пол=${r.floor}`);
}
const near = (a, b, tol = 2) => Math.abs(a - b) <= tol;
const hall1Y = Math.round(G.FLIGHT_Y * 0.55), hall2Y = Math.round(G.DEPTH2 * 0.44);
const flightY = Math.round((G.FLIGHT_Y + G.back1(G.W1)) / 2), mid2 = Math.round((G.RAIL_X + G.STORE_X) / 2);
const doorX = Math.round((G.STORE_DOOR_X0 + G.STORE_DOOR_X1) / 2);

Object.assign(fp, { x: G.VEST_CX, y: -20, foot: 0 });
step('вход → зал 1 этажа', Math.round(G.VEST_CX), 45, r => r.y === 45 && r.floor === 0);
step('к забежным ступеням у входа', 40, 45, r => r.x === 40 && r.floor > 0);
step('вверх по прямому маршу', Math.round(G.SW / 2), G.LOW_L - 2, r => r.y === G.LOW_L - 2 && r.floor > G.LAND_Z - 30);
step('на площадку', Math.round(G.SW / 2), flightY, r => r.y === flightY);
step('по верхнему маршу на 2 этаж', mid2, flightY, r => r.x === mid2 && r.floor === G.H1);
step('по залу 2 этажа', mid2, hall2Y, r => r.y === hall2Y && r.floor === G.H1);
step('к перилам второго света (стоп)', 0, hall2Y, r => near(r.x, G.RAIL_X + 18, 6));
step('к двери склада', doorX, Math.round((G.STORE_Y + G.back2(doorX)) / 2), r => r.x === doorX);
step('в склад', doorX, Math.round(G.STORE_Y / 2), r => r.y === Math.round(G.STORE_Y / 2));
Object.assign(fp, { x: Math.round((G.SW + G.W1) / 2), y: hall1Y, foot: 0 });
step('1 этаж: к стенке лестницы (стоп)', 0, hall1Y, r => near(r.x, G.SW + 25, 6) && r.floor === 0);
step('1 этаж: под верхний марш', Math.round((G.SW + G.W1) / 2), Math.round(G.back1(G.W1) - 22), r => r.floor === 0);
step('1 этаж: под нижний марш, где снесли стенку', 40, Math.round(G.back1(0) - 30), r => r.x === 40 && r.floor === 0);
Object.assign(fp, { x: Math.round((G.SW + G.W1) / 2), y: Math.round((G.WIND_Y + G.Y_CUT) / 2), foot: 0 });
step('1 этаж: стенка кладовки осталась (стоп)', 0, Math.round((G.WIND_Y + G.Y_CUT) / 2), r => r.x > G.CLOSET_X + G.CLOSET_T && r.floor === 0);

if (failed) { console.log(`\nНе прошло проверок: ${failed}`); process.exit(1); }
console.log('\nВсе маршруты проходятся.');
