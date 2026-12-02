// Проверка прогулки: node tests/walk.test.mjs
// Проводит человека по маршруту через зоны из js/walk-zones.js. Точки маршрута считаются из размеров,
// поэтому тест сам подстраивается под правки data/. Мебель и оборудование — препятствия.
// Код выхода 1 — где-то не пройти.
import * as G from '../js/geometry.js';
import { tryMove, blocked, SPOTS, BODY } from '../js/walk-zones.js';
import { GUEST } from '../js/bar.js';
import { newDoors } from '../data/otdelka.js';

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
  console.log(`${good ? 'ок    ' : 'ОШИБКА'} ${label.padEnd(44)} x=${r.x} y=${r.y} пол=${r.floor}`);
}
const near = (a, b, tol = 2) => Math.abs(a - b) <= tol;
const hall1Y = Math.round(G.FLIGHT_Y * 0.55);
const flightY = Math.round((G.FLIGHT_Y + G.back1(G.W1)) / 2), mid2 = Math.round((G.RAIL_X + G.STORE_X) / 2);
const doorX = Math.round((G.STORE_DOOR_X0 + G.STORE_DOOR_X1) / 2);
const d1 = newDoors.find(d => d.floor === 2 && d.wall === 'склад-зал'), d1y = Math.round(d1.from + d1.width / 2);
const top2X = G.W1 + 30;                                       // выход с лестницы на 2 этаж, перед диванами
const railY = 228;                                             // между креслами у перил и киоском

Object.assign(fp, { x: G.VEST_CX, y: -20, foot: 0 });
step('вход → зал 1 этажа', Math.round(G.VEST_CX), 45, r => r.y === 45 && r.floor === 0);
step('к забежным ступеням у входа', 40, 45, r => r.x === 40 && r.floor > 0);
step('вверх по прямому маршу', Math.round(G.SW / 2), G.LOW_L - 2, r => r.y === G.LOW_L - 2 && r.floor > G.LAND_Z - 30);
step('на площадку', Math.round(G.SW / 2), flightY, r => r.y === flightY);
step('по верхнему маршу на 2 этаж', top2X, flightY, r => r.x === top2X && r.floor === G.H1);
step('мимо столика к залу', top2X + 6, 300, r => r.y === 300 && r.floor === G.H1);
step('по залу 2 этажа', mid2, 250, r => near(r.x, mid2) && near(r.y, 250));
step('к перилам второго света (стоп)', 0, railY, r => near(r.x, G.RAIL_X + 18, 6));
step('к новой двери склада', G.STORE_X - 30, d1y, r => r.x === G.STORE_X - 30 && r.y === d1y);
step('в склад сквозь шторы', G.STORE_X + 60, d1y, r => r.x === G.STORE_X + 60);
step('через склад к двери санузла', doorX, Math.round(G.STORE_Y / 2), r => r.x === doorX);
step('в санузел', doorX, Math.round((G.STORE_Y + G.back2(doorX)) / 2), r => r.y === Math.round((G.STORE_Y + G.back2(doorX)) / 2));
Object.assign(fp, { x: mid2, y: 250, foot: G.H1 });
step('2 этаж: сквозь диван не пройти (стоп)', 490, 430, r => !blocked(r.x, r.y, 2) && r.y < 400);
Object.assign(fp, { x: Math.round((G.SW + G.W1) / 2), y: hall1Y, foot: 0 });
step('1 этаж: к стенке лестницы (стоп)', 0, hall1Y, r => near(r.x, G.SW + 25, 6) && r.floor === 0);
step('1 этаж: к гостевому бару (стоп у стойки)', Math.round((GUEST.x0 + GUEST.vit.x0) / 2), 330,
  r => near(r.y, Math.round(GUEST.yTop - BODY), 6) && r.floor === 0);
Object.assign(fp, { x: SPOTS.bar.x, y: SPOTS.bar.y, foot: 0 });
step('за стойкой: вдоль оборудования', 300, SPOTS.bar.y, r => r.x === 300);
step('за стойкой: под нижний марш, к рабочим столам', 75, 345, r => r.x === 75 && r.y === 345 && r.floor === 0);
step('в угол, где мойка (стоп)', 40, Math.round(G.back1(0) - 30), r => r.y < 360 && r.x > 60);
Object.assign(fp, { x: Math.round((G.SW + G.W1) / 2), y: Math.round((G.WIND_Y + G.Y_CUT) / 2), foot: 0 });
step('1 этаж: стенка кладовки осталась (стоп)', 0, Math.round((G.WIND_Y + G.Y_CUT) / 2), r => r.x > G.CLOSET_X + G.CLOSET_T && r.floor === 0);

// известная проблема плана: слева между стойкой и лестницей узко — из зала за стойку не попасть
Object.assign(fp, { x: Math.round(GUEST.x0 - 5), y: Math.round(GUEST.yTop - 30), foot: 0 });
const r = go(Math.round(GUEST.x0 - 5), Math.round(GUEST.yBack + 30));
console.log(`${r.y > GUEST.yBack ? 'есть  ' : 'нет   '} проход из зала за стойку слева у лестницы       ${r.y > GUEST.yBack ? '' : '(узко — отмечено на схеме бара)'}`);

if (failed) { console.log(`\nНе прошло проверок: ${failed}`); process.exit(1); }
console.log('\nВсе маршруты проходятся.');
