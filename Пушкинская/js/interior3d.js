/* 3D мебели, оборудования, сантехники и штор — простые модели по размерам из data/.
   Готовые модели из интернета не используются: свои строятся по габаритам и фото из карточек,
   легко правятся и быстро грузятся на телефоне. Здесь только построение; числа — в data/ и bar.js.
   Локальные координаты предмета — сантиметры: x поперёк, y вверх, z вглубь; спинка/задняя сторона — +z.
   rot — поворот против часовой, как в data/mebel.js: при rot 0 задняя сторона смотрит на фасад. */
import * as THREE from 'three';
import { H1, back2, STORE_X, P, ceilAt, winXabs } from './geometry.js';
import { BAR_ITEMS, GUEST, TABLES1, TOP_ITEMS } from './bar.js';
import { CATS, furnCat } from './walk-zones.js';
import { furniture as FURNITURE } from '../data/mebel.js';
import { equipment as EQUIPMENT } from '../data/oborudovanie.js';
import { fixtures as FIXTURES } from '../data/santehnika.js';
import { curtains as CURTAINS, newDoors as NEW_DOORS } from '../data/otdelka.js';
import { buildEngineering } from './eng3d.js';
import { INFO } from './info.js';

const S = 0.01, FLOOR2 = H1 + 0.2;

/* ---------- материалы и текстуры (один раз на страницу) ---------- */
function canvasTex(w, h, draw, repeat){
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const marbleTex = () => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(235,235,230,${0.08 + Math.random() * 0.3})`; g.lineWidth = 0.6 + Math.random() * 1.6;
    g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (Math.random() - .3) * 90; y += (Math.random() - .5) * 60; g.lineTo(x, y); }
    g.stroke();
  }
});
const woodTex = (a, b) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = a; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.strokeStyle = `${b}${Math.random() > .5 ? '55' : '33'}`; g.lineWidth = 1 + Math.random() * 2; const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 8, w * .6, y - 8, w, y + Math.random() * 6); g.stroke(); }
});
const screenTex = (cols, rows) => canvasTex(96 * cols, 96 * rows, (g, w, h) => {   // LED-экран: модули и растущий график
  g.fillStyle = '#0a0b0d'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,140,40,.15)'; g.lineWidth = 1;
  for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = '#ff7a1a'; g.lineWidth = 4; g.beginPath();
  let y = h * .78; g.moveTo(10, y);
  for (let x = 10; x < w - 10; x += 14) { y = Math.max(h * .15, Math.min(h * .9, y - 3 + (Math.random() - .45) * 16)); g.lineTo(x, y); }
  g.stroke();
  g.fillStyle = '#ff9a40'; g.font = `bold ${Math.round(h * .22)}px sans-serif`; g.fillText('+12%', w * .06, h * .3);
  g.strokeStyle = '#000'; g.lineWidth = 3;
  for (let c = 1; c < cols; c++) { g.beginPath(); g.moveTo(w * c / cols, 0); g.lineTo(w * c / cols, h); g.stroke(); }
  for (let r = 1; r < rows; r++) { g.beginPath(); g.moveTo(0, h * r / rows); g.lineTo(w, h * r / rows); g.stroke(); }
});
const std = o => new THREE.MeshStandardMaterial(o);
let M = null;
function mats(){
  if (M) return M;
  M = {
    steel: std({ color: 0xc9ced2, roughness: .3, metalness: .85 }),
    steelDark: std({ color: 0x7d858b, roughness: .35, metalness: .85 }),
    black: std({ color: 0x17181a, roughness: .5, metalness: .3 }),
    graphite: std({ color: 0x5a5f65, roughness: .36, metalness: .75 }),
    frame: std({ color: 0x3a3e42, roughness: .55, metalness: .45 }),
    velour: std({ color: 0x4a3127, roughness: .97 }),
    velourChair: std({ color: 0x4c4541, roughness: .97 }),
    walnut: std({ color: 0x6b4325, roughness: .6 }),
    pine: std({ map: woodTex('#4f331e', '#22150a'), roughness: .5 }),
    oak: std({ map: woodTex('#8c6a46', '#4a3420'), roughness: .55 }),
    marble: std({ map: marbleTex(), roughness: .2, metalness: .1 }),
    led: std({ color: 0xff8a2a, emissive: 0xff6a00, emissiveIntensity: 2.6 }),
    ledWarm: std({ color: 0xfff1d6, emissive: 0xffe2b0, emissiveIntensity: 1.4 }),
    glass: std({ color: 0xd8eef8, roughness: .04, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide }),
    white: std({ color: 0xf2f2ee, roughness: .3 }),
    kiosk: std({ color: 0x26292d, roughness: .4, metalness: .5 }),
    kioskScreen: std({ color: 0x1b3a52, emissive: 0x2d74a8, emissiveIntensity: .9 }),
    rack: std({ color: 0x99a0a6, roughness: .5, metalness: .6 }),
    board: std({ color: 0xb7bdc2, roughness: .6, metalness: .3 }),
    cushion: std({ color: 0xd4bf9f, roughness: .97 }),
    curtain: std({ color: 0xa3141f, roughness: .9, side: THREE.DoubleSide }),
    pastry: std({ color: 0xc98238, roughness: .8 }),
    cream: std({ color: 0xf0e2c8, roughness: .8 }),
    screen: new THREE.MeshBasicMaterial({ map: screenTex(3, 2), toneMapped: false }),
  };
  return M;
}

/* ---------- примитивы ---------- */
function lbox(g, x0, x1, y0, y1, z0, z1, m){
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.add(mesh); return mesh;
}
function lcyl(g, r, y0, y1, x, z, m, seg = 20){
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y1 - y0, seg), m);
  mesh.position.set(x, (y0 + y1) / 2, z); g.add(mesh); return mesh;
}
function lbeam(g, p0, p1, w, h, m){
  const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, a.distanceTo(b), h), m);
  mesh.position.addVectors(a, b).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.add(mesh); return mesh;
}
function placed(parent, x, y, z, rot, info){    // info — карточка предмета для прогулки (js/info.js)
  const g = new THREE.Group(); if (info) g.userData.info = info;
  g.position.set(x * S, z * S, -y * S); g.rotation.y = (rot || 0) * Math.PI / 180; g.scale.setScalar(S);
  parent.add(g); return g;
}
function pbox(parent, x0, x1, y0, y1, z0, z1, m){   // прямо в координатах плана, см
  const mesh = new THREE.Mesh(new THREE.BoxGeometry((x1 - x0) * S, (z1 - z0) * S, (y1 - y0) * S), m);
  mesh.position.set((x0 + x1) / 2 * S, (z0 + z1) / 2 * S, -(y0 + y1) / 2 * S); parent.add(mesh); return mesh;
}

/* ---------- оборудование бара ---------- */
function sinkStand(g, w, d, h, m){            // Gratar Patio: окрашенный каркас, две полки, столешница с бортиком, чаша у бариста
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) lbox(g, sx * w / 2 - (sx > 0 ? 3 : 0), sx * w / 2 + (sx < 0 ? 3 : 0), 0, h - 3, sz * d / 2 - (sz > 0 ? 3 : 0), sz * d / 2 + (sz < 0 ? 3 : 0), m.frame);
  for (const y of [42]) lbox(g, -w / 2 + 3, w / 2 - 3, y, y + 1.5, -d / 2 + 3, d / 2 - 3, m.frame);   // нижней полки нет: под мойкой сололифт (data/santehnika.js)
  lbox(g, -w / 2, w / 2, h - 3, h, -d / 2, d / 2, m.steel);
  lbox(g, w / 2 - 1.5, w / 2, h, h + 6, -d / 2, d / 2, m.steel);                       // бортик вдоль стены
  lbox(g, -14.5, 14.5, h - 0.1, h + 0.12, -d / 2 + 6, -d / 2 + 40, m.steelDark);          // чаша
  lcyl(g, 2, h + 0.1, h + 0.2, 0, -d / 2 + 23, m.black, 12);
  lcyl(g, 1.6, h, h + 26, 0, -d / 2 + 47, m.steel, 12);                                    // смеситель
  lbeam(g, [0, h + 26, -d / 2 + 47], [0, h + 20, -d / 2 + 30], 2.4, 2.4, m.steel);
}
function fridgeTable(g, w, d, h, m){          // Hicold GNE: нержавейка, 2 распашные двери, агрегат внизу
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) lcyl(g, 2, 0, 6, sx * (w / 2 - 5), sz * (d / 2 - 6), m.steelDark, 10);
  lbox(g, -w / 2 + 1, w / 2 - 1, 6, h - 5, -d / 2 + 2, d / 2, m.steel);
  lbox(g, -w / 2, w / 2, h - 5, h, -d / 2, d / 2, m.steel);
  const dw = (w - 6) / 2;
  for (const k of [0, 1]) {
    const x0 = -w / 2 + 2 + k * (dw + 2);
    lbox(g, x0, x0 + dw, 26, h - 8, -d / 2 + 0.6, -d / 2 + 2, m.steel);
    lbox(g, x0 + dw * .55, x0 + dw * .9, h - 14, h - 11, -d / 2, -d / 2 + 0.6, m.black);  // ручка
  }
  lbox(g, -w / 2 + 6, w / 2 - 24, 9, 23, -d / 2 + 1.2, -d / 2 + 2, m.black);              // решётка агрегата
  lbox(g, w / 2 - 20, w / 2 - 6, 13, 19, -d / 2 + 1, -d / 2 + 2, m.black);                // контроллер
}
function wasteCab(g, w, d, h, m){             // тумба: сверху нок-бокс, снизу ящик для отходов
  lbox(g, -w / 2 + 1, w / 2 - 1, 4, h - 2, -d / 2 + 1, d / 2, m.steel);
  lbox(g, -w / 2, w / 2, h - 2, h, -d / 2, d / 2, m.steel);
  for (const [y0, y1] of [[h - 30, h - 4], [6, h - 32]]) {
    lbox(g, -w / 2 + 2, w / 2 - 2, y0, y1, -d / 2 + 0.2, -d / 2 + 1.2, m.steel);
    lbox(g, -w / 4, w / 4, y1 - 6, y1 - 3.5, -d / 2 - 1, -d / 2 + 0.2, m.steelDark);
  }
}
function iceMaker(g, w, d, h, m){             // Brema: корпус 68,7 на опорах до общей высоты h, чёрная дверца бункера, решётка
  const lg = Math.max(11, h - 68.7);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) lcyl(g, 2.2, 0, lg, sx * (w / 2 - 5), sz * (d / 2 - 6), m.steel, 12);
  lbox(g, -w / 2, w / 2, lg, h, -d / 2, d / 2, m.steel);
  lbox(g, -w / 2 + 2.5, w / 2 - 2.5, h - 25, h - 2, -d / 2 - 0.6, -d / 2 + 0.2, m.black);
  lbox(g, -w / 2 + 2.5, w / 2 - 2.5, h - 31, h - 25.5, -d / 2 - 0.4, -d / 2 + 0.2, m.board);
  lbox(g, -w / 2 + 3, 2, lg + 3, lg + 25, -d / 2 - 0.4, -d / 2 + 0.2, m.black);
  lbox(g, w / 2 - 12, w / 2 - 6, lg + 13, lg + 20, -d / 2 - 0.5, -d / 2 + 0.2, m.black);
}

/* ---------- оборудование на столешницах (типовые формы, размеры — из конструктора владельца) ---------- */
function coffeeMachine(g, w, d, h, m){        // профессиональная, 2 группы: холдеры, паровые трубки, поддон, чашки сверху
  lbox(g, -w / 2, w / 2, 0, 4, -d / 2, d / 2, m.steel);
  lbox(g, -w / 2 + 6, w / 2 - 6, 4, 5, -d / 2 + 1, -d / 2 + 13, m.black);
  lbox(g, -w / 2 + 4, w / 2 - 4, 4, h, -d / 2 + 13, d / 2, m.black);
  for (const sx of [-1, 1]) lbox(g, sx > 0 ? w / 2 - 4 : -w / 2, sx > 0 ? w / 2 : -w / 2 + 4, 0, h, -d / 2, d / 2, m.steel);
  lbox(g, -w / 2 + 4, w / 2 - 4, h - 17, h, -d / 2, -d / 2 + 13, m.steel);
  for (const gx of [-w / 4 + 4, w / 4 - 4]) {
    lcyl(g, 4.5, h - 26, h - 17, gx, -d / 2 + 6, m.steel, 18);
    lbeam(g, [gx, h - 27, -d / 2 + 6], [gx, h - 29, -d / 2 - 12], 3, 3, m.black);
  }
  for (const sx of [-1, 1]) lbeam(g, [sx * (w / 2 - 9), h - 18, -d / 2 + 4], [sx * (w / 2 - 11), 10, -d / 2 + 1], 1.2, 1.2, m.steel);
  lbox(g, -7, 7, h - 13, h - 7, -d / 2 - 0.4, -d / 2, m.kioskScreen);
  lbox(g, -w / 2 + 5, w / 2 - 5, h, h + 2, -d / 2 + 15, d / 2 - 4, m.steelDark);
  for (let i = 0; i < 6; i++) lcyl(g, 3.5, h + 2, h + 8, -w / 2 + 12 + i * (w - 24) / 5, 0, m.white, 14);
}
function grinder(g, w, d, h, m){              // кофемолка: корпус, носик, вилка под холдер, бункер-конус
  lbox(g, -w / 2, w / 2, 0, h * .6, -d / 2 + 8, d / 2, m.black);
  lbox(g, -w / 2, w / 2, 0, 3, -d / 2, d / 2, m.black);
  lbox(g, -3, 3, h * .32, h * .45, -d / 2 + 3, -d / 2 + 8, m.steel);
  lbox(g, -6, 6, 14, 16, -d / 2 + 2, -d / 2 + 8, m.steel);
  const hop = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(w, d) * .45, Math.min(w, d) * .22, h * .4, 20), m.glass);
  hop.position.set(0, h * .8, 4); g.add(hop);
  lcyl(g, Math.min(w, d) * .46, h - 1, h, 0, 4, m.black, 20);
}
function blender(g, w, d, h, m){
  lbox(g, -w / 2 + 2, w / 2 - 2, 0, 14, -d / 2 + 2, d / 2 - 2, m.black);
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(8, 6.5, h - 18, 18), m.glass);
  jar.position.set(0, 14 + (h - 18) / 2, 0); g.add(jar);
  lcyl(g, 8.3, h - 4, h, 0, 0, m.black, 18);
}
function rinser(g, w, d, h, m){               // ринзер для питчеров: стальная чаша с решёткой
  lcyl(g, Math.min(w, d) / 2 - 1, 0, 3, 0, 0, m.steel, 22);
  lcyl(g, Math.min(w, d) / 2 - 3, 3, 3.3, 0, 0, m.black, 22);
  lcyl(g, 1, 3, 6, 0, 0, m.steel, 10);
}
function boiler(g, w, d, h, m){               // кипятильник: корпус, крышка, кран, поддон
  lbox(g, -w / 2, w / 2, 0, h - 3, -d / 2 + 5, d / 2, m.steel);
  lbox(g, -w / 2, w / 2, h - 3, h, -d / 2 + 5, d / 2, m.black);
  lbox(g, -2, 2, 12, 17, -d / 2, -d / 2 + 5, m.black);
  lbox(g, -w / 2 + 2, w / 2 - 2, 0, 2, -d / 2, -d / 2 + 5, m.steelDark);
}
function grill(g, w, d, h, m){                // контактный гриль: две плиты и ручка
  lbox(g, -w / 2, w / 2, 0, h * .4, -d / 2, d / 2, m.black);
  lbox(g, -w / 2, w / 2, h * .45, h, -d / 2, d / 2, m.steel);
  lbox(g, -w / 2 + 3, w / 2 - 3, h - 5, h - 2, -d / 2 - 5, -d / 2, m.black);
}
function sealer(g, w, d, h, m){               // запайка стаканов и банок: ниша, держатель, рулон плёнки
  lbox(g, -w / 2, w / 2, 0, 4, -d / 2, d / 2, m.white);
  lbox(g, -w / 2, w / 2, 4, h, -d / 2 + 13, d / 2, m.white);
  lbox(g, -w / 2, w / 2, 24, h - 8, -d / 2, -d / 2 + 13, m.white);
  lcyl(g, 5, 4, 5, 0, -d / 2 + 7, m.black, 18);
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, w - 4, 18), m.cream);
  roll.rotation.z = Math.PI / 2; roll.position.set(0, h - 3, d / 4); g.add(roll);
}
function workTable(g, w, d, h, m){            // рабочий стол из нержавейки с полкой
  lbox(g, -w / 2, w / 2, h - 4, h, -d / 2, d / 2, m.steel);
  lbox(g, -w / 2 + 3, w / 2 - 3, 14, 16, -d / 2 + 3, d / 2 - 3, m.steel);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) lbox(g, sx * (w / 2 - 3) - 2, sx * (w / 2 - 3) + 2, 0, h - 4, sz * (d / 2 - 3) - 2, sz * (d / 2 - 3) + 2, m.steel);
}
const TOP_BUILD = [[/Кофемашина/, coffeeMachine], [/Кофемолка/, grinder], [/Блендер/, blender], [/Ринзер/, rinser],
  [/Бойлер/, boiler], [/Гриль/, grill], [/запайк/i, sealer]];

/* ---------- гостевой бар (в координатах плана) ---------- */
function guestBar(gp, m){
  const g = GUEST, v = g.vit, H = g.height, tT = g.top.thickness, sc = g.screen;
  const zVb = v.legs + v.baseH, zVt = v.legs + v.h;
  pbox(gp, g.x0, v.x0, g.yBody, g.yBack, 0, H - tT, m.graphite);                    // каркас, лицевой лист
  pbox(gp, g.x0, v.x0, g.yTop, g.yBack, H - tT, H, m.marble);                       // столешница под мрамор
  pbox(gp, g.x0 + 1, v.x0 - 1, g.yTop + 1, g.yTop + 3, H - tT - 0.8, H - tT, m.led);   // подсветка под свесом
  pbox(gp, v.x0, v.x1, g.yBody, g.yBody + g.inside.panel, 0, zVb, m.graphite);     // лист перед нижним корпусом — в плоскости стойки
  pbox(gp, v.x0 + 0.5, v.x1 - 0.5, v.y0, v.y1, 0, zVb, m.steelDark);                  // нижний корпус витрины
  for (const x of [v.x0 + 1, v.x1 - 1]) for (const y of [v.y0 + 1, v.y1 - 1]) pbox(gp, x - 1, x + 1, y - 1, y + 1, zVb, zVt, m.black);
  pbox(gp, v.x0 + 0.5, v.x1 - 0.5, v.y0 + 0.5, v.y1 - 0.5, zVb, zVt - 4, m.glass);
  pbox(gp, v.x0, v.x1, v.y0, v.y1, zVt - 4, zVt, m.black);
  pbox(gp, v.x0 + 3, v.x1 - 3, v.y0 + 8, v.y0 + 11, zVt - 4.6, zVt - 4, m.ledWarm);
  v.shelves.forEach((z, i) => {
    pbox(gp, v.x0 + 2, v.x1 - 2, v.y1 - 3 - (i ? 37 : 50.5), v.y1 - 3, zVb + z, zVb + z + 0.8, m.glass);
    for (let k = 0; k < 3; k++) {                                                    // пирожные на полке
      const x = v.x0 + 12 + k * ((v.x1 - v.x0 - 24) / 2), y = v.y1 - 18;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(4.5 * S, 5 * S, 5 * S, 14), i % 2 ? m.cream : m.pastry);
      p.position.set(x * S, (zVb + z + 3.3) * S, -y * S); gp.add(p);
    }
  });
  // LED-экран на фасаде: модули светятся сами
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(sc.w * S, sc.h * S), m.screen);
  scr.position.set((sc.x0 + sc.x1) / 2 * S, (sc.z0 + sc.z1) / 2 * S, -(g.yBody - 0.6) * S); gp.add(scr);
  pbox(gp, sc.x0 - 1, sc.x1 + 1, g.yBody - 0.5, g.yBody, sc.z0 - 1, sc.z1 + 1, m.black);
  // касса, урна, выдача
  for (const z of g.zones) {
    const zx = (z.x0 + z.x1) / 2, cy = (g.yTop + g.yBack) / 2;
    if (z.item) {
      const y1 = g.yBack - 3;
      pbox(gp, zx - 10, zx + 10, y1 - 16, y1 - 4, H, H + 3, m.black);
      const t = placed(gp, zx, y1 - 10, H + 3, 180);
      lbeam(t, [0, 0, 2], [0, 22, 6], 30, 1.6, m.black);
      lbeam(t, [0, 1, 1.3], [0, 21, 5.3], 27, 0.3, m.kioskScreen);
    } else if (z.hole) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(z.hole / 2 * S, z.hole / 2 * S, 0.4 * S, 28), m.black);
      disc.position.set(zx * S, (H + 0.1) * S, -cy * S); gp.add(disc);
    }
  }
}

/* ---------- мебель 2 этажа ---------- */
const VELOURS = {};
const velourOf = hex => VELOURS[hex] ||= std({ color: new THREE.Color(hex), roughness: .97 });   // велюр другого цвета — одна копия на цвет
function seatBlock(g, w, d, h, m){            // диван и кресло «Бета»: толстые боковины до пола, сиденье, приподнятая спинка
  const a = 13;
  for (const sx of [-1, 1]) lbox(g, sx > 0 ? w / 2 - a : -w / 2, sx > 0 ? w / 2 : -w / 2 + a, 1.5, h, -d / 2, d / 2, m.velour);
  lbox(g, -w / 2 + a, w / 2 - a, 9, 31, -d / 2 + 3, d / 2 - 3, m.velour);
  lbox(g, -w / 2 + a, w / 2 - a, 31, 42, -d / 2 + 1, d / 2 - 15, m.velour);
  lbox(g, -w / 2 + a, w / 2 - a, 50, h - 2, d / 2 - 15, d / 2 - 1, m.velour);
}
function chair(g, w, d, h, m){                // стул: ножки из фанеры, круглое сиденье, мягкая спинка
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(21, 21, 7, 28), m.velourChair);
  seat.position.set(0, 42.5, -2); g.add(seat);
  for (const sx of [-1, 1]) {
    lbeam(g, [sx * 18, 0, -19], [sx * 15, 39, -14], 3, 3, m.walnut);
    lbeam(g, [sx * 18, 0, 20], [sx * 15, 39, 14], 3, 3, m.walnut);
    lbeam(g, [sx * 15, 39, 14], [sx * 15.5, 70, 21], 3, 3, m.walnut);
  }
  lbox(g, -20, 20, 64, h, 19, 24, m.velourChair);
}
function bigTable(g, w, d, h, m){             // столешница из сосны + металлическое подстолье X
  lbox(g, -w / 2, w / 2, h - 4, h, -d / 2, d / 2, m.pine);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lbeam(g, [sx * 53, 0, sz * 32.5], [-sx * 53, h - 4, -sz * 32.5], 6, 3, m.black);
    lbox(g, -sx * 53 - 5, -sx * 53 + 5, h - 4.6, h - 4, -sz * 32.5 - 4, -sz * 32.5 + 4, m.black);
  }
}
function smallTable(g, w, d, h, m, wheels){
  lbox(g, -w / 2, w / 2, h - 3, h, -d / 2, d / 2, m.oak);
  const z0 = wheels ? 6 : 0;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lbox(g, sx * (w / 2 - 4) - 1.5, sx * (w / 2 - 4) + 1.5, z0, h - 3, sz * (d / 2 - 4) - 1.5, sz * (d / 2 - 4) + 1.5, m.black);
    if (wheels) lcyl(g, 3, 0, 6, sx * (w / 2 - 4), sz * (d / 2 - 4), m.black, 12);
  }
  if (wheels) lbox(g, -w / 2 + 3, w / 2 - 3, 12, 14, -d / 2 + 3, d / 2 - 3, m.oak);
}
function rack(g, w, d, h, m){
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) lbox(g, sx * w / 2 - (sx > 0 ? 3 : 0), sx * w / 2 + (sx < 0 ? 3 : 0), 0, h, sz * d / 2 - (sz > 0 ? 3 : 0), sz * d / 2 + (sz < 0 ? 3 : 0), m.rack);
  for (const y of [8, 52, 96, 140, 184]) lbox(g, -w / 2, w / 2, y, y + 2, -d / 2, d / 2, m.board);
}
function tabletKiosk(g, w, d, h, m){          // планшет на стойке: основание, стойка, наклонный экран к залу (−z)
  lbox(g, -w / 2 + 4, w / 2 - 4, 0, 1.5, -d / 2 + 2, d / 2 - 2, m.black);
  lcyl(g, 3, 1.5, h - 30, 0, 4, m.graphite, 16);
  const head = new THREE.Group(); head.position.set(0, h - 22, 2); head.rotation.x = 0.3; g.add(head);   // верх экрана отклонён назад — экран смотрит на гостя
  lbox(head, -16, 16, -26, 26, -2, 2, m.black);
  lbox(head, -14.5, 14.5, -24, 24, -2.2, -2, m.kioskScreen);
}
function kiosk(g, w, d, m){                   // киоск самообслуживания и урна с расходниками рядом
  lbox(g, -w / 2 + 2, -w / 2 + 40, 0, 100, -d / 2 + 2, d / 2 - 2, m.kiosk);
  lbox(g, -w / 2 + 1, -w / 2 + 41, 100, 158, -d / 2 + 6, -d / 2 + 11, m.kiosk);
  lbox(g, -w / 2 + 3, -w / 2 + 39, 103, 155, -d / 2 + 5.4, -d / 2 + 6, m.kioskScreen);
  lbox(g, -w / 2 + 44, w / 2 - 1, 0, 88, -d / 2 + 1, d / 2 - 1, m.graphite);
  lbox(g, -w / 2 + 43, w / 2, 88, 91, -d / 2, d / 2, m.oak);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 0.4, 24), m.black);
  disc.position.set(w / 2 - 14, 91.1, 0); g.add(disc);
  lbox(g, -w / 2 + 48, -w / 2 + 62, 91, 99, -8, 8, m.white);                     // салфетки, трубочки
}
function freezer(g, w, d, h, m){              // морозильный ларь: белый корпус, крышка сверху; задняя сторона +z (к фасаду при rot 0)
  lbox(g, -w / 2, w / 2, 4, h - 6, -d / 2, d / 2, m.white);
  lbox(g, -w / 2 - .5, w / 2 + .5, h - 6, h, -d / 2 - .5, d / 2 + .5, m.white);
  lbox(g, -w / 2 + 8, w / 2 - 8, h - 6.5, h - 6, -d / 2 - .8, -d / 2 - .3, m.black);   // ручка со стороны зала
  lbox(g, -w / 2 + 2, w / 2 - 2, 0, 4, -d / 2 + 2, d / 2 - 2, m.black);
}
function fridgeCab(g, w, d, h, m){            // холодильный шкаф со стеклянной дверью
  lbox(g, -w / 2, w / 2, 0, h, -d / 2 + 3, d / 2, m.steel);
  lbox(g, -w / 2 + 4, w / 2 - 4, 12, h - 18, -d / 2 + 2.6, -d / 2 + 3.1, m.glass || m.steelDark);
  for (let y = 40; y < h - 30; y += 34) lbox(g, -w / 2 + 6, w / 2 - 6, y, y + 1, -d / 2 + 6, d / 2 - 4, m.steelDark);
  lbox(g, w / 2 - 7, w / 2 - 5, 70, 140, -d / 2, -d / 2 + 2.6, m.black);
}
function wc(g, m){                            // унитаз: задняя сторона к стене (+z)
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(18, 14, 40, 24), m.white);
  bowl.scale.set(1, 1, 1.35); bowl.position.set(0, 20, -4); g.add(bowl);
  lbox(g, -18, 18, 40, 78, 15, 32, m.white);
}
function basin(g, w, d, m){
  lbox(g, -w / 2, w / 2, 78, 86, -d / 2, d / 2, m.white);
  lbox(g, -w / 2 + 6, w / 2 - 6, 85.9, 86.2, -d / 2 + 5, d / 2 - 12, m.steelDark);
  lcyl(g, 1.5, 86, 104, 0, d / 2 - 6, m.steel, 12);
  lcyl(g, 2, 30, 78, 0, d / 2 - 10, m.steel, 10);
}

/* ---------- шторы: складки по синусу, верх по потолку ---------- */
function curtain(gp, x, ya, yb, m){
  const pos = [], idx = [], step = 3;
  const n = Math.max(2, Math.ceil((yb - ya) / step));
  for (let i = 0; i <= n; i++) {
    const y = ya + (yb - ya) * i / n, xx = x + 3 * Math.sin((y - ya) / 16 * Math.PI * 2);
    pos.push(xx * S, (H1 + 1) * S, -y * S, xx * S, (H1 + ceilAt(y) - 4) * S, -y * S);
    if (i) { const a = 2 * (i - 1); idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  gp.add(new THREE.Mesh(geo, m.curtain));
}

/* ---------- сборка ---------- */
export function buildInterior(){
  const m = mats(), g1 = new THREE.Group(), g2 = new THREE.Group(), labels = [], cats = {};
  for (const c of CATS) { cats[c.id] = [new THREE.Group(), new THREE.Group()]; g1.add(cats[c.id][0]); g2.add(cats[c.id][1]); }
  const C1 = id => cats[id][0], C2 = id => cats[id][1];
  // 1 этаж: линия бара у задней стены (задняя сторона к стене — rot 180)
  for (const it of BAR_ITEMS) {
    const t = placed(C1('bar'), (it.x0 + it.x1) / 2, (it.y0 + it.y1) / 2, 0, 180, INFO.barItem(it)), w = it.x1 - it.x0, d = it.depth;
    if (it.sink) sinkStand(t, w, d, it.h, m);
    else if (/Холодильный/.test(it.name)) fridgeTable(t, w, d, it.h, m);
    else if (/Льдогенератор/.test(it.name)) iceMaker(t, w, d, it.h, m);
    else wasteCab(t, w, d, it.h, m);
  }
  for (const t of TABLES1) workTable(placed(C1('work'), t.x, t.y, 0, t.rot, INFO.workTable(t)), t.w, t.d, t.h, m);
  for (const e of EQUIPMENT) if (e.floor === 1 && e.kind === 'kiosk') tabletKiosk(placed(C1('other'), e.x, e.y, 0, e.rot, INFO.equipment(e)), e.w, e.d, e.h, m);
  { const k = EQUIPMENT.filter(e => e.floor === 1 && e.kind === 'kiosk');
    if (k.length) labels.push({ floor: 1, cat: 'other', text: `Киоски самообслуживания ×${k.length}`, pos: [k[0].x - 20, (k[0].y + k.at(-1).y) / 2, 175], cls: 'soft' }); }
  for (const c of TOP_ITEMS) {
    const q = (c.rot || 0) % 180 === 0, lw = q ? c.w : c.d, ld = q ? c.d : c.w;
    const build = TOP_BUILD.find(([re]) => re.test(c.name));
    const t = placed(C1('top'), c.x, c.y, c.z0, c.rot, INFO.topItem(c));
    if (build) build[1](t, lw, ld, c.h, m); else lbox(t, -lw / 2, lw / 2, 0, c.h, -ld / 2, ld / 2, m.steel);
  }
  guestBar(C1('guest'), m);
  { const gb = INFO.guestBar(), vt = INFO.vitrine(), xv = GUEST.vit.x0 * S;      // карточки: стойка и витрина — по положению детали
    for (const o of C1('guest').children) o.userData.info = o.position.x > xv ? vt : gb; }
  labels.push({ floor: 1, cat: 'guest', text: 'Гостевой бар', pos: [(GUEST.x0 + GUEST.vit.x0) / 2, GUEST.yTop - 20, GUEST.height + 45] });
  labels.push({ floor: 1, cat: 'guest', text: 'Витрина', pos: [(GUEST.vit.x0 + GUEST.vit.x1) / 2, GUEST.vit.y0, GUEST.vit.h + 25], cls: 'soft' });

  // 2 этаж: мебель
  for (const f of FURNITURE) {
    if (f.floor !== 2) continue;   // 1 этаж — рабочие столы, выше
    const t = placed(C2(furnCat(f)), f.x, f.y, FLOOR2, f.rot, INFO.furniture(f));
    if (f.type === 'sofa' || f.type === 'armchair') seatBlock(t, f.w, f.d, f.h || 72, f.color ? { ...m, velour: velourOf(f.color) } : m);
    else if (f.type === 'chair') chair(t, f.w, f.d, f.h || 80, m);
    else if (f.type === 'shelf') rack(t, f.w, f.d, f.h || 200, m);
    else if (f.type === 'table' && f.w >= 150) bigTable(t, f.w, f.d, f.h || 75, m);
    else if (f.type === 'table') smallTable(t, f.w, f.d, f.h || (/колёс/.test(f.name) ? 35 : 55), m, /колёс/.test(f.name));
  }
  for (const e of EQUIPMENT) if (e.floor === 2 && e.d) {
    if (e.kind === 'freezer') { freezer(placed(C2('other'), e.x, e.y, FLOOR2, e.rot, INFO.equipment(e)), e.w, e.d, e.h, m); labels.push({ floor: 2, cat: 'other', text: 'Ларь', pos: [e.x, e.y, H1 + e.h + 30], cls: 'soft' }); continue; }
    if (e.kind === 'fridge') { fridgeCab(placed(C2('other'), e.x, e.y, FLOOR2, e.rot, INFO.equipment(e)), e.w, e.d, e.h, m); labels.push({ floor: 2, cat: 'other', text: 'Холодильный шкаф', pos: [e.x, e.y, H1 + e.h + 25], cls: 'soft' }); continue; }
    kiosk(placed(C2('other'), e.x, e.y, FLOOR2, 270, INFO.equipment(e)), e.d, e.w, m);
    labels.push({ floor: 2, cat: 'other', text: 'Киоск самообслуживания', pos: [e.x, e.y, H1 + 185], cls: 'soft' });
  }
  for (const f of FIXTURES) if (f.floor === 2) {
    if (f.type === 'wc') wc(placed(C2('other'), f.x, f.y, FLOOR2, 90, INFO.fixture(f)), m);
    if (f.type === 'washbasin') basin(placed(C2('other'), f.x, f.y, FLOOR2, 180, INFO.fixture(f)), f.w, f.d, m);
  }
  // подушка в круглом окне: плоская полка там, где проём шире 84 см
  { const wx = winXabs(), r = P.winD / 2, zs = H1 + P.winC - r + 19;
    pbox(C2('soft'), wx - 42, wx + 42, -27, -2, zs, zs + 8, m.cushion); }
  // шторы: два полотна встык у двери склада
  for (const c of CURTAINS) if (c.floor === 2) {
    const y1 = typeof c.y1 === 'number' ? c.y1 : back2(c.x), x = c.x - c.gap;
    const dr = NEW_DOORS.find(d => d.id === c.splitAt), ys = dr ? dr.from + dr.width / 2 : (c.y0 + y1) / 2;
    curtain(C2('curtain'), x, c.y0 + 1, ys - 0.5, m); curtain(C2('curtain'), x, ys + 0.5, y1 - 1, m);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(1.2 * S, 1.2 * S, (y1 - c.y0) * S, 10), m.black);
    rod.rotation.x = Math.PI / 2; rod.position.set(x * S, (H1 + ceilAt((c.y0 + y1) / 2) - 3) * S, -(c.y0 + y1) / 2 * S); C2('curtain').add(rod);
    labels.push({ floor: 2, cat: 'curtain', text: 'Шторы · за ними склад', pos: [x - 20, ys, H1 + 215], cls: 'soft' });
  }
  buildEngineering({ C1, C2, g1, g2, labels });
  return { g1, g2, labels, cats };
}
