/* 3D инженерии: светильники, розетки и выключатели, ретро-кабель на изоляторах, трубы воды и канализации,
   сололифт и фильтр, телевизоры и вывеска. Данные — data/elektrika.js, data/santehnika.js, data/oborudovanie.js.
   Вызывается из interior3d.js; предметы раскладываются по группам кнопок (CATS: el, vk, media).
   Координаты данных — см: X вдоль фасада, Y вглубь, Z от пола своего этажа; в three.js (X·S, Z·S, −Y·S). */
import * as THREE from 'three';
import { H1, SLAB, W1, SW, RAIL_X, FLIGHT_Y, LEN2, STORE_X, back1, back2, ceilAt, underFlight, VEST_X0, VEST_D, T, DOOR_U0, DOOR_U1, TRANSOM } from './geometry.js';
import { points as ELEC_POINTS } from '../data/elektrika.js';
import { CABLES, laneOf } from './engineering.js';
import { pipes as PIPES, fixtures as FIXTURES } from '../data/santehnika.js';
import { equipment as EQUIPMENT } from '../data/oborudovanie.js';

const S = 0.01;
const v3 = (x, y, z) => new THREE.Vector3(x * S, z * S, -y * S);
const std = o => new THREE.MeshStandardMaterial(o);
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
  'К1н': std({ color: 0xa0522d, roughness: .55 }),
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
/* большой телевизор зала 2 этажа: «биржевое табло» кофе */
const boardMat = () => canvasMat(960, 540, (g, w, h) => {
  g.fillStyle = '#0d0e10'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ff7a1a'; g.font = '700 64px sans-serif'; g.fillText('Coffee Exchange', 40, 90);
  g.fillStyle = '#9aa1a6'; g.font = '28px sans-serif'; g.fillText('курс напитков сегодня', 44, 136);
  [['Эспрессо', 190, '+2,1%'], ['Капучино', 260, '+3,4%'], ['Латте', 280, '−0,8%'], ['Раф', 320, '+1,2%'], ['Матча', 340, '+5,0%']].forEach(([n, p, d], i) => {
    const y = 210 + i * 64; g.fillStyle = '#eceae4'; g.font = '36px sans-serif'; g.fillText(n, 44, y);
    g.fillText(`${p} ₽`, 420, y); g.fillStyle = d.startsWith('−') ? '#e05a4f' : '#5fd17a'; g.fillText(d, 620, y);
  });
  g.strokeStyle = '#ff7a1a'; g.lineWidth = 5; g.beginPath(); g.moveTo(760, 480);
  [[790, 440], [820, 456], [850, 380], [880, 400], [920, 300]].forEach(([x, y]) => g.lineTo(x, y)); g.stroke();
}, 1);
/* объёмные световые буквы: только буквы, без короба — фон прозрачный */
function lettersMat(lines, color){
  const c = document.createElement('canvas'); c.width = 1024; c.height = 410;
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

/* отрезок-цилиндр между двумя точками (в см плана) */
function seg(parent, a, b, r, m, radial = 8){
  const A = v3(...a), B = v3(...b), L = A.distanceTo(B);
  if (L < 1e-4) return;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r * S, r * S, L, radial), m);
  mesh.position.copy(A).add(B).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  parent.add(mesh);
}
function boxAt(parent, x0, x1, y0, y1, z0, z1, m){
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.max(.1, x1 - x0) * S, Math.max(.1, z1 - z0) * S, Math.max(.1, y1 - y0) * S), m);
  mesh.position.set((x0 + x1) / 2 * S, (z0 + z1) / 2 * S, -(y0 + y1) / 2 * S); parent.add(mesh); return mesh;
}
const zW = (floor, z) => z + (floor === 2 ? H1 : 0);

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

export function buildEngineering({ C1, C2, g1, g2, labels }){
  const F = floor => floor === 2 ? g2 : g1;
  const EL = floor => floor === 2 ? C2('el') : C1('el');
  const VK = floor => floor === 2 ? C2('vk') : C1('vk');
  const MD = floor => floor === 2 ? C2('media') : C1('media');

  /* ---- свет: светятся все; источники света — только у потолочных, подвесов и линейных (телефоны) ---- */
  for (const p of ELEC_POINTS) if (p.type === 'light') {
    const g = F(p.floor);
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
    const g = EL(p.floor), z = zW(p.floor, p.z), n = wallNormal(p);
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
    const w = 8 + (k - 1) * 7, d = p.kind === 'power' ? 7 : 3.5, h = p.kind === 'power' ? 11 : 8;
    if (n && n[0]) boxAt(g, n[0] > 0 ? p.x : p.x - d, n[0] > 0 ? p.x + d : p.x, p.y - w / 2, p.y + w / 2, z - h / 2, z + h / 2, m);
    else if (n) boxAt(g, p.x - w / 2, p.x + w / 2, n[1] > 0 ? p.y : p.y - d, n[1] > 0 ? p.y + d : p.y, z - h / 2, z + h / 2, m);
    else boxAt(g, p.x - w / 2, p.x + w / 2, p.y - 2, p.y + 2, z - h / 2, z + h / 2, m);
  }

  /* ---- ретро-кабели групп на керамических изоляторах: каждая группа — свой кабель (CABLES).
     На общем участке кабели идут рядами в 4 см: по горизонтали — один под другим, по вертикали — рядом вдоль стены. ---- */
  const insGeo = new THREE.CylinderGeometry(1.1 * S, 1.3 * S, 2.4 * S, 10);
  const insPos = [[], []], done = new Set();
  const flOf = (a, b) => Math.min(a[2], b[2]) >= H1 - 1 ? 2 : 1;
  const WR = fl => fl === 2 ? C2('wires') : C1('wires');      // провода — своя кнопка, по умолчанию скрыты
  const tanAt = (x, y, fl) => { const n = wallNormal({ x, y, floor: fl }); return n ? [-n[1], n[0]] : [1, 0]; };
  const cab = (A, B, fl) => {
    const k = [A, B].map(q => q.map(v => Math.round(v * 2)).join(',')).sort().join('|');
    if (done.has(k)) return; done.add(k);
    seg(WR(fl), A, B, .45, MAT.wire, 6);
    const L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), nI = Math.floor(L / 45);
    for (let i = 1; i < nI; i++) insPos[fl - 1].push([A[0] + (B[0] - A[0]) * i / nI, A[1] + (B[1] - A[1]) * i / nI, A[2] + (B[2] - A[2]) * i / nI]);
  };
  for (const c of CABLES) for (const p of c.paths) {
    let prev = null;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], fl = flOf(a, b), [lane] = laneOf(a, b, c.group);
      const vert = Math.hypot(b[0] - a[0], b[1] - a[1]) < 1;
      const t = vert ? tanAt(a[0], a[1], fl) : null;
      const off = vert ? [t[0] * lane * 2.5, t[1] * lane * 2.5, 0] : [0, 0, -lane * 2.5];   // ряды кабелей через 2,5 см
      const A = [a[0] + off[0], a[1] + off[1], a[2] + off[2]], B = [b[0] + off[0], b[1] + off[1], b[2] + off[2]];
      if (prev && Math.hypot(prev[0] - A[0], prev[1] - A[1], prev[2] - A[2]) > .5) cab(prev, A, fl);
      cab(A, B, fl); prev = B;
    }
  }
  for (const fl of [1, 2]) {
    const list = insPos[fl - 1];
    if (!list.length) continue;
    const im = new THREE.InstancedMesh(insGeo, MAT.ins, list.length), o = new THREE.Object3D();
    list.forEach((q, i) => { o.position.copy(v3(q[0], q[1], q[2])); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    WR(fl).add(im);
  }

  /* ---- трубы: В1 синяя, К1 серо-коричневая, К1н — напорная ---- */
  for (const p of PIPES) {
    const g = VK(p.floor), pts = p.points.map(q => [q[0], q[1], p.floor === 2 ? q[2] + H1 : q[2]]);
    const r = Math.max(1.1, p.d / 20), m = MAT[p.sys] || MAT['В1'];
    for (let i = 1; i < pts.length; i++) seg(g, pts[i - 1], pts[i], r, m, 10);
    for (const q of pts.slice(1, -1)) { const s = new THREE.Mesh(new THREE.SphereGeometry(r * 1.15 * S, 10, 8), m); s.position.copy(v3(...q)); g.add(s); }
  }
  for (const f of FIXTURES) if (f.floor === 1 && f.w) {
    const z0 = f.z0 || 0;
    if (f.type === 'pump') {
      boxAt(VK(1), f.x - f.w / 2, f.x + f.w / 2, f.y - f.d / 2, f.y + f.d / 2, z0, z0 + f.h, MAT.pump);
      labels.push({ floor: 1, cat: 'vk', text: 'Сололифт', pos: [f.x + 30, f.y - 40, z0 + 40], cls: 'soft' });
    } else {
      for (const dx of [-f.w / 3, 0, f.w / 3]) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(5.5 * S, 5.5 * S, (f.h - 6) * S, 16), MAT.filter);
        c.position.copy(v3(f.x + dx, f.y, z0 + (f.h - 6) / 2)); VK(1).add(c);
      }
      boxAt(VK(1), f.x - f.w / 2, f.x + f.w / 2, f.y - 3, f.y + 3, z0 + f.h - 6, z0 + f.h, MAT.pump);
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
      const g = MD(e.floor), z0 = zW(e.floor, e.z0);
      const scr = e.wall === 'front' ? boardMat() : e.wall !== 'right' ? menuMat(...menus[mi++ % menus.length]) : queueMat(e.vertical);
      if (e.wall === 'front') {                // на стене фасада, экраном в зал
        boxAt(g, e.x - e.w / 2, e.x + e.w / 2, 0, 4, z0, z0 + e.h, MAT.tvFrame);
        const pl = new THREE.Mesh(new THREE.PlaneGeometry((e.w - 2) * S, (e.h - 2) * S), scr);
        pl.rotation.y = Math.PI; pl.position.copy(v3(e.x, 4.05, z0 + e.h / 2)); g.add(pl);
        labels.push({ floor: 2, cat: 'media', text: 'Телевизор 55″', pos: [e.x, 40, z0 + e.h + 15], cls: 'soft' });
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
      const g = MD(1), z0 = e.z0, mat = lettersMat(e.lines || ['КОФЕ'], e.color || '#ff7a1a');
      for (const d of [4, 3.4]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(e.w * S, e.h * S), mat); pl.position.copy(v3(e.x, e.y - d, z0 + e.h / 2)); g.add(pl); }
      labels.push({ floor: 1, cat: 'media', text: 'Вывеска «Coffee Exchange»', pos: [e.x, e.y - 30, z0 + e.h + 25], cls: 'soft' });
    }
    if (e.kind === 'neon') {                   // неон на акриле: на стене (left — лицом +X) или перед шторой (лицом −X)
      const g = MD(2), z0 = H1 + e.z0, mat = lettersMat(e.lines, e.color || '#ff7a1a'), dir = e.wall === 'left' ? 1 : -1;
      const px = e.wall === 'left' ? e.x + 4 : e.x;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(e.w * S, e.h * S), mat);
      pl.rotation.y = dir * Math.PI / 2; pl.position.copy(v3(px, e.y, z0 + e.h / 2)); g.add(pl);
      const L = new THREE.PointLight(0xff8a3a, 4, 0, 2); L.position.copy(v3(px + dir * 30, e.y, z0 + e.h / 2)); g.add(L);
      labels.push({ floor: 2, cat: 'media', text: 'Неон «Coffee Exchange»', pos: [px + dir * 30, e.y, z0 + e.h + 22], cls: 'soft' });
    }
    if (e.kind === 'transom') {                // короб изнутри за стеклом фрамуги, держится на распорной штанге
      const g = MD(1), W = e.cols * e.module.w, Hh = e.rows * e.module.h, yg = -VEST_D - T / 2, zc = TRANSOM.z0 + TRANSOM.h / 2;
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
}
