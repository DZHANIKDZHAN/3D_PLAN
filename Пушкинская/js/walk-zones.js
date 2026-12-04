/* Где можно ходить в прогулке от первого лица. Без 3D — используется сайтом и тестом.
   ZONES — прямоугольники, где может стоять центр человека (отступ ~18–22 см от стен),
   у каждого своя высота пола. Зоны перекрываются там, где можно пройти; лестницы — пандусы.
   OBSTACLES — мебель и оборудование на полу: сквозь них не пройти (центр человека держится в BODY см от края);
   то, что висит на стенах и потолке (телевизоры, розетки, камеры, огнетушители, планы эвакуации), сюда не входит.
   Вентиляция (data/ventilyaciya.js) входит только там, где её низ ниже HEAD_CLEAR над полом: над проходами
   должно оставаться не меньше 2,0 м, а ниже — это препятствие (спуск к отверстиям в фасаде, вентилятор, отводы).
   Шаг принимается, если новая точка попала в зону с перепадом пола не больше STEP_MAX и не в препятствие. */
import { SW, W1, L1, H1, VEST_X0, VEST_X1, VEST_D, VEST_CX, DOOR_U0, FACADE_Y, D, WIND_Y, WIND_N, R, LAND_Z, LOW_L,
  FLIGHT_Y, RAIL_X, STORE_X, STORE_Y, STORE_T, STORE_DOOR_X0, STORE_DOOR_X1, LEN2, DEPTH2,
  back1, back2, straightH, Y_CUT, soffitAt } from './geometry.js';
import { BAR_ITEMS, GUEST } from './bar.js';
import { furniture } from '../data/mebel.js';
import { equipment } from '../data/oborudovanie.js';
import { fixtures } from '../data/santehnika.js';
import { partitions, newDoors } from '../data/otdelka.js';
import { ducts as V_DUCTS, fans as V_FANS, valves as V_VALVES } from '../data/ventilyaciya.js';

// под лестницей можно пройти там, где снесена стенка кладовки и низ марша выше головы (~185 см)
let Y_HEAD = Y_CUT;
while (Y_HEAD < LOW_L && soffitAt(Y_HEAD) < 185) Y_HEAD += 1;

// BODY — сколько см держится центр человека от мебели. Узкая фигура (владелец 03.12.2026): проходит в щель
// ~36 см между стойкой и лестницей. Настоящему человеку там — только боком.
export const EYE = 160, STEP_MAX = 50, BODY = 9;
export const windH = (x, y) => { const a = Math.atan2(y - WIND_Y, x - SW) * 180 / Math.PI + 360; return Math.min(1, Math.max(0, (270 - a) / 90)) * WIND_N * R; };
export const lowH = (x, y) => y < WIND_Y ? windH(x, y) : straightH(y);
export const upH = x => LAND_Z + Math.min(1, Math.max(0, (x - SW) / (W1 - SW))) * (H1 - LAND_Z);

// проход у склада закрыт новой стеной — там санузел, вход в него через склад
const closed2 = partitions.some(p => p.floor === 2);
export const ZONES = [
  { name:'тамбур',            x0:VEST_X0+22, x1:VEST_X1-22, y0:-VEST_D+22, y1:30, h:() => 0 },
  // дверь и улица перед входом: из прогулки можно выйти на пару метров и посмотреть на фасад и вывеску
  { name:'входная дверь',     x0:VEST_X0+DOOR_U0+20, x1:VEST_X0+DOOR_U0+D.vestibule.doorWidth-20, y0:FACADE_Y-30, y1:-VEST_D+30, h:() => 0 },
  { name:'улица',             x0:-140, x1:W1+140, y0:FACADE_Y-300, y1:FACADE_Y-20, h:() => 0 },
  { name:'зал 1 этажа',       x0:SW+9, x1:W1-22, y0:20, y1:back1(W1)-20, h:() => 0 },
  { name:'под лестницей',     x0:18, x1:SW+42, y0:Math.max(Y_CUT+18, Y_HEAD), y1:back1(0)-20, h:() => 0 },
  { name:'забежные ступени',  x0:18, x1:SW+42, y0:18, y1:WIND_Y-18, h:(x,y) => x >= SW ? 0 : windH(x,y) },
  { name:'нижний марш',       x0:20, x1:SW-20, y0:70, y1:LOW_L, h:(x,y) => lowH(x,y) },
  { name:'площадка',          x0:20, x1:SW-20, y0:LOW_L-22, y1:back1(0)-22, h:() => LAND_Z },
  { name:'верхний марш',      x0:SW-38, x1:W1+20, y0:FLIGHT_Y+19, y1:back1(W1)-20, h:(x) => upH(x) },
  { name:'зал 2, у перил',    x0:RAIL_X+18, x1:STORE_X-18, y0:20, y1:FLIGHT_Y-18, h:() => H1 },
  { name:'зал 2, за лестницей', x0:W1, x1:STORE_X-18, y0:20, y1:back2(STORE_X)-20, h:() => H1 },
  { name: closed2 ? 'санузел' : 'проход к складу', x0: closed2 ? STORE_X+STORE_T+18 : STORE_X-35, x1:LEN2-20, y0:STORE_Y+20, y1:back2(LEN2)-20, h:() => H1 },
  { name:'дверь склада',      x0:STORE_DOOR_X0+18, x1:STORE_DOOR_X1-18, y0:STORE_Y-36, y1:STORE_Y+34, h:() => H1 },
  ...newDoors.filter(d => d.floor === 2 && d.wall === 'склад-зал').map(d =>
    ({ name:'дверь склада из зала', x0:STORE_X-30, x1:STORE_X+STORE_T+30, y0:d.from+18, y1:d.from+d.width-18, h:() => H1 })),
  { name:'склад',             x0:STORE_X+STORE_T+20, x1:LEN2-20, y0:20, y1:STORE_Y-STORE_T-20, h:() => H1 },
];

/* Группы для кнопок «показать / убрать» на сайте. Скрытая группа в прогулке не мешает ходить. */
export const CATS = [
  { id:'bar',     name:'Оборудование бара' },
  { id:'top',     name:'Техника на столах' },
  { id:'work',    name:'Рабочие столы' },
  { id:'guest',   name:'Гостевой бар' },
  { id:'soft',    name:'Диваны и кресла' },
  { id:'tables',  name:'Столы и стулья' },
  { id:'curtain', name:'Шторы' },
  { id:'other',   name:'Склад, санузел, киоск' },
  { id:'el',      name:'Розетки и выключатели' },   // щит ЩР-1 сюда не входит: он строится вместе со зданием (app.js) и кнопкой не прячется
  { id:'wires',   name:'Провода' },
  { id:'vk',      name:'Вода и канализация' },
  { id:'media',   name:'Телевизоры и вывеска' },
  // камеры, датчики дыма, огнетушители, аптечка, планы эвакуации (data/bezopasnost.js, 3D — eng3d.js): всё на стенах
  // и потолке, поэтому в OBSTACLES не входит и ходьбе не мешает
  { id:'safe',    name:'Безопасность' },
  // вентиляция ОВ В1 (data/ventilyaciya.js, 3D — eng3d.js): воздуховоды, решётки, вентилятор, клапаны, отверстия в фасаде
  { id:'vent',    name:'Вентиляция' },
];
export const furnCat = f => f.floor === 1 ? 'work' : (f.type === 'sofa' || f.type === 'armchair') ? 'soft' : f.type === 'shelf' ? 'other' : 'tables';
export const hiddenCats = new Set(['wires']);   // провода по умолчанию скрыты — показываются кнопкой «Провода»

/* препятствия: прямоугольники в плане, floor 1 или 2 */
const box = (floor, f, cat) => { const q = (f.rot || 0) % 180 === 0, w = q ? f.w : f.d, d = q ? f.d : f.w; return { floor, cat, x0:f.x-w/2, x1:f.x+w/2, y0:f.y-d/2, y1:f.y+d/2 }; };
/* Вентиляция: HEAD_CLEAR — сколько должно оставаться над полом прохода до низа воздуховода (2,0 м, см).
   FAN_K — во сколько раз корпус канального вентилятора шире его патрубка: для вида в 3D (eng3d.js) и для прогулки —
   оценка, по паспорту выбранной модели. Участок ниже HEAD_CLEAR — прямоугольник препятствия (cat 'vent': кнопка
   «Вентиляция» его убирает). Высоты 1 этажа выше H1 (стояк) относятся к полу 2 этажа. */
export const HEAD_CLEAR = 200, FAN_K = 1.6;
function ventObstacles(){
  const out = [], lvl = (fl, z) => fl === 1 && z >= H1 ? [2, z - H1] : [fl, z];
  const low = (z0, z1) => z0 < HEAD_CLEAR && z1 > 0;                  // низ ниже 2,0 м, верх выше пола
  const add = (floor, x0, x1, y0, y1) => out.push({ floor, cat:'vent', x0, x1, y0, y1 });
  for (const d of V_DUCTS) {
    const r = d.d / 20;
    for (let i = 1; i < d.points.length; i++) {
      const a = d.points[i-1], b = d.points[i], n = Math.max(1, Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2]) / 2));
      let cur = null;
      const flush = () => { if (cur) add(cur.floor, cur.x0 - r, cur.x1 + r, cur.y0 - r, cur.y1 + r); cur = null; };
      for (let k = 0; k <= n; k++) {
        const t = k / n, x = a[0] + (b[0]-a[0])*t, y = a[1] + (b[1]-a[1])*t, [fl, z] = lvl(d.floor, a[2] + (b[2]-a[2])*t);
        if (!low(z - r, z + r)) { flush(); continue; }
        if (cur && cur.floor !== fl) flush();
        if (!cur) cur = { floor:fl, x0:x, x1:x, y0:y, y1:y };
        cur.x0 = Math.min(cur.x0, x); cur.x1 = Math.max(cur.x1, x); cur.y0 = Math.min(cur.y0, y); cur.y1 = Math.max(cur.y1, y);
      }
      flush();
    }
  }
  const AX = { x:[1,0,0], y:[0,1,0], z:[0,0,1] };
  const part = (p, R, half) => {                                          // цилиндр корпуса вдоль оси axis
    const a = AX[p.axis] || AX.z, [fl, z] = lvl(p.floor, p.z);
    if (!low(z - (a[2] ? half : R), z + (a[2] ? half : R))) return;
    add(fl, p.x - (a[0] ? half : R), p.x + (a[0] ? half : R), p.y - (a[1] ? half : R), p.y + (a[1] ? half : R));
  };
  for (const f of V_FANS) part(f, f.d / 20 * FAN_K, f.len / 2);
  for (const v of V_VALVES) part(v, v.d / 20 * 1.14, 5);
  return out;
}

export const OBSTACLES = [
  ...BAR_ITEMS.map(i => ({ floor:1, cat:'bar', x0:i.x0, x1:i.x1, y0:i.y0, y1:i.y1 })),
  { floor:1, cat:'guest', x0:GUEST.x0, x1:GUEST.vit.x0, y0:GUEST.yTop, y1:GUEST.yBack },
  { floor:1, cat:'guest', x0:GUEST.vit.x0, x1:GUEST.vit.x1, y0:GUEST.vit.y0, y1:GUEST.vit.y1 },
  ...furniture.map(f => box(f.floor, f, furnCat(f))),
  ...equipment.filter(e => e.d && (e.floor === 2 || e.kind === 'kiosk')).map(e => box(e.floor, e, 'other')),
  ...fixtures.filter(f => f.floor === 2 && f.w).map(f => box(2, f, 'other')),
  ...ventObstacles(),
];
export const blocked = (x, y, floor) => OBSTACLES.some(o => o.floor === floor && !hiddenCats.has(o.cat) &&
  x > o.x0 - BODY && x < o.x1 + BODY && y > o.y0 - BODY && y < o.y1 + BODY);

export const SPOTS = {
  entry: { x:VEST_CX, y:-20, foot:0, yaw:0 },
  street:{ x:VEST_CX, y:FACADE_Y-220, foot:0, yaw:0 },
  bar:   { x:(GUEST.x0 + GUEST.vit.x0) / 2, y:(GUEST.yBack + GUEST.front) / 2, foot:0, yaw:Math.PI },
  hall2: { x:STORE_X-45, y:DEPTH2*0.58, foot:H1, yaw:Math.PI/2 },
};
export function zoneAt(x, y, foot){
  let best = null, bd = Infinity;
  for (const z of ZONES) {
    if (x < z.x0 || x > z.x1 || y < z.y0 || y > z.y1) continue;
    const h = z.h(x, y), d = Math.abs(h - foot);
    if (d <= STEP_MAX && d < bd) { bd = d; best = h; }
  }
  if (best === null) return null;
  const floor = best < STEP_MAX ? 1 : best > H1 - STEP_MAX ? 2 : 0;
  return floor && blocked(x, y, floor) ? null : best;
}
/* s — состояние человека {x, y, foot}; двигает с «скольжением» вдоль стен */
export function tryMove(s, dx, dy){
  for (const [mx, my] of [[dx,dy],[dx,0],[0,dy]]) {
    if (mx === 0 && my === 0) continue;
    const h = zoneAt(s.x + mx, s.y + my, s.foot);
    if (h !== null) { s.x += mx; s.y += my; s.foot = h; return true; }
  }
  return false;
}
