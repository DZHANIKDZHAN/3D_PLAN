/* Где можно ходить в прогулке от первого лица. Без 3D — используется сайтом и тестом.
   ZONES — прямоугольники, где может стоять центр человека (отступ ~18–22 см от стен),
   у каждого своя высота пола. Зоны перекрываются там, где можно пройти; лестницы — пандусы.
   Шаг принимается, если новая точка попала в зону с перепадом пола не больше STEP_MAX. */
import { SW, W1, L1, H1, VEST_X0, VEST_X1, VEST_D, VEST_CX, WIND_Y, WIND_N, R, LAND_Z, LOW_L,
  FLIGHT_Y, RAIL_X, STORE_X, STORE_Y, STORE_T, STORE_DOOR_X0, STORE_DOOR_X1, LEN2, DEPTH2,
  back1, back2, straightH, Y_CUT, soffitAt } from './geometry.js';

// под лестницей можно пройти там, где снесена стенка кладовки и низ марша выше головы (~185 см)
let Y_HEAD = Y_CUT;
while (Y_HEAD < LOW_L && soffitAt(Y_HEAD) < 185) Y_HEAD += 1;

export const EYE = 160, STEP_MAX = 50;
export const windH = (x, y) => { const a = Math.atan2(y - WIND_Y, x - SW) * 180 / Math.PI + 360; return Math.min(1, Math.max(0, (270 - a) / 90)) * WIND_N * R; };
export const lowH = (x, y) => y < WIND_Y ? windH(x, y) : straightH(y);
export const upH = x => LAND_Z + Math.min(1, Math.max(0, (x - SW) / (W1 - SW))) * (H1 - LAND_Z);

export const ZONES = [
  { name:'тамбур',            x0:VEST_X0+22, x1:VEST_X1-22, y0:-VEST_D+22, y1:30, h:() => 0 },
  { name:'зал 1 этажа',       x0:SW+25, x1:W1-22, y0:20, y1:back1(W1)-20, h:() => 0 },
  { name:'под лестницей',     x0:18, x1:SW+42, y0:Math.max(Y_CUT+18, Y_HEAD), y1:back1(0)-20, h:() => 0 },
  { name:'забежные ступени',  x0:18, x1:SW+42, y0:18, y1:WIND_Y-18, h:(x,y) => x >= SW ? 0 : windH(x,y) },
  { name:'нижний марш',       x0:20, x1:SW-20, y0:70, y1:LOW_L, h:(x,y) => lowH(x,y) },
  { name:'площадка',          x0:20, x1:SW-20, y0:LOW_L-22, y1:back1(0)-22, h:() => LAND_Z },
  { name:'верхний марш',      x0:SW-38, x1:W1+20, y0:FLIGHT_Y+19, y1:back1(W1)-20, h:(x) => upH(x) },
  { name:'зал 2, у перил',    x0:RAIL_X+18, x1:STORE_X-18, y0:20, y1:FLIGHT_Y-18, h:() => H1 },
  { name:'зал 2, за лестницей', x0:W1, x1:STORE_X-18, y0:20, y1:back2(STORE_X)-20, h:() => H1 },
  { name:'проход к складу',   x0:STORE_X-35, x1:LEN2-20, y0:STORE_Y+20, y1:back2(LEN2)-20, h:() => H1 },
  { name:'дверь склада',      x0:STORE_DOOR_X0+18, x1:STORE_DOOR_X1-18, y0:STORE_Y-36, y1:STORE_Y+34, h:() => H1 },
  { name:'склад',             x0:STORE_X+STORE_T+20, x1:LEN2-20, y0:20, y1:STORE_Y-STORE_T-20, h:() => H1 },
];
export const SPOTS = {
  entry: { x:VEST_CX, y:-20, foot:0, yaw:0 },
  hall2: { x:STORE_X-45, y:DEPTH2*0.44, foot:H1, yaw:Math.PI/2 },
};
export function zoneAt(x, y, foot){
  let best = null, bd = Infinity;
  for (const z of ZONES) {
    if (x < z.x0 || x > z.x1 || y < z.y0 || y > z.y1) continue;
    const h = z.h(x, y), d = Math.abs(h - foot);
    if (d <= STEP_MAX && d < bd) { bd = d; best = h; }
  }
  return best;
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
