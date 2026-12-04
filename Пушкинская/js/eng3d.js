/* 3D инженерии: светильники, розетки и выключатели, ретро-кабель на изоляторах, трубы воды и канализации,
   сололифт и фильтр, телевизоры и вывеска; безопасность — камеры, датчики дыма, огнетушители, аптечка, планы эвакуации;
   вентиляция ОВ В1 — воздуховоды, решётки, вентилятор, обратные клапаны, отверстия в фасаде и наружные решётки.
   Данные — data/elektrika.js, data/santehnika.js, data/oborudovanie.js, data/bezopasnost.js, data/ventilyaciya.js.
   Вызывается из interior3d.js; предметы раскладываются по группам кнопок (CATS: el, wires, vk, media, safe, vent).
   Координаты данных — см: X вдоль фасада, Y вглубь, Z от пола своего этажа; в three.js (X·S, Z·S, −Y·S). */
import * as THREE from 'three';
import { H1, SLAB, W1, SW, RAIL_X, FLIGHT_Y, LEN2, STORE_X, back1, back2, ceilAt, underFlight, VEST_X0, VEST_D, T, DOOR_U0, DOOR_U1, TRANSOM,
  L1, R1, BACK_W, DEPTH2, STORE_Y, STORE_T, BEAMS, STORE_BEAMS, BEAM_Z, soffitAt, F1, F2 } from './geometry.js';
import { points as ELEC_POINTS } from '../data/elektrika.js';
import { CABLES, laneOf, SOCKETS } from './engineering.js';
import { INFO } from './info.js';
import { FAN_K } from './walk-zones.js';
import { pipes as PIPES, fixtures as FIXTURES } from '../data/santehnika.js';
import { equipment as EQUIPMENT } from '../data/oborudovanie.js';
import { finishes as FINISHES } from '../data/otdelka.js';
import { cameras as CAMERAS, detectors as DETECTORS, extinguishers as EXTINGUISHERS, firstAid as FIRST_AID,
  evacPlans as EVAC_PLANS, evacRoutes as EVAC_ROUTES } from '../data/bezopasnost.js';
import { ducts as V_DUCTS, grilles as V_GRILLES, fans as V_FANS, valves as V_VALVES, fittings as V_FITTINGS,
  outlets as V_OUTLETS, outsideGrilles as V_OUT, systems as V_SYS } from '../data/ventilyaciya.js';

const S = 0.01;
const v3 = (x, y, z) => new THREE.Vector3(x * S, z * S, -y * S);
const std = o => new THREE.MeshStandardMaterial(o);
/* воздуховоды окрашены в цвет потолка (data/otdelka.js, чёрный; окраска — оценка): в 3D чуть светлее и с металлическим
   блеском, чтобы на чёрном потолке читались */
const CEIL_COLOR = (FINISHES.find(f => f.surface === 'potolok' && f.color) || {}).color || '#8d9296';
const DUCT_COLOR = new THREE.Color(CEIL_COLOR).lerp(new THREE.Color(0x9aa0a6), .28);
const MAT = {
  socket: std({ color: 0xf4f1ea, roughness: .35 }),
  socketW: std({ color: 0x9aa1a6, roughness: .45 }),
  socketP: std({ color: 0xc0303b, roughness: .4 }),
  wire: std({ color: 0x3a2618, roughness: .7 }),
  ins: std({ color: 0xf7f5ef, roughness: .25 }),
  cord: std({ color: 0x1b1b1b, roughness: .6 }),
  disc: std({ color: 0xffffff, emissive: 0xfff6ea, emissiveIntensity: 1.6 }),
  bulb: std({ color: 0xffd9a0, emissive: 0xffa64d, emissiveIntensity: 2.2 }),
  cove: std({ color: 0xff8a2a, emissive: 0xff7a1a, emissiveIntensity: 2.4 }),
  shade: std({ color: 0x1d1e20, roughness: .5, metalness: .5, side: THREE.DoubleSide }),
  tvFrame: std({ color: 0x0c0d0f, roughness: .4, metalness: .3 }),
  pump: std({ color: 0xe9e9e6, roughness: .4 }),
  filter: std({ color: 0x2f7fd6, roughness: .35 }),
  'В1': std({ color: 0x1f6fd1, roughness: .4 }),
  'К1': std({ color: 0x8a7a68, roughness: .6 }),
  'К1Н': std({ color: 0xa0522d, roughness: .55 }),
  cam: std({ color: 0xf2f2ee, roughness: .35 }),                       // корпус камеры, датчик дыма, аптечка
  lens: std({ color: 0x0b0c0e, roughness: .15, metalness: .6 }),       // стекло объектива
  led: std({ color: 0xff3030, emissive: 0xff2020, emissiveIntensity: 1.5 }),   // индикатор датчика дыма
  ext: std({ color: 0xc8161e, roughness: .35 }),                       // огнетушитель, крест аптечки
  metal: std({ color: 0x8d9296, roughness: .3, metalness: .7 }),       // головка огнетушителя, кронштейн
  frame: std({ color: 0xc9ccce, roughness: .4, metalness: .5 }),       // рамка плана эвакуации
  duct: std({ color: DUCT_COLOR, roughness: .38, metalness: .55 }),    // воздуховод ОВ В1
  fan: std({ color: 0x4a5056, roughness: .45, metalness: .35 }),       // корпус вентилятора
  valve: std({ color: 0xa9aeb2, roughness: .3, metalness: .75 }),      // обратный клапан — оцинковка
  grille: std({ color: 0xb9bdc0, roughness: .4, metalness: .4 }),      // рамка решётки
  slot: std({ color: 0x0d0e10, roughness: .8 }),                       // щели решётки
};

function canvasMat(w, h, draw, emissive = 1){
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: emissive, roughness: .4 });
}
const menuMat = (title, rows) => canvasMat(270, 480, (g, w, h) => {
  g.fillStyle = '#121315'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ff8a2a'; g.font = 'bold 34px sans-serif'; g.fillText(title, 20, 56);
  g.fillStyle = '#ff8a2a'; g.fillRect(20, 70, w - 40, 3);
  g.font = '22px sans-serif';
  rows.forEach((r, i) => { g.fillStyle = '#eceae4'; g.fillText(r, 20, 120 + i * 44); g.fillStyle = '#ff9a40'; g.fillText(`${190 + i * 30}`, w - 70, 120 + i * 44); });
}, .9);
const queueMat = (vertical) => vertical ? canvasMat(276, 480, (g, w, h) => {   // вертикальный экран очереди
  g.fillStyle = '#101113'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#9aa1a6'; g.font = 'bold 30px sans-serif'; g.fillText('Готовится', 22, 50);
  g.font = 'bold 46px sans-serif'; ['17', '18', '21'].forEach((n, i) => { g.fillStyle = '#d8d6d0'; g.fillText(n, 30, 112 + i * 54); });
  g.fillStyle = '#ff7a1a'; g.fillRect(20, 272, w - 40, 3);
  g.font = 'bold 30px sans-serif'; g.fillText('Готово', 22, 318);
  g.font = 'bold 50px sans-serif'; ['14', '15'].forEach((n, i) => { g.fillStyle = '#ffb066'; g.fillText(n, 30, 380 + i * 58); });
}, .9) : canvasMat(480, 276, (g, w, h) => {
  g.fillStyle = '#101113'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#9aa1a6'; g.font = 'bold 28px sans-serif'; g.fillText('Готовится', 24, 48);
  g.fillStyle = '#ff8a2a'; g.fillText('Готово', w / 2 + 16, 48);
  g.fillRect(w / 2, 20, 2, h - 40);
  g.font = 'bold 44px sans-serif';
  ['17', '18', '21'].forEach((n, i) => { g.fillStyle = '#d8d6d0'; g.fillText(n, 30, 112 + i * 56); });
  ['14', '15'].forEach((n, i) => { g.fillStyle = '#ffb066'; g.fillText(n, w / 2 + 24, 112 + i * 56); });
}, .9);
/* объёмные световые буквы: только буквы, без короба — фон прозрачный; aspect — длина / высота вывески,
   чтобы буквы не растягивались (вывеска 130 × 40, неон 240 × 90) */
function lettersMat(lines, color, aspect = 2.5){
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 / aspect);
  const g = c.getContext('2d'), lh = c.height / lines.length;
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 18;
  g.font = `600 ${Math.round(lh * .86)}px "Manrope", "Segoe UI", sans-serif`;
  lines.forEach((t, i) => g.fillText(t, c.width / 2, lh * (i + .52)));
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: .25, side: THREE.DoubleSide, toneMapped: false });   // светятся сами, без тонирования
}
/* дисплей во фрамуге: цена и растущий график, как на эскизе владельца */
const transomMat = () => canvasMat(512, 128, (g, w, h) => {
  g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f4efe6'; g.beginPath(); g.arc(62, 66, 34, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#c58b52'; g.beginPath(); g.arc(62, 62, 24, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f4efe6'; g.font = '600 30px sans-serif'; g.fillText('Cappuccino', 118, 52);
  g.fillStyle = '#ff9a40'; g.font = '700 30px sans-serif'; g.fillText('260 ₽', 118, 92);
  g.strokeStyle = '#ff7a1a'; g.lineWidth = 5; g.beginPath(); g.moveTo(330, 100);
  [[360, 88], [384, 94], [410, 70], [432, 76], [462, 44], [488, 30]].forEach(([x, y]) => g.lineTo(x, y)); g.stroke();
  g.beginPath(); g.moveTo(488, 30); g.lineTo(472, 30); g.moveTo(488, 30); g.lineTo(486, 46); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 2;
  for (let c = 1; c < 4; c++) { g.beginPath(); g.moveTo(w * c / 4, 0); g.lineTo(w * c / 4, h); g.stroke(); }
  g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
}, 1.2);
/* план эвакуации (ГОСТ 34428-2018): светлая основа, зелёная рамка, контур этажа, пути — зелёные стрелки
   по data/bezopasnost.js (evacRoutes), «Вы здесь». Ориентация — как стоит читающий: взгляд по face — вверх листа. */
const OBJ_CODE = 'Тверская 19';   // код объекта, как OBJ.code в docs/docs.js
function evacMat(p){
  const G = '#00843D', a = (p.face ?? 90) * Math.PI / 180, f = [Math.cos(a), Math.sin(a)], r = [f[1], -f[0]];
  const map = q => [q[0] * r[0] + q[1] * r[1], -(q[0] * f[0] + q[1] * f[1])];          // план → лист: вправо и вниз
  const walls = p.floor === 1 ? F1 : F2;
  const grey = p.floor === 1 ? [[0, 0], [SW, 0], [SW, back1(SW)], [0, L1]]             // лестница
    : [[0, 0], [RAIL_X, 0], [RAIL_X, FLIGHT_Y], [W1, FLIGHT_Y], [W1, back2(W1)], [0, DEPTH2]];   // второй свет и лестница
  const thin = p.floor === 2 ? [[[STORE_X, 0], [STORE_X, back2(STORE_X)]], [[STORE_X, STORE_Y], [LEN2, STORE_Y]]] : [];   // склад, санузел
  const routes = EVAC_ROUTES.filter(q => q.floor === p.floor).map(q => q.points);
  const onSeg = (q, A, B) => { const dx = B[0] - A[0], dy = B[1] - A[1], t = Math.max(0, Math.min(1, ((q[0] - A[0]) * dx + (q[1] - A[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(A[0] + t * dx - q[0], A[1] + t * dy - q[1]) < 1; };
  // выход — конец пути, который не продолжается другим путём
  const isExit = q => !routes.some(R => R.at(-1) !== q && Math.hypot(q[0] - R.at(-1)[0], q[1] - R.at(-1)[1]) > 1 && R.some((A, i) => i && onSeg(q, R[i - 1], A)));
  return canvasMat(768, 512, (g, w, h) => {
    const font = (k, s) => `${k} ${s}px "Manrope", "Segoe UI", sans-serif`;
    g.fillStyle = '#fbfcf3'; g.fillRect(0, 0, w, h);
    g.fillStyle = G; g.fillRect(0, 0, w, 72);
    g.strokeStyle = G; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.font = font(800, 40); g.fillText('ПЛАН ЭВАКУАЦИИ', w / 2, 42);
    g.fillStyle = '#1e2b23'; g.font = font(600, 26); g.fillText(`${OBJ_CODE} · ${p.floor} этаж`, w / 2, h - 40);
    const B = { x0: 44, x1: w - 44, y0: 96, y1: h - 72 };                                 // поле плана
    const pts = [...walls, ...routes.flat(), [p.x, p.y]].map(map), us = pts.map(q => q[0]), vs = pts.map(q => q[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    const s = Math.min((B.x1 - B.x0) / (u1 - u0), (B.y1 - B.y0) / (v1 - v0));
    const X = q => { const m = map(q); return [(B.x0 + B.x1) / 2 + (m[0] - (u0 + u1) / 2) * s, (B.y0 + B.y1) / 2 + (m[1] - (v0 + v1) / 2) * s]; };
    const path = (list, close) => { g.beginPath(); list.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...X(q))); if (close) g.closePath(); };
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    path(walls, true); g.fillStyle = '#ffffff'; g.fill();
    path(grey, true); g.fillStyle = '#dfe3dc'; g.fill();
    g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = '#2a2f2c';
    g.lineWidth = 6; path(walls, true); g.stroke();
    g.lineWidth = 3; thin.forEach(q => { path(q); g.stroke(); });
    g.lineWidth = 6;
    for (const q of routes) {
      const [ax, ay] = X(q.at(-2)), [bx, by] = X(q.at(-1)), t = Math.atan2(by - ay, bx - ax);
      g.strokeStyle = G; g.fillStyle = G; path(q); g.stroke();
      g.beginPath(); g.moveTo(bx + 6 * Math.cos(t), by + 6 * Math.sin(t));
      for (const k of [-.5, .5]) g.lineTo(bx - 18 * Math.cos(t + k), by - 18 * Math.sin(t + k));
      g.closePath(); g.fill();
      if (!isExit(q.at(-1))) continue;
      g.font = font(700, 20);                                                         // табличка сбоку от острия, к середине поля
      const txt = p.floor === 1 ? 'ВЫХОД' : 'ВНИЗ, К ВЫХОДУ', tw = g.measureText(txt).width + 16;
      const sx = -Math.sin(t), sy = Math.cos(t), sg = sx * ((B.x0 + B.x1) / 2 - bx) + sy * ((B.y0 + B.y1) / 2 - by) < 0 ? -1 : 1;
      const cx = clamp(bx + sg * sx * (tw / 2 + 12), B.x0 + tw / 2, B.x1 - tw / 2), cy = clamp(by + sg * sy * 26, B.y0 + 14, B.y1 - 14);
      g.fillRect(cx - tw / 2, cy - 14, tw, 28); g.fillStyle = '#fff'; g.fillText(txt, cx, cy + 1);
    }
    const [hx, hy] = X([p.x, p.y]);                                                   // план висит на стене — она всегда сверху точки
    g.fillStyle = '#d32f2f'; g.beginPath(); g.arc(hx, hy, 10, 0, Math.PI * 2); g.fill();
    g.font = font(700, 18); const right = hx + 12 + g.measureText('Вы здесь').width > B.x1;
    g.textAlign = right ? 'right' : 'left'; g.fillText('Вы здесь', hx + (right ? -12 : 12), Math.max(B.y0 + 10, hy - 20));
  }, .35);
}

/* отрезок-цилиндр между двумя точками (в см плана) */
const sub = (parent, info) => { const g = new THREE.Group(); g.userData.info = info; parent.add(g); return g; };   // группа с карточкой предмета
function seg(parent, a, b, r, m, radial = 8){
  const A = v3(...a), B = v3(...b), L = A.distanceTo(B);
  if (L < 1e-4) return null;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r * S, r * S, L, radial), m);
  mesh.position.copy(A).add(B).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  parent.add(mesh); return mesh;
}
function boxAt(parent, x0, x1, y0, y1, z0, z1, m){
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.max(.1, x1 - x0) * S, Math.max(.1, z1 - z0) * S, Math.max(.1, y1 - y0) * S), m);
  mesh.position.set((x0 + x1) / 2 * S, (z0 + z1) / 2 * S, -(y0 + y1) / 2 * S); parent.add(mesh); return mesh;
}
const zW = (floor, z) => z + (floor === 2 ? H1 : 0);
const ball = (parent, q, r, m) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r * S, 16, 12), m); s.position.copy(v3(...q)); parent.add(s); return s; };
/* группа со своими осями: u — вдоль (X группы), nn — нормаль лица (Y группы); векторы — в осях данных (x, y, z) */
const d3 = q => new THREE.Vector3(q[0], q[2], -q[1]);
function frameAt(parent, P, u, nn){
  const X = d3(u).normalize(), Y = d3(nn).normalize(), Z = new THREE.Vector3().crossVectors(X, Y);
  const g = new THREE.Group(); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  g.position.copy(v3(...P)); parent.add(g); return g;
}
const inFrame = (f, w, t, h, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w * S, t * S, h * S), m); b.position.set(x * S, y * S, z * S); f.add(b); return b; };

/* у какой стены стоит точка: нормаль внутрь помещения или null */
function wallNormal(p){
  if (p.mount && p.mount !== 'wall') return null;
  const backY = p.floor === 1 ? back1(p.x) : back2(p.x);
  const c = [[p.x, [1, 0]], [p.y, [0, 1]], [backY - p.y, [0, -1]], [(p.floor === 1 ? W1 : LEN2) - p.x, [-1, 0]]];
  if (p.floor === 2) c.push([Math.abs(STORE_X - p.x), [p.x < STORE_X ? -1 : 1, 0]]);
  const best = c.filter(q => q[0] >= -2).sort((a, b) => a[0] - b[0])[0];
  return best && best[0] < 15 ? best[1] : null;
}
/* верх крепления подвеса: второй свет, низ марша или перекрытие 1 этажа */
function hangTop(p){
  if (p.floor === 2) return H1 + ceilAt(p.y);
  if (p.x > SW && p.x < RAIL_X && p.y < FLIGHT_Y) return H1 + ceilAt(p.y);
  if (p.y > FLIGHT_Y) return underFlight(p.x);
  return H1 - SLAB;
}
/* предмет безопасности на стене: нормаль внутрь и точка на грани стены (если до грани меньше 5 см — вплотную).
   wall из данных: front | back | left | right | store (стена склада — со стороны склада или зала);
   без wall — по face (куда смотрит читающий, градусы как aim) или ближайшая стена (wallNormal) */
const WALL_N = { front: [0, 1], back: [0, -1], left: [1, 0], right: [-1, 0] };
function onWall(p){
  const fa = p.face == null ? null : p.face * Math.PI / 180;
  const n = p.wall === 'store' ? [p.x > STORE_X ? 1 : -1, 0] : WALL_N[p.wall]
    || (fa !== null ? [-Math.round(Math.cos(fa)), -Math.round(Math.sin(fa))] : wallNormal({ ...p, mount: 'wall' }));
  if (!n) return null;
  const near = (v, ...w) => w.find(q => Math.abs(v - q) < 5) ?? v;
  const xr = p.floor === 1 ? W1 + (BACK_W - W1) * p.y / R1 : LEN2;    // правая стена: на 1 этаже чуть наклонена
  return { n,
    x: n[0] > 0 ? near(p.x, 0, STORE_X + STORE_T) : n[0] < 0 ? near(p.x, xr, STORE_X) : p.x,
    y: n[1] > 0 ? near(p.y, 0) : n[1] < 0 ? near(p.y, p.floor === 1 ? back1(p.x) : back2(p.x)) : p.y };
}
/* коробка на стене: lw — вдоль стены (по центру точки), z0…z1 — по высоте, d0…d1 — от стены по нормали n */
function wallBox(parent, x, y, n, lw, z0, z1, d0, d1, m){
  if (n[0]) { const a = x + n[0] * d0, b = x + n[0] * d1; return boxAt(parent, Math.min(a, b), Math.max(a, b), y - lw / 2, y + lw / 2, z0, z1, m); }
  const a = y + n[1] * d0, b = y + n[1] * d1;
  return boxAt(parent, x - lw / 2, x + lw / 2, Math.min(a, b), Math.max(a, b), z0, z1, m);
}

export function buildEngineering({ C1, C2, g1, g2, labels }){
  const F = floor => floor === 2 ? g2 : g1;
  const EL = floor => floor === 2 ? C2('el') : C1('el');
  const VK = floor => floor === 2 ? C2('vk') : C1('vk');
  const MD = floor => floor === 2 ? C2('media') : C1('media');

  /* ---- свет: светятся все; источники света — только у потолочных, подвесов и линейных (телефоны) ---- */
  for (const p of ELEC_POINTS) if (p.type === 'light') {
    const g = sub(F(p.floor), INFO.light(p));
    if (p.kind === 'cove') {
      const z = H1 + p.z, y = p.y < 100 ? p.y + 1 : p.y - 1;
      boxAt(g, p.x0, p.x1, y - 1, y + 1, z - 1.5, z + 1.5, MAT.cove);
      continue;
    }
    const top = hangTop(p);
    const z = p.floor === 2 ? H1 + (p.z ?? ceilAt(p.y) - 3) : p.z;
    if (p.kind === 'ceiling') {
      const r = p.bright ? 18 : 11;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * S, r * S, .03, 24), MAT.disc);
      disc.position.copy(v3(p.x, p.y, z)); g.add(disc);
      const L = new THREE.PointLight(0xfff4e6, p.bright ? 22 : 12, 0, 2); L.position.copy(v3(p.x, p.y, z - 10)); g.add(L);
    } else if (p.kind === 'pendant') {
      seg(g, [p.x, p.y, z + 14], [p.x, p.y, top], .4, MAT.cord, 6);
      const sh = new THREE.Mesh(new THREE.ConeGeometry(18 * S, 16 * S, 24, 1, true), MAT.shade);
      sh.position.copy(v3(p.x, p.y, z + 7)); g.add(sh);
      const b = new THREE.Mesh(new THREE.SphereGeometry(5 * S, 16, 12), MAT.bulb); b.position.copy(v3(p.x, p.y, z + 2)); g.add(b);
      const L = new THREE.PointLight(0xfff0dc, 12, 0, 2); L.position.copy(v3(p.x, p.y, z - 6)); g.add(L);
    } else if (p.kind === 'track') {           // шинопровод по низу марша, споты вниз на рабочую зону
      const xa = p.x - p.len / 2, xb = p.x + p.len / 2, zf = x => (p.mount === 'soffit' ? underFlight(x) : top) - 2;
      seg(g, [xa, p.y, zf(xa)], [xb, p.y, zf(xb)], 1.3, MAT.cord, 8);
      const n = p.spots || 4;
      for (let i = 0; i < n; i++) {
        const x = xa + (i + .5) * p.len / n, zt = zf(x);
        seg(g, [x, p.y, zt], [x, p.y, zt - 5], .5, MAT.cord, 6);
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(3.2 * S, 3.6 * S, 10 * S, 14), MAT.shade);
        sp.position.copy(v3(x, p.y - 2, zt - 10)); sp.rotation.x = -.35; g.add(sp);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(2.8 * S, 14), MAT.disc);
        lens.position.copy(v3(x, p.y - 3.8, zt - 14.6)); lens.rotation.x = Math.PI / 2 - .35; g.add(lens);
      }
      const L = new THREE.PointLight(0xfff4e6, 14, 0, 2); L.position.copy(v3(p.x, p.y, zf(p.x) - 22)); g.add(L);
    } else if (p.kind === 'strip') {
      boxAt(g, p.x - p.len / 2, p.x + p.len / 2, p.y - 3, p.y + 3, z, z + 4, MAT.disc);
      for (const dx of [-p.len / 2 + 10, p.len / 2 - 10]) seg(g, [p.x + dx, p.y, z + 4], [p.x + dx, p.y, top], .25, MAT.cord, 5);
      const L = new THREE.PointLight(0xfff6ea, 14, 0, 2); L.position.copy(v3(p.x, p.y, z - 8)); g.add(L);
    } else if (p.kind === 'edison') {
      seg(g, [p.x, p.y, z + 8], [p.x, p.y, top], .35, MAT.cord, 6);
      boxAt(g, p.x - 1.6, p.x + 1.6, p.y - 1.6, p.y + 1.6, z + 6, z + 10, MAT.tvFrame);
      const b = new THREE.Mesh(new THREE.SphereGeometry(6.5 * S, 18, 14), MAT.bulb); b.position.copy(v3(p.x, p.y, z)); g.add(b);
    }
  }

  /* ---- розетки и выключатели ---- */
  for (const p of ELEC_POINTS) if (p.type === 'socket' || p.type === 'switch') {
    const g = sub(EL(p.floor), p.type === 'switch' ? INFO.sw(p) : INFO.socket(SOCKETS.find(q => q.id === p.id) || p)), z = zW(p.floor, p.z), n = wallNormal(p);
    const m = p.kind === 'power' ? MAT.socketP : p.ip44 || p.mount === 'outside' ? MAT.socketW : MAT.socket;
    if (p.type === 'switch') {
      const w = 8 + (p.keys - 1) * 7;
      if (n && n[0]) boxAt(g, p.x - (n[0] < 0 ? 3 : 0), p.x + (n[0] > 0 ? 3 : 0), p.y - w / 2, p.y + w / 2, z - 4, z + 4, MAT.socket);
      else boxAt(g, p.x - w / 2, p.x + w / 2, p.y - (n && n[1] < 0 ? 3 : 0), p.y + (n && n[1] > 0 ? 3 : 0), z - 4, z + 4, MAT.socket);
      continue;
    }
    const k = p.n || 1;
    if (p.mount === 'counter') { boxAt(g, p.x - k * 2.3, p.x + k * 2.3, p.y - 2.5, p.y + 2.5, z - 2.5, z + 2.5, MAT.socket); continue; }
    if (p.mount === 'table') { boxAt(g, p.x - 12, p.x + 12, p.y - 4, p.y + 4, z, z + 1.2, MAT.tvFrame); continue; }
    if (p.mount === 'outside') { boxAt(g, p.x - 6, p.x + 6, p.y + 1, p.y + 9, z - 6, z + 6, MAT.socketW); continue; }
    // kind 'box' — клеммная коробка подключения (Р35 — вентилятор ВВ1): серый короб 10 × 10 × 6, без гнёзд
    const bx = p.kind === 'box', w = bx ? 10 : 8 + (k - 1) * 7, d = bx ? 6 : p.kind === 'power' ? 7 : 3.5, h = bx ? 10 : p.kind === 'power' ? 11 : 8;
    if (bx) { if (n) wallBox(g, p.x, p.y, n, w, z - h / 2, z + h / 2, 0, d, MAT.socketW); else boxAt(g, p.x - w / 2, p.x + w / 2, p.y - 3, p.y + 3, z - h / 2, z + h / 2, MAT.socketW); continue; }
    if (n && n[0]) boxAt(g, n[0] > 0 ? p.x : p.x - d, n[0] > 0 ? p.x + d : p.x, p.y - w / 2, p.y + w / 2, z - h / 2, z + h / 2, m);
    else if (n) boxAt(g, p.x - w / 2, p.x + w / 2, n[1] > 0 ? p.y : p.y - d, n[1] > 0 ? p.y + d : p.y, z - h / 2, z + h / 2, m);
    else boxAt(g, p.x - w / 2, p.x + w / 2, p.y - 2, p.y + 2, z - h / 2, z + h / 2, m);
  }

  /* ---- ретро-кабели групп на керамических изоляторах: каждая группа — свой кабель (CABLES).
     На общем участке кабели идут рядами через 2,5 см: по горизонтали — один под другим, по вертикали — рядом вдоль стены. ---- */
  const insGeo = new THREE.CylinderGeometry(1.1 * S, 1.3 * S, 2.4 * S, 10);
  const insPos = [[], []], done = new Set();
  const flOf = (a, b) => Math.min(a[2], b[2]) >= H1 - 1 ? 2 : 1;
  const WR = fl => fl === 2 ? C2('wires') : C1('wires');      // провода — своя кнопка, по умолчанию скрыты
  const tanAt = (x, y, fl) => { const n = wallNormal({ x, y, floor: fl }); return n ? [-n[1], n[0]] : [1, 0]; };
  const cab = (A, B, fl, c) => {
    const k = [A, B].map(q => q.map(v => Math.round(v * 2)).join(',')).sort().join('|');
    if (done.has(k)) return; done.add(k);
    const cm = seg(WR(fl), A, B, .45, MAT.wire, 6); if (cm) cm.userData.info = INFO.cable(c);
    const L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), nI = Math.floor(L / 45);
    for (let i = 1; i < nI; i++) insPos[fl - 1].push([A[0] + (B[0] - A[0]) * i / nI, A[1] + (B[1] - A[1]) * i / nI, A[2] + (B[2] - A[2]) * i / nI]);
  };
  for (const c of CABLES) for (const p of c.paths) {
    let prev = null;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], fl = flOf(a, b), [lane] = laneOf(a, b, c.id || c.group);
      const vert = Math.hypot(b[0] - a[0], b[1] - a[1]) < 1;
      const t = vert ? tanAt(a[0], a[1], fl) : null;
      const off = vert ? [t[0] * lane * 2.5, t[1] * lane * 2.5, 0] : [0, 0, -lane * 2.5];   // ряды кабелей через 2,5 см
      const A = [a[0] + off[0], a[1] + off[1], a[2] + off[2]], B = [b[0] + off[0], b[1] + off[1], b[2] + off[2]];
      if (prev && Math.hypot(prev[0] - A[0], prev[1] - A[1], prev[2] - A[2]) > .5) cab(prev, A, fl, c);
      cab(A, B, fl, c); prev = B;
    }
  }
  for (const fl of [1, 2]) {
    const list = insPos[fl - 1];
    if (!list.length) continue;
    const im = new THREE.InstancedMesh(insGeo, MAT.ins, list.length), o = new THREE.Object3D();
    list.forEach((q, i) => { o.position.copy(v3(q[0], q[1], q[2])); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    WR(fl).add(im);
  }

  /* ---- трубы: В1 синяя, К1 серо-коричневая, К1Н — напорная ---- */
  for (const p of PIPES) {
    const g = sub(VK(p.floor), INFO.pipe(p)), pts = p.points.map(q => [q[0], q[1], p.floor === 2 ? q[2] + H1 : q[2]]);
    const r = Math.max(1.1, p.d / 20), m = MAT[p.sys] || MAT['В1'];
    for (let i = 1; i < pts.length; i++) seg(g, pts[i - 1], pts[i], r, m, 10);
    for (const q of pts.slice(1, -1)) { const s = new THREE.Mesh(new THREE.SphereGeometry(r * 1.15 * S, 10, 8), m); s.position.copy(v3(...q)); g.add(s); }
  }
  for (const f of FIXTURES) if (f.floor === 1 && f.w) {
    const z0 = f.z0 || 0, fg = sub(VK(1), INFO.fixture(f));
    if (f.type === 'pump') {
      boxAt(fg, f.x - f.w / 2, f.x + f.w / 2, f.y - f.d / 2, f.y + f.d / 2, z0, z0 + f.h, MAT.pump);
      labels.push({ floor: 1, cat: 'vk', text: 'Сололифт', pos: [f.x + 30, f.y - 40, z0 + 40], cls: 'soft' });
    } else {
      for (const dx of [-f.w / 3, 0, f.w / 3]) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(5.5 * S, 5.5 * S, (f.h - 6) * S, 16), MAT.filter);
        c.position.copy(v3(f.x + dx, f.y, z0 + (f.h - 6) / 2)); fg.add(c);
      }
      boxAt(fg, f.x - f.w / 2, f.x + f.w / 2, f.y - 3, f.y + 3, z0 + f.h - 6, z0 + f.h, MAT.pump);
      labels.push({ floor: 1, cat: 'vk', text: 'Фильтр', pos: [f.x + 30, f.y - 30, z0 + f.h + 15], cls: 'soft' });
    }
  }

  /* ---- телевизоры и вывеска ---- */
  const menus = [['Кофе', ['Эспрессо', 'Американо', 'Капучино', 'Латте', 'Раф', 'Флэт уайт', 'Какао']],
                 ['Холодное', ['Айс латте', 'Бамбл', 'Эспрессо-тоник', 'Лимонад', 'Матча', 'Фраппе', 'Смузи']],
                 ['Еда', ['Круассан', 'Сэндвич', 'Чизкейк', 'Брауни', 'Сырники', 'Панини', 'Печенье']]];
  let mi = 0;
  for (const e of EQUIPMENT) {
    if (e.kind === 'tv') {
      const g = sub(MD(e.floor), INFO.tv(e)), z0 = zW(e.floor, e.z0);
      const scr = e.wall === 'front' ? queueMat(false) : e.wall !== 'right' ? menuMat(...menus[mi++ % menus.length]) : queueMat(e.vertical);   // 2 этаж — тоже очередь заказов
      if (e.wall === 'front') {                // на стене фасада, экраном в зал
        boxAt(g, e.x - e.w / 2, e.x + e.w / 2, 0, 4, z0, z0 + e.h, MAT.tvFrame);
        const pl = new THREE.Mesh(new THREE.PlaneGeometry((e.w - 2) * S, (e.h - 2) * S), scr);
        pl.rotation.y = Math.PI; pl.position.copy(v3(e.x, 4.05, z0 + e.h / 2)); g.add(pl);
        labels.push({ floor: 2, cat: 'media', text: 'Телевизор 55″ — очередь', pos: [e.x, 40, z0 + e.h + 15], cls: 'soft' });
      } else if (e.wall !== 'right') {
        const yb = e.y ?? back1(e.x);
        boxAt(g, e.x - e.w / 2, e.x + e.w / 2, yb - 4, yb, z0, z0 + e.h, MAT.tvFrame);
        const pl = new THREE.Mesh(new THREE.PlaneGeometry((e.w - 2) * S, (e.h - 2) * S), scr);
        pl.position.copy(v3(e.x, yb - 4.05, z0 + e.h / 2)); g.add(pl);
      } else {
        boxAt(g, W1 - 4, W1, e.y - e.w / 2, e.y + e.w / 2, z0, z0 + e.h, MAT.tvFrame);
        const pl = new THREE.Mesh(new THREE.PlaneGeometry((e.w - 2) * S, (e.h - 2) * S), scr);
        pl.rotation.y = -Math.PI / 2; pl.position.copy(v3(W1 - 4.05, e.y, z0 + e.h / 2)); g.add(pl);
      }
    }
    if (e.kind === 'sign') {                   // буквы на 4 см от стены, за ними — тонкая подложка-тень
      const g = sub(MD(1), INFO.sign(e)), z0 = e.z0, mat = lettersMat(e.lines || ['КОФЕ'], e.color || '#ff7a1a', e.w / e.h);
      for (const d of [4, 3.4]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(e.w * S, e.h * S), mat); pl.position.copy(v3(e.x, e.y - d, z0 + e.h / 2)); g.add(pl); }
      labels.push({ floor: 1, cat: 'media', text: 'Вывеска «Coffee Exchange»', pos: [e.x, e.y - 30, z0 + e.h + 25], cls: 'soft' });
    }
    if (e.kind === 'neon') {                   // неон на акриле: на стене (left — лицом +X) или перед шторой (лицом −X)
      const g = sub(MD(2), INFO.sign(e)), z0 = H1 + e.z0, mat = lettersMat(e.lines, e.color || '#ff7a1a', e.w / e.h), dir = e.wall === 'left' ? 1 : -1;
      const px = e.wall === 'left' ? e.x + 4 : e.x;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(e.w * S, e.h * S), mat);
      pl.rotation.y = dir * Math.PI / 2; pl.position.copy(v3(px, e.y, z0 + e.h / 2)); g.add(pl);
      const L = new THREE.PointLight(0xff8a3a, 4, 0, 2); L.position.copy(v3(px + dir * 30, e.y, z0 + e.h / 2)); g.add(L);
      labels.push({ floor: 2, cat: 'media', text: 'Неон «Coffee Exchange»', pos: [px + dir * 30, e.y, z0 + e.h + 22], cls: 'soft' });
    }
    if (e.kind === 'transom') {                // короб изнутри за стеклом фрамуги, держится на распорной штанге
      const g = sub(MD(1), INFO.transom(e)), W = e.cols * e.module.w, Hh = e.rows * e.module.h, yg = -VEST_D - T / 2, zc = TRANSOM.z0 + TRANSOM.h / 2;
      const ys = yg + 1 + (e.gap || 2);
      boxAt(g, e.x - W / 2 - 2, e.x + W / 2 + 2, ys, ys + e.box, zc - Hh / 2 - 2, zc + Hh / 2 + 2, MAT.tvFrame);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(W * S, Hh * S), transomMat());
      pl.position.copy(v3(e.x, ys - .1, zc)); g.add(pl);
      seg(g, [VEST_X0 + DOOR_U0, ys + e.box / 2, zc + Hh / 2 + 5], [VEST_X0 + DOOR_U1, ys + e.box / 2, zc + Hh / 2 + 5], 1, MAT.cord, 8);
      labels.push({ floor: 1, cat: 'media', text: 'LED-дисплей 4×2', pos: [e.x, ys + 30, zc + 30], cls: 'soft' });
    }
  }
  const tv = EQUIPMENT.filter(e => e.kind === 'tv' && e.wall === 'flight');
  if (tv.length) {   // общая рама: две перекладины за телевизорами и стойки к перекрытию
    const x0 = Math.min(...tv.map(e => e.x - e.w / 2)) - 2, x1 = Math.max(...tv.map(e => e.x + e.w / 2)), yb = tv[0].y, z0 = tv[0].z0;
    for (const z of [z0 + 15, z0 + tv[0].h - 15]) boxAt(MD(1), x0, x1, yb, FLIGHT_Y, z - 2, z + 2, MAT.tvFrame);   // к боковине марша
    for (const x of [(x0 + x1) / 2, x1 - 20].filter(x => x > RAIL_X)) seg(MD(1), [x, yb + 1.5, z0 + tv[0].h - 15], [x, yb + 1.5, H1 - SLAB], .9, MAT.tvFrame, 8);   // к перекрытию
    labels.push({ floor: 1, cat: 'media', text: `Телевизоры-меню ×${tv.length}`, pos: [(tv[0].x + tv.at(-1).x) / 2, yb - 30, z0 - 15], cls: 'soft' });
  }

  /* ---- безопасность (data/bezopasnost.js): всё на стенах и потолке — ходьбе не мешает, в OBSTACLES не входит;
     кнопка «Безопасность» (CATS: safe) ---- */
  const SF = fl => fl === 2 ? C2('safe') : C1('safe');
  const lab = (floor, text, pos) => labels.push({ floor, cat: 'safe', text, pos, cls: 'soft' });
  // камеры: корпус-«пуля» на кронштейне к стене или под балкой; ось объектива — aim в плане (против часовой от X) и вниз на tilt;
  // две антенны Wi-Fi: на стене — «рожками» вверх, под балкой — вбок
  for (const c of CAMERAS) {
    const g = sub(SF(c.floor), INFO.camera(c)), z = zW(c.floor, c.z), a = c.aim * Math.PI / 180, t = (c.tilt || 0) * Math.PI / 180;
    const d = [Math.cos(a) * Math.cos(t), Math.sin(a) * Math.cos(t), -Math.sin(t)], sd = [-Math.sin(a), Math.cos(a)];
    const at = (P, k, s = 0, up = 0) => [P[0] + d[0] * k + sd[0] * s, P[1] + d[1] * k + sd[1] * s, P[2] + d[2] * k + up];
    let A;                                                                   // шарнир кронштейна на оси корпуса
    if (c.mount === 'beam') {
      const top = [...BEAMS, ...STORE_BEAMS].some(b => c.x >= b.x0 && c.x <= b.x1 && c.y <= b.y1) ? zW(c.floor, BEAM_Z) : hangTop(c);
      A = [c.x, c.y, z];
      seg(g, [c.x, c.y, top], [c.x, c.y, top - 1.5], 4.5, MAT.cam, 16);     // площадка на нижней грани балки
      seg(g, [c.x, c.y, top - 1.5], A, 1.2, MAT.cam, 8);                    // стойка
    } else {
      const w = onWall(c) || { n: [-Math.cos(a), -Math.sin(a)], x: c.x, y: c.y };
      A = [w.x + w.n[0] * 12, w.y + w.n[1] * 12, z];
      seg(g, [w.x, w.y, z], [w.x + w.n[0] * 1.5, w.y + w.n[1] * 1.5, z], 4.5, MAT.cam, 16);   // площадка на стене
      seg(g, [w.x, w.y, z], A, 1.2, MAT.cam, 8);                                              // кронштейн 12 см
    }
    seg(g, at(A, -5), at(A, 12), 3.6, MAT.cam, 16);                          // корпус
    seg(g, at(A, 8), at(A, 14), 4.1, MAT.cam, 16);                           // козырёк
    seg(g, at(A, 14), at(A, 14.4), 2.7, MAT.lens, 16);                       // стекло объектива
    for (const k of [-1, 1]) seg(g, at(A, -3, k * 2, 2.5), at(A, -3, k * 8, c.mount === 'beam' ? 3.5 : 10.5), .45, MAT.cord, 6);
    lab(c.floor, `Камера ${c.id}`, [A[0], A[1], A[2] + (c.mount === 'beam' ? -16 : 18)]);
  }
  // датчики дыма: шайба Ø10 × 4,5 см; z — отметка потолка; на низе нижнего марша (slope) — по его наклону
  for (const p of DETECTORS) {
    const g = sub(SF(p.floor), INFO.detector(p)), top = zW(p.floor, p.z);
    const k = p.slope && p.floor === 1 && p.x < SW ? (soffitAt(p.y + 1) - soffitAt(p.y - 1)) / 2 : 0;   // уклон марша, см на см
    const nr = new THREE.Vector3(0, 1, k).normalize();                      // нормаль потолка вверх
    const m = new THREE.Mesh(new THREE.CylinderGeometry(5 * S, 4.6 * S, 4.5 * S, 20), MAT.cam);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nr); m.position.copy(v3(p.x, p.y, top)).addScaledVector(nr, -2.25 * S); g.add(m);
    const led = new THREE.Mesh(new THREE.SphereGeometry(.7 * S, 8, 6), MAT.led);
    led.position.copy(v3(p.x + 2.5, p.y, top)).addScaledVector(nr, -4.5 * S); g.add(led);
    lab(p.floor, `Датчик дыма ${p.id}`, [p.x, p.y, top - 20]);
  }
  // огнетушители: красный баллон Ø13 × 45 см на кронштейне у стены wall; z — верх (ручка), ППР п. 409 — не выше +1,500
  for (const e of EXTINGUISHERS) {
    const w = onWall(e); if (!w) continue;
    const g = sub(SF(e.floor), INFO.extinguisher(e)), n = w.n, tg = [-n[1], n[0]], top = zW(e.floor, e.z), r = 6.5, o = 1.5 + r;
    const P = (k, z, s = 0) => [w.x + n[0] * (o + k) + tg[0] * s, w.y + n[1] * (o + k) + tg[1] * s, z];   // k — от оси баллона наружу, s — вбок
    seg(g, P(0, top - 45), P(0, top - 11), r, MAT.ext, 20);                  // баллон
    seg(g, P(0, top - 11), P(0, top - 8), 3.4, MAT.ext, 12);                 // горловина
    seg(g, P(0, top - 8), P(0, top - 3), 2.2, MAT.metal, 10);                // запорная головка
    wallBox(g, w.x, w.y, n, 2.4, top - 2.5, top, o - 2, o + 9, MAT.cord);    // ручка
    seg(g, P(0, top - 6, 2), P(0, top - 12, r + 1), .8, MAT.cord, 6);        // шланг сбоку баллона
    seg(g, P(0, top - 12, r + 1), P(0, top - 34, r + 1), .8, MAT.cord, 6);
    seg(g, P(0, top - 34, r + 1), P(0, top - 39, r + 1), 1.3, MAT.cord, 8); // насадка
    wallBox(g, w.x, w.y, n, 2 * r + 1, top - 27, top - 24, 0, o, MAT.metal); // кронштейн-хомут
    lab(e.floor, `Огнетушитель ${e.id}`, P(10, top + 18));
  }
  // аптечка: белый ящик 30 × 22 × 10 см с красным крестом; z — верх
  for (const a of FIRST_AID) {
    const w = onWall(a); if (!w) continue;
    const g = sub(SF(a.floor), INFO.firstAid(a)), top = zW(a.floor, a.z);
    wallBox(g, w.x, w.y, w.n, 30, top - 22, top, 0, 10, MAT.cam);
    wallBox(g, w.x, w.y, w.n, 13, top - 13, top - 9, 10, 10.3, MAT.ext);
    wallBox(g, w.x, w.y, w.n, 4, top - 17.5, top - 4.5, 10, 10.3, MAT.ext);
    lab(a.floor, 'Аптечка', [w.x + w.n[0] * 15, w.y + w.n[1] * 15, top + 30]);
  }
  // планы эвакуации: рамка w × h на стене wall, лист — evacMat; z — центр
  for (const p of EVAC_PLANS) {
    const w = onWall(p); if (!w) continue;
    const g = sub(SF(p.floor), INFO.evacPlan(p)), zc = zW(p.floor, p.z), n = w.n;
    wallBox(g, w.x, w.y, n, p.w, zc - p.h / 2, zc + p.h / 2, 0, 1.2, MAT.frame);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry((p.w - 1.6) * S, (p.h - 1.6) * S), evacMat(p));
    pl.rotation.y = Math.atan2(n[0], -n[1]); pl.position.copy(v3(w.x + n[0] * 1.25, w.y + n[1] * 1.25, zc)); g.add(pl);
    lab(p.floor, 'План эвакуации', [w.x + n[0] * 10, w.y + n[1] * 10, zc + p.h / 2 + 15]);
  }

  /* ---- вентиляция ОВ В1 (data/ventilyaciya.js, этап 8): всё — оценка эскиза; кнопка «Вентиляция» (CATS: vent).
     Низкие части у фасада 2 этажа (спуск, вентилятор, отводы) — препятствия прогулки, их считает js/walk-zones.js.
     Высоты 1 этажа выше H1 (стояк) — уже над полом 2 этажа, как стояки в santehnika.js. ---- */
  const VN = fl => fl === 2 ? C2('vent') : C1('vent');
  const vlab = (floor, text, pos) => labels.push({ floor, cat: 'vent', text, pos, cls: 'soft' });
  const MARK = id => (V_SYS.find(s => s.id === id) || {}).mark || `ОВ ${id}`;
  const Wv = (fl, q) => [q[0], q[1], zW(fl, q[2])];                         // точка данных → высота от пола 1 этажа
  const vSegs = V_DUCTS.flatMap(d => d.points.slice(1).map((b, i) => [Wv(d.floor, d.points[i]), Wv(d.floor, b)]));
  const unit = q => { const L = Math.hypot(...q); return L > 1e-6 ? q.map(v => v / L) : null; };
  // направление воздуховода у точки P (ближайший участок); flat — только не вертикальные участки
  const tangentAt = (P, flat) => {
    let best = null, bd = Infinity;
    for (const [A, B] of vSegs) {
      const D = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L2 = D[0] ** 2 + D[1] ** 2 + D[2] ** 2;
      if (!L2 || flat && Math.hypot(D[0], D[1]) < 1) continue;
      const t = Math.max(0, Math.min(1, ((P[0] - A[0]) * D[0] + (P[1] - A[1]) * D[1] + (P[2] - A[2]) * D[2]) / L2));
      const dd = Math.hypot(A[0] + D[0] * t - P[0], A[1] + D[1] * t - P[1], A[2] + D[2] * t - P[2]);
      if (dd < bd) { bd = dd; best = D; }
    }
    return (best && unit(best)) || [1, 0, 0];
  };
  // воздуховоды: ось — цилиндр Ø d, в изломах — шар (отвод)
  for (const d of V_DUCTS) {
    const g = sub(VN(d.floor), INFO.duct(d)), pts = d.points.map(q => Wv(d.floor, q)), r = d.d / 20;
    for (let i = 1; i < pts.length; i++) seg(g, pts[i - 1], pts[i], r, MAT.duct, 20);
    for (const q of pts.slice(1, -1)) ball(g, q, r * 1.02, MAT.duct);
  }
  // тройники и переходы — шар на соединении; переходы у отверстий скрыты в отводе (их показывает фланец отверстия)
  for (const f of V_FITTINGS) {
    if (f.type === 'reducer' && V_OUTLETS.some(o => o.x === f.x && o.z === f.z)) continue;
    ball(sub(VN(f.floor), INFO.fitting(f)), Wv(f.floor, [f.x, f.y, f.z]), f.d / 20 * 1.1, MAT.duct);
  }
  // решётки: рамка с щелями, лицо — на точке z данных, вдоль воздуховода; face — куда смотрит лицо
  for (const gr of V_GRILLES) {
    const [w, h] = String(gr.size).split(/[×x]/).map(v => Number(v) / 10), P = Wv(gr.floor, [gr.x, gr.y, gr.z]);
    const up = [0, 0, gr.face === 'up' ? 1 : -1], u = tangentAt(P, true), k = up[2] * u[2];
    const nn = unit([up[0] - k * u[0], up[1] - k * u[1], up[2] - k * u[2]]) || up;
    const f = frameAt(sub(VN(gr.floor), INFO.grille(gr)), P, u, nn);
    inFrame(f, w + 2, 1, h + 2, MAT.grille, 0, -.3);
    const nS = Math.max(4, Math.round(w / 2.5));
    for (let i = 0; i < nS; i++) inFrame(f, .9, .25, h - 1.5, MAT.slot, -w / 2 + (i + .5) * w / nS, .3);
    vlab(gr.floor, `${gr.id} · ${gr.flow} м³/ч`, [gr.x, gr.y + (gr.y < 60 ? 25 : 0), P[2] + (gr.face === 'up' ? 18 : -16)]);
  }
  // вентилятор: корпус шире патрубка (FAN_K — для вида и прогулки, оценка), кольца по торцам, клеммная коробка
  // сбоку и гибкий кабель к коробке подключения (socket, data/elektrika.js)
  const AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  for (const fn of V_FANS) {
    const g = sub(VN(fn.floor), INFO.fan(fn)), a = AX[fn.axis] || AX.z, C = Wv(fn.floor, [fn.x, fn.y, fn.z]), R = fn.d / 20 * FAN_K;
    const at = k => [C[0] + a[0] * k, C[1] + a[1] * k, C[2] + a[2] * k];
    seg(g, at(-fn.len / 2), at(fn.len / 2), R, MAT.fan, 28);
    for (const s of [-1, 1]) seg(g, at(s * fn.len / 2), at(s * (fn.len / 2 - 1.6)), R * 1.04, MAT.valve, 28);
    const sk = SOCKETS.find(s => s.id === fn.socket);
    if (sk) {
      const sp = [sk.x, sk.y, zW(sk.floor, sk.z)], kk = (sp[0] - C[0]) * a[0] + (sp[1] - C[1]) * a[1] + (sp[2] - C[2]) * a[2];
      const side = unit([sp[0] - C[0] - a[0] * kk, sp[1] - C[1] - a[1] * kk, sp[2] - C[2] - a[2] * kk]) || [1, 0, 0];
      const B = [C[0] + side[0] * (R + 3), C[1] + side[1] * (R + 3), C[2] + side[2] * (R + 3)];
      boxAt(g, B[0] - 3, B[0] + 3, B[1] - 3, B[1] + 3, B[2] - 4, B[2] + 4, MAT.fan);
      const nw = wallNormal(sk) || [0, 1];
      seg(g, [B[0] + side[0] * 3, B[1] + side[1] * 3, B[2]], [sp[0] + nw[0] * 3, sp[1] + nw[1] * 3, sp[2]], .5, MAT.cord, 6);
    }
    vlab(fn.floor, `Вентилятор ${fn.id}`, [fn.x - 30, fn.y + 30, C[2] + fn.len / 2 + 15]);
  }
  // обратные клапаны: короткий оцинкованный цилиндр чуть шире воздуховода
  for (const v of V_VALVES) {
    const g = sub(VN(v.floor), INFO.valve(v)), a = AX[v.axis] || AX.x, C = Wv(v.floor, [v.x, v.y, v.z]);
    seg(g, [C[0] - a[0] * 5, C[1] - a[1] * 5, C[2] - a[2] * 5], [C[0] + a[0] * 5, C[1] + a[1] * 5, C[2] + a[2] * 5], v.d / 20 * 1.14, MAT.valve, 20);
    vlab(v.floor, v.id, [v.x + 18, v.y + 18, C[2] + 14]);
  }
  // отверстия в фасаде: фланец на стене изнутри, тёмная гильза в толще стены (толщина условная — T)
  for (const o of V_OUTLETS) {
    const g = sub(VN(o.floor), INFO.outlet(o)), z = zW(o.floor, o.z), r = o.d / 20;
    seg(g, [o.x, o.y + 1, z], [o.x, o.y, z], r + 2.2, MAT.duct, 24);
    seg(g, [o.x, o.y, z], [o.x, o.y - T + .5, z], r, MAT.slot, 20);
  }
  // наружные решётки на фасаде: круглая рамка и жалюзи — видны с улицы (вид «С улицы», прогулка до улицы)
  for (const q of V_OUT) {
    const o = V_OUTLETS.find(x => x.id === q.outlet), g = sub(VN(q.floor), INFO.outsideGrille(q, o)), z = zW(q.floor, q.z);
    const rr = (o ? o.d : 110) / 20 + 3;
    seg(g, [q.x, q.y, z], [q.x, q.y - 1.2, z], rr, MAT.grille, 24);
    for (let k = -2; k <= 2; k++) {
      const dz = k * rr * .36, half = Math.sqrt(Math.max(0, rr * rr - dz * dz)) * .82;
      boxAt(g, q.x - half, q.x + half, q.y - 2.4, q.y - 1.2, z + dz - .5, z + dz + .6, MAT.slot);
    }
  }
  if (V_OUT.length) {
    const fl = V_OUT[0].floor, xs = V_OUT.map(q => q.x), sys = V_SYS.find(s => (s.outlets || []).includes(V_OUT[0].outlet));
    vlab(fl, `${V_OUT.map(q => q.outlet).join(', ')} — выход ${sys ? sys.mark : 'вытяжки'}`, [(Math.min(...xs) + Math.max(...xs)) / 2, V_OUT[0].y - 40, zW(fl, V_OUT[0].z) + 30]);
  }
  // подпись системы — на самом длинном горизонтальном участке каждого этажа
  for (const fl of [1, 2]) {
    let best = null, bl = 0;
    for (const d of V_DUCTS.filter(q => q.floor === fl)) for (let i = 1; i < d.points.length; i++) {
      const A = d.points[i - 1], B = d.points[i], L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
      if (L > bl && Math.abs(B[2] - A[2]) < 1) { bl = L; best = { d, M: [A[0] + (B[0] - A[0]) * .3, A[1] + (B[1] - A[1]) * .3, zW(fl, A[2])] }; }   // 0,3 — не на решётке в середине
    }
    if (best) vlab(fl, `${MARK(best.d.sys)} · вытяжка`, [best.M[0], best.M[1] + 20, best.M[2] - 22]);
  }
}
