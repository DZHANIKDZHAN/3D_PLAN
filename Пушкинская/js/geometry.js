/* Геометрия помещения, рассчитанная из data/razmery.js. Без 3D и без страницы —
   этот файл используют и сайт, и тесты (node tests/*.test.mjs).
   Единицы — сантиметры. Оси: X вдоль фасада, Y вглубь, Z вверх. */
import * as D from '../data/razmery.js';
import { partitions as PARTITIONS, newDoors as NEW_DOORS } from '../data/otdelka.js';

export { D };
export const T = D.drawing.wall, SLAB = D.drawing.slab;

/* 1 этаж */
export const W1 = D.floor1.width;
export const L1 = D.floor1.leftWall, R1 = D.floor1.rightWall;
export const H1 = D.floor1.height;
export const VEST_X0 = D.vestibule.fromLeft;
export const VEST_X1 = W1 - D.vestibule.toRight;
export const VEST_D = D.vestibule.depth;
export const VEST_CX = (VEST_X0 + VEST_X1) / 2;
export const GLAZE_W = D.vestibule.glazingWidth ?? D.vestibule.doorWidth;   // остеклённый блок: дверь + узкое окно справа
export const DOOR_U0 = (VEST_X1 - VEST_X0 - GLAZE_W) / 2;                 // от левого края тамбура
export const DOOR_U1 = DOOR_U0 + GLAZE_W;
export const FRAME = D.vestibule.frame ?? 5;
export const TRANSOM = { z0: D.vestibule.doorHeight + FRAME, h: D.vestibule.transomHeight ?? 0 };   // стекло фрамуги над дверью
export const ENTRY_H = TRANSOM.z0 + TRANSOM.h + FRAME;                     // высота проёма с фрамугой
export const FACADE_Y = -VEST_D - T;                                        // наружная грань фасада у входа
export const BACK_W = D.floor1.backWall ?? W1;   // задняя стена (под верхним маршем)
export const F1 = [[0,0],[VEST_X0,0],[VEST_X0,-VEST_D],[VEST_X1,-VEST_D],[VEST_X1,0],[W1,0],[BACK_W,R1],[0,L1]];
export const F1_DOOR_WALL = 2, F1_PARTY_WALL = 5;   // номера стен контура: фасад тамбура, стена к соседям
export const back1 = x => L1 + (R1 - L1) * x / W1;   // задняя стена 1 этажа: Y при данном X

/* лестница */
export const SW = D.stair.width;
export const RISERS = D.stair.risers, R = H1 / RISERS;
export const LOW_N = D.stair.lowerRisers, LOW_L = D.stair.partition;
export const UP_N = RISERS - LOW_N;
export const D2 = (W1 - SW) / UP_N;
export const LAND_Z = LOW_N * R;
export const WIND_N = D.stair.winders, WIND_Y = SW;
export const STR_N = LOW_N - WIND_N, D1S = (LOW_L - WIND_Y) / STR_N;
export const FLIGHT_Y = L1 - SW;   // внутренний край верхнего марша (вдоль задней стены)
/* кладовка под нижним маршем: стенка X = CLOSET_X … CLOSET_X+CLOSET_T, остаётся от WIND_Y до Y_CUT */
export const CLOSET_X = D.stair.closetInner ?? SW, CLOSET_T = D.stair.closetWall ?? 3;
export const CLOSET_OPEN = D.stair.closetOpening ?? (L1 - LOW_L);   // проход от задней стены до конца стенки
export const Y_CUT = Math.max(WIND_Y, Math.min(LOW_L, back1(CLOSET_X) - CLOSET_OPEN));
export const STAIR_T = D.stair.thickness ?? 20;
export const soffitAt = y => y <= WIND_Y ? WIND_N*R - STAIR_T : straightH(Math.min(y, LOW_L)) - STAIR_T;   // низ нижнего марша
export const U_LOW = D.floor1.underFlightLow, U_HIGH = D.floor1.underFlightHigh;
export const underFlight = x => U_LOW + (U_HIGH - U_LOW) * Math.min(1, Math.max(0, (x - SW) / (W1 - SW)));   // низ верхнего марша
export const straightH = y => WIND_N*R + Math.min(1, Math.max(0, (y - WIND_Y) / (LOW_L - WIND_Y))) * (LAND_Z - WIND_N*R);
export const partTop = y => straightH(y) + R + 12;
export function windRay(a){
  const c = Math.cos(a*Math.PI/180), s = Math.sin(a*Math.PI/180);
  const t = Math.min(c < -1e-9 ? SW/-c : Infinity, s < -1e-9 ? WIND_Y/-s : Infinity);
  return [SW + c*t, WIND_Y + s*t];
}
export function windPoly(k){
  const a0 = 270 - (k-1)*90/WIND_N, a1 = 270 - k*90/WIND_N;
  const pts = [[SW, WIND_Y], windRay(a0)];
  if (a0 > 225 && a1 < 225) pts.push([0, 0]);
  pts.push(windRay(a1));
  return pts;
}

/* 2 этаж */
export const W2 = D.floor2.wallHeight;
export const LEN2 = W1 + D.floor2.backFromStair;                         // длина зала
export const DEPTH2 = D.floor2.widthStairEnd, DEPTH2_FAR = D.floor2.widthFarEnd;
export const STORE_X = LEN2 - D.store.alongFacade;                       // стенка склада со стороны зала
export const RAIL_X = STORE_X - D.floor2.railToStore;                    // перила второго света
export const RAIL_H = D.railings.secondLight, STAIR_RAIL_H = D.railings.stair;  // высоты перил — оценка
export const STORE_Y = D.store.depth, STORE_T = D.store.wall;
export const STORE_DOOR_X0 = STORE_X + D.store.doorFrom, STORE_DOOR_X1 = STORE_DOOR_X0 + D.store.doorWidth;
export const F2 = [[0,0],[LEN2,0],[LEN2,DEPTH2_FAR],[0,DEPTH2]];
export const BEAM_Z = D.floor2.beamBottom;   // низ балок от пола 2 этажа
export const BEAMS = (D.floor2.beams || []).map(b => ({ x0: RAIL_X + b.x - b.w/2, x1: RAIL_X + b.x + b.w/2, y1: DEPTH2 }));
export const STORE_BEAMS = (D.floor2.storeBeams || []).map(b => ({ x0: STORE_X + b.x - b.w/2, x1: STORE_X + b.x + b.w/2, y1: D.store.depth - D.store.wall }));
export const back2 = x => DEPTH2 + (DEPTH2_FAR - DEPTH2) * x / LEN2;
export const slabPoly = () => [[RAIL_X,0],[LEN2,0],[LEN2,back2(LEN2)],[W1,back2(W1)],[W1,FLIGHT_Y],[RAIL_X,FLIGHT_Y]];

/* оценки на ползунках: P — текущие значения, меняются только до перезагрузки */
export const DEFAULTS = { ...D.estimates };
export const P = { ...DEFAULTS };
export function clampP(){
  P.ceil = Math.min(Math.max(P.ceil, 240), 340);
  P.slope = Math.min(Math.max(P.slope, 0), 150);
  P.winD = Math.min(Math.max(P.winD, 50), 130);
  const r = P.winD / 2;
  P.winC = Math.min(Math.max(P.winC, r + 5), W2 - r - 5);
  P.winX = Math.min(Math.max(P.winX, r + 5), STORE_X - RAIL_X - r - 5);
}
clampP();
export const winXabs = () => RAIL_X + P.winX;
export function ceilAt(y){
  const s = P.slope, c = P.ceil;
  if (s <= 0) return c;
  if (y < s) return W2 + (c - W2) * y / s;
  if (y > DEPTH2 - s) return W2 + (c - W2) * (DEPTH2 - y) / s;
  return c;
}

/* стены: контур → отрезки с удлинением на выпуклых углах */
export function contour(poly){
  const n = poly.length;
  const cvx = poly.map((p,i) => { const a = poly[(i-1+n)%n], b = poly[(i+1)%n]; return (p[0]-a[0])*(b[1]-p[1]) - (p[1]-a[1])*(b[0]-p[0]) > 0; });
  return poly.map((p,i) => ({ a:p, b:poly[(i+1)%n], extA: cvx[i] ? T : 0, extB: cvx[(i+1)%n] ? T : 0 }));
}
const segLen = w => Math.hypot(w.b[0]-w.a[0], w.b[1]-w.a[1]);
const rectProfile = (L, eA, eB, h) => [[-eA,0],[L+eB,0],[L+eB,h],[-eA,h]];
function mansardProfile(L, eA, eB){
  const s = Math.min(P.slope, L/2 - 1), c = P.ceil;
  return [[-eA,0],[L+eB,0],[L+eB,W2],[L,W2],[L-s,c],[s,c],[0,W2],[-eA,W2]];
}
/* Все стены с проёмами — общий источник для 3D и для чертежей */
export function buildSpec(){
  const wx = winXabs(), r = P.winD / 2;
  const s1 = contour(F1).map((w,i) => {
    const L = segLen(w);
    return { ...w, L, z0:0, t:T, prof: rectProfile(L, w.extA, w.extB, i === F1_PARTY_WALL ? H1 - SLAB : H1),
      openings: i === F1_DOOR_WALL ? [{ kind:'door', u0:DOOR_U0, u1:DOOR_U1, v1:ENTRY_H }] : [] };
  });
  const s2 = contour(F2).map((w,i) => {
    const L = segLen(w);
    return { ...w, L, z0:H1, t:T, prof: (i === 1 || i === 3) ? mansardProfile(L, w.extA, w.extB) : rectProfile(L, w.extA, w.extB, W2),
      openings: i === 0 ? [{ kind:'win', u0:wx - r, u1:wx + r, u:wx, v:P.winC, r }] : [] };
  });
  const profA = [[0,0],[STORE_Y,0],[STORE_Y,ceilAt(STORE_Y)]];
  if (P.slope > 0 && P.slope < STORE_Y) profA.push([P.slope, P.ceil]);
  profA.push([0, ceilAt(0)]);
  // перепланировка 2 этажа (data/otdelka.js): двери в стенке склада со стороны зала и новые стены
  const storeDoors = NEW_DOORS.filter(d => d.floor === 2 && d.wall === 'склад-зал')
    .map(d => ({ kind:'door', u0:d.from, u1:d.from + d.width, v1:D.store.doorHeight }));
  const parts2 = PARTITIONS.filter(p => p.floor === 2).map(p => {
    const y0 = p.y0, y1 = typeof p.y1 === 'number' ? p.y1 : back2(p.x), L = y1 - y0, ys = DEPTH2 - P.slope;
    const prof = [[0,0],[L,0],[L,ceilAt(y1)]];
    if (P.slope > 0 && ys > y0 && ys < y1) prof.push([ys - y0, P.ceil]);
    prof.push([0, ceilAt(y0)]);
    return { a:[p.x,y0], b:[p.x,y1], extA:0, extB:0, L, z0:H1, t:p.t, prof, openings:[] };
  });
  const inner = [
    { a:[STORE_X,0], b:[STORE_X,STORE_Y], extA:0, extB:0, L:STORE_Y, z0:H1, t:STORE_T, prof:profA, openings:storeDoors },
    ...parts2,
    { a:[STORE_X,STORE_Y], b:[LEN2,STORE_Y], extA:0, extB:0, L:LEN2-STORE_X, z0:H1, t:STORE_T,
      prof: rectProfile(LEN2-STORE_X, 0, 0, ceilAt(STORE_Y)),
      openings:[{ kind:'door', u0:D.store.doorFrom, u1:D.store.doorFrom + D.store.doorWidth, v1:D.store.doorHeight }] },
  ];
  const PL = Y_CUT - WIND_Y;   // оставшаяся часть стенки кладовки
  const part = { a:[CLOSET_X,WIND_Y], b:[CLOSET_X,Y_CUT], extA:0, extB:0, L:PL, z0:0, t:CLOSET_T, prof:[[0,0],[PL,0],[PL,partTop(Y_CUT)],[0,partTop(WIND_Y)]], openings:[] };
  return { s1, s2, inner, part, wx };
}

/* площади и сводка для карточки «Главные размеры» */
export const polyArea = pts => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i+1) % pts.length]; return s + p[0]*q[1] - q[0]*p[1]; }, 0)) / 2 / 1e4;
export const AREA1 = polyArea(F1);
export const AREA2 = polyArea(slabPoly());
export const AREA_STORE = D.store.alongFacade * STORE_Y / 1e4;
export const AREA_WC = polyArea([[STORE_X, STORE_Y], [LEN2, STORE_Y], [LEN2, back2(LEN2)], [STORE_X, back2(STORE_X)]]);   // санузел за стеной П1, в осях стен
export const AREA_HALL1 = (W1 - SW) * FLIGHT_Y / 1e4;                                                   // зал 1 этажа до края верхнего марша
export const AREA_BAR1 = polyArea([[SW, FLIGHT_Y], [W1, FLIGHT_Y], [W1, back1(W1)], [SW, back1(SW)]]);   // бар под верхним маршем
export const AREA_STAIR1 = polyArea([[0, 0], [SW, 0], [SW, back1(SW)], [0, L1]]);                        // нижний марш с площадкой
export const FREE1 = { w: W1 - SW, d: FLIGHT_Y };
export const VOID = { w: RAIL_X - SW, d: FLIGHT_Y };
export const PASSAGE = { w: D.store.alongFacade, d: Math.round(DEPTH2 - STORE_Y - STORE_T) };
export const m2 = v => v.toFixed(1).replace('.', ',');
export const cm = v => String(Math.round(v));
