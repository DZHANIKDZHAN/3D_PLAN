/* Сайт помещения: 3D-модель, прогулка, совместная прогулка, интерфейс.
   Размеры — в data/razmery.js, их пересчёт — в geometry.js, чертежи — в plans.js,
   где можно ходить — в walk-zones.js. Здесь чисел помещения быть не должно. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { D, T, SLAB, W1, L1, H1, VEST_X0, VEST_X1, VEST_D, VEST_CX, DOOR_U0, DOOR_U1, TRANSOM, ENTRY_H, FRAME, FACADE_Y, F1, back1, SW, R, RISERS, LOW_N, LOW_L,
  UP_N, D2, LAND_Z, WIND_N, WIND_Y, STR_N, D1S, FLIGHT_Y, partTop, windPoly, W2, LEN2, DEPTH2, STORE_X, STORE_Y, RAIL_X,
  slabPoly, P, DEFAULTS, clampP, buildSpec, AREA1, AREA2, AREA_STORE, AREA_WC, FREE1, VOID, m2, cm, U_LOW, U_HIGH,
  BEAMS, STORE_BEAMS, BEAM_Z, ceilAt, STAIR_T, Y_CUT, soffitAt, RAIL_H, STAIR_RAIL_H } from './geometry.js';
import { EYE, SPOTS, tryMove, CATS, hiddenCats } from './walk-zones.js';
import { points as ELEC_POINTS } from '../data/elektrika.js';
import { fixtures as FIXTURES } from '../data/santehnika.js';
import { planF1, planF2, sectionA, sectionB, planBar, elevGuest } from './plans.js';
import { BAR_ITEMS, BAR_LEN, BAR_GAP, GUEST, TABLES1, TOP_ITEMS, LOAD1 } from './bar.js';
import { furniture as FURNITURE } from '../data/mebel.js';
import { equipment as EQUIPMENT } from '../data/oborudovanie.js';
import { partitions as PARTITIONS, newDoors as NEW_DOORS, finishes as FINISHES } from '../data/otdelka.js';
import { cameras as CAMERAS, detectors as DETECTORS, extinguishers as EXTINGUISHERS, firstAid as FIRST_AID, evacPlans as EVAC_PLANS } from '../data/bezopasnost.js';
import { systems as V_SYS, grilles as V_GRILLES, fans as V_FANS, outlets as V_OUTLETS, ac as V_AC } from '../data/ventilyaciya.js';
import { buildInterior } from './interior3d.js';
import { INFO } from './info.js';

const $ = id => document.getElementById(id);
const S = 0.01;   // см → м для 3D

/* ================= карточка «Главные размеры» и площади в шапке ================= */
function renderFacts(){
  const rows = [
    ['1 этаж, коробка', `${W1} × ${L1}`],
    ['Тамбур входа', `${cm(VEST_X1 - VEST_X0)} × ${VEST_D}`],
    ['Пол без лестницы', `${cm(FREE1.w)} × ${cm(FREE1.d)} · ${m2(FREE1.w*FREE1.d/1e4)} м²`],
    ['До пола 2 этажа', `${H1}`],
    ['Задняя стена (бар)', `${D.floor1.backWall}`],
    ['Под верхним маршем', `${U_LOW} – ${U_HIGH}`],
    null,
    ['Зал 2 этажа вдоль фасада', `${cm(LEN2 - RAIL_X)} × ${DEPTH2}`],
    ['Вдоль задней стены', `${D.floor2.backFromStair}`],
    ['Зал без склада и санузла', `≈ ${m2(AREA2 - AREA_STORE - AREA_WC)} м²`],
    ['Склад', `${D.store.alongFacade} × ${STORE_Y}`],
    ['Высота склада', `${D.store.heightHigh} / ${D.store.heightLow}`],
    ['Второй свет', `${cm(VOID.w)} × ${cm(VOID.d)}`],
    ['Потолок 2 этажа: низ / углубление', `${W2} / ${P.ceil}`],
    ['Низ балок 2 этажа', `${BEAM_Z}`],
    ['Круглое окно Ø / от перил до края', `${P.winD} / ${Math.round(P.winX - P.winD/2)}`],
    null,
    ['Ширина марша', `${SW}`],
    ['Ступени (расчёт)', `${RISERS} × ${R.toFixed(1).replace('.', ',')}`],
    null,
    ...ELEC_POINTS.filter(p => p.type === 'panel').map(p => [p.name || p.id, `${p.floor} этаж, под лестницей`]),
    ...FIXTURES.filter(f => f.type === 'riser').map(f => [f.name || f.id, `${f.floor} этаж, в санузле`]),
  ];
  $('facts').innerHTML = rows.map(r => r ? `<dt>${r[0]}</dt><dd>${r[1]}</dd>` : '<div class="sep"></div>').join('');
  $('kpi-1').textContent = `${m2(AREA1)} м²`;
  $('kpi-2').textContent = `${m2(AREA2)} м²`;
  $('kpi-all').textContent = `${m2(AREA1 + AREA2)} м²`;
}

/* ================= 3D ================= */
const wrap = $('three-wrap');
const renderer = new THREE.WebGLRenderer({ antialias:true });
const COARSE = matchMedia('(pointer: coarse)').matches;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, COARSE ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
wrap.prepend(renderer.domElement);
const labelRenderer = new CSS2DRenderer();
// zIndex 1 keeps all 3D labels in their own layer, below the walk HUD and the entry window
Object.assign(labelRenderer.domElement.style, { position:'absolute', top:'0', left:'0', pointerEvents:'none', zIndex:'1' });
wrap.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const sceneBg = () => getComputedStyle(document.documentElement).getPropertyValue('--scene').trim() || '#e6e9e8';
scene.background = new THREE.Color(sceneBg());
const syncBg = () => scene.background.set(sceneBg());
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncBg);
new MutationObserver(syncBg).observe(document.documentElement, { attributes:true, attributeFilter:['data-theme'] });

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.75;
scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9fa4, 1.15));
const sun = new THREE.DirectionalLight(0xfff3e2, 1.3); sun.position.set(-6, 14, 10); scene.add(sun);
// светильники (белый нейтральный свет) строятся в buildScene из data/elektrika.js, type: 'light'

const grid = new THREE.GridHelper(30, 30, 0x8c969c, 0xb4bcc0);
grid.position.set(LEN2/2*S, -0.13, -DEPTH2/2*S);
grid.material.transparent = true; grid.material.opacity = 0.35;
scene.add(grid);

const camera = new THREE.PerspectiveCamera(52, 1, 0.05, 300);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.zoomToCursor = true;
controls.maxDistance = 45;

const v3 = ([X,Y,Z]) => new THREE.Vector3(X*S, Z*S, -Y*S);

function tileTexture(base, grout){
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0,0,256,256);
  for (let i = 0; i < 1600; i++) { const a = Math.random() * 0.06; g.fillStyle = Math.random() > .5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; g.fillRect(Math.random()*256, Math.random()*256, 2, 2); }
  g.strokeStyle = grout; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 253);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1/0.6, 1/0.6);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const mat = {
  wall: new THREE.MeshStandardMaterial({ color:0xeeece7, roughness:.93 }),
  ceil: new THREE.MeshStandardMaterial({ color:0xf3f2ee, roughness:.95, side:THREE.DoubleSide }),
  tile1: new THREE.MeshStandardMaterial({ map:tileTexture('#3d4145', '#25282b'), roughness:.55 }),
  tile2: new THREE.MeshStandardMaterial({ map:tileTexture('#4a4f54', '#33373b'), roughness:.6 }),
  carpet: new THREE.MeshStandardMaterial({ color:0x7a1e2b, roughness:1 }),
  red: new THREE.MeshStandardMaterial({ color:0x8e1c25, roughness:.45, metalness:.35 }),
  steel: new THREE.MeshStandardMaterial({ color:0xc3c8cc, roughness:.3, metalness:.9 }),
  glass: new THREE.MeshStandardMaterial({ color:0xcfe8f5, roughness:.05, transparent:true, opacity:.32, side:THREE.DoubleSide, depthWrite:false }),
  frame: new THREE.MeshStandardMaterial({ color:0xf5f5f2, roughness:.5 }),
  dark: new THREE.MeshStandardMaterial({ color:0x25292d, roughness:.55, metalness:.4 }),
  ghost: new THREE.MeshStandardMaterial({ color:0x9aa3a8, transparent:true, opacity:.13, depthWrite:false }),
  street: new THREE.MeshStandardMaterial({ map:tileTexture('#8d8a84', '#6f6c67'), roughness:.8 }),
  led: new THREE.MeshStandardMaterial({ color:0xffc061, emissive:0xffb347, emissiveIntensity:2.2 }),
  person: new THREE.MeshStandardMaterial({ color:0x7d8a93, roughness:.8 }),
  panel: new THREE.MeshStandardMaterial({ color:0xd9dde0, roughness:.5, metalness:.2 }),
  water: new THREE.MeshStandardMaterial({ color:0x1f6fd1, roughness:.4 }),
  sewer: new THREE.MeshStandardMaterial({ color:0x7a6a5a, roughness:.6 }),
};
/* отделка из data/otdelka.js: цвет стен и потолка (потолок — и балки, и низ перекрытия над 1 этажом) */
for (const f of FINISHES) {
  if (f.surface === 'steny' && f.color) mat.wall.color.set(f.color);
  if (f.surface === 'potolok' && f.color) mat.ceil.color.set(f.color);
}
const darkWalls = mat.wall.color.getHSL({}).l < 0.4;
const EDGE = darkWalls ? 0x8d969d : 0x39424a;   // на тёмных стенах рёбра светлее, чтобы читались углы
const edgeStatic = new THREE.LineBasicMaterial({ color:EDGE, transparent:true, opacity:.45 });

let bld = null, g1 = null, g2 = null, ghost = null, gi1 = null, gi2 = null, giCats = {};
let shell = [], measurables = [], people = [];

function shapeFor(w){
  let prof = w.prof.slice();
  const doors = w.openings.filter(o => o.kind === 'door').sort((a,b) => a.u0 - b.u0);
  if (doors.length) {
    const bottom = [prof[0]];
    for (const d of doors) bottom.push([d.u0,0],[d.u0,d.v1],[d.u1,d.v1],[d.u1,0]);
    prof = [...bottom, ...prof.slice(1)];
  }
  const shape = new THREE.Shape(prof.map(([u,v]) => new THREE.Vector2(u*S, v*S)));
  for (const o of w.openings) if (o.kind === 'win') { const h = new THREE.Path(); h.absarc(o.u*S, o.v*S, o.r*S, 0, Math.PI*2, true); shape.holes.push(h); }
  return shape;
}
function wallGeo(w){
  const geo = new THREE.ExtrudeGeometry(shapeFor(w), { depth:w.t*S, bevelEnabled:false, curveSegments:40 });
  const [ax,ay] = w.a, [bx,by] = w.b, L = Math.hypot(bx-ax, by-ay), ux = (bx-ax)/L, uy = (by-ay)/L;
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(ux,0,-uy), new THREE.Vector3(0,1,0), new THREE.Vector3(uy,0,ux));
  m.setPosition(ax*S, w.z0*S, -ay*S);
  geo.applyMatrix4(m);
  return { geo, n:new THREE.Vector3(uy,0,ux), p:new THREE.Vector3((ax+bx)/2*S, (w.z0+110)*S, -(ay+by)/2*S) };
}
function addShell(mesh, parent, n, p){
  parent.add(mesh);
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 25), new THREE.LineBasicMaterial({ color:EDGE, transparent:true, opacity:.55 }));
  e.position.copy(mesh.position); e.quaternion.copy(mesh.quaternion);
  parent.add(e);
  shell.push({ mesh, edges:e, n:n.clone().normalize(), p });
}
function wall(w, parent, isShell){
  const { geo, n, p } = wallGeo(w);
  const mesh = new THREE.Mesh(geo, mat.wall);
  if (isShell) addShell(mesh, parent, n, p);
  else { parent.add(mesh); parent.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), edgeStatic)); }
}
function box(x0,x1,y0,y1,z0,z1,m,parent,{ edges=true, measure=false }={}){
  const g = new THREE.BoxGeometry(Math.abs(x1-x0)*S, Math.abs(z1-z0)*S, Math.abs(y1-y0)*S);
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set((x0+x1)/2*S, (z0+z1)/2*S, -(y0+y1)/2*S);
  if (edges) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), edgeStatic));
  parent.add(mesh);
  if (measure) measurables.push(mesh);
  return mesh;
}
function beam(p0,p1,w,h,m,parent){
  const a = v3(p0), b = v3(p1);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w*S, h*S, a.distanceTo(b)), m);
  mesh.position.addVectors(a,b).multiplyScalar(.5);
  mesh.lookAt(b);
  parent.add(mesh);
  return mesh;
}
function railing(p0,p1,parent,H=STAIR_RAIL_H){
  const L = Math.hypot(p1[0]-p0[0], p1[1]-p0[1]), n = Math.max(1, Math.ceil(L/110));
  for (let i = 0; i <= n; i++) {
    const t = i/n, x = p0[0]+(p1[0]-p0[0])*t, y = p0[1]+(p1[1]-p0[1])*t, z = p0[2]+(p1[2]-p0[2])*t;
    box(x-2,x+2,y-2,y+2,z,z+H,mat.red,parent,{ edges:false });
  }
  beam([p0[0],p0[1],p0[2]+H],[p1[0],p1[1],p1[2]+H],5,5,mat.red,parent);
  for (const hh of [25,50,75]) beam([p0[0],p0[1],p0[2]+hh],[p1[0],p1[1],p1[2]+hh],1.2,1.2,mat.steel,parent);
}
function pipe(p0, p1, r, m, parent){
  const a = v3(p0), b = v3(p1);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r*S, r*S, a.distanceTo(b), 16), m);
  mesh.position.addVectors(a, b).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), b.clone().sub(a).normalize());
  parent.add(mesh);
  return mesh;
}
function floorMesh(poly, z, m){
  const g = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x,y]) => new THREE.Vector2(x*S, y*S))));
  g.rotateX(-Math.PI/2);
  const mesh = new THREE.Mesh(g, m);
  mesh.position.y = z*S;
  measurables.push(mesh);
  return mesh;
}
function quad(pts, m){
  const g = new THREE.BufferGeometry();
  const v = [pts[0],pts[1],pts[2],pts[0],pts[2],pts[3]].flatMap(([x,y,z]) => [x*S, z*S, -y*S]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}
function person(X,Y,Z,parent){
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.2, 1.1, 4, 14), mat.person);
  body.scale.set(1, 1, .6); body.position.y = .75;
  const head = new THREE.Mesh(new THREE.SphereGeometry(.115, 20, 14), mat.person);
  head.position.y = 1.63;
  g.add(body, head);
  g.position.copy(v3([X,Y,Z]));
  parent.add(g);
  people.push(g);
}
function label(text, pos, parent, cls=''){
  const d = document.createElement('div');
  d.className = 'lbl3d ' + cls; d.textContent = text;
  const o = new CSS2DObject(d); o.position.copy(v3(pos)); parent.add(o);
  return o;
}

function buildScene(){
  if (bld) {
    scene.remove(bld);
    bld.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.isLineSegments && o.material !== edgeStatic) o.material.dispose();
      if (o.isCSS2DObject) o.element.remove();
    });
  }
  shell = []; measurables = []; people = [];
  bld = new THREE.Group(); g1 = new THREE.Group(); g2 = new THREE.Group(); ghost = new THREE.Group();
  bld.add(g1, g2, ghost);
  const sp = buildSpec(), cx1 = (SW + W1) / 2, yBack = back1(W1);

  /* ---- 1 этаж ---- */
  g1.add(floorMesh(F1, 0, mat.tile1));
  sp.s1.forEach(w => wall(w, g1, true));
  const cap = box(VEST_X0-T, VEST_X1+T, -VEST_D-T, 0, H1-SLAB, H1, mat.wall, g1, { edges:false });
  addShell(cap, g1, new THREE.Vector3(0,1,0), new THREE.Vector3(VEST_CX*S, H1*S, (VEST_D/2)*S));
  /* вход: остеклённый блок — дверь слева, узкое окно справа, фрамуга над ними (фото владельца 03.12.2026) */
  { const x0 = VEST_X0+DOOR_U0, x1 = VEST_X0+DOOR_U1, xd = x0 + D.vestibule.doorWidth, yg = -VEST_D-T/2;
    box(x0, x1, yg-1, yg+1, 0, ENTRY_H, mat.glass, g1, { edges:false });
    for (const [a, b] of [[x0, x0+FRAME], [xd-FRAME/2, xd+FRAME/2], [x1-FRAME, x1]]) box(a, b, yg-3, yg+3, 0, ENTRY_H, mat.dark, g1, { edges:false });
    for (const z of [TRANSOM.z0-FRAME, ENTRY_H-FRAME]) box(x0, x1, yg-3, yg+3, z, z+FRAME, mat.dark, g1, { edges:false });
    box(xd-14, xd-11, yg-7, yg-4, 80, 150, mat.dark, g1, { edges:false });          // ручка-скоба
    // улица перед входом: тротуар, по нему можно выйти из прогулки и посмотреть на фасад
    box(-160, W1+160, FACADE_Y-320, -T, -4, 0, mat.street, g1, { edges:false }); }
  for (let k = 1; k <= WIND_N; k++) {
    const wg = new THREE.ExtrudeGeometry(new THREE.Shape(windPoly(k).map(([x,y]) => new THREE.Vector2(x*S, y*S))), { depth:k*R*S, bevelEnabled:false });
    wg.rotateX(-Math.PI/2);
    const wm = new THREE.Mesh(wg, mat.carpet);
    wm.add(new THREE.LineSegments(new THREE.EdgesGeometry(wg), edgeStatic));
    g1.add(wm); measurables.push(wm);
  }
  // прямой марш и площадка — полые: ступени сверху, скошенный низ толщиной STAIR_T, под ними пусто
  {
    const yb = back1(0) - 1, pts = [[WIND_Y, WIND_N*R - STAIR_T], [WIND_Y, WIND_N*R]];
    for (let j = 1; j <= STR_N; j++) pts.push([WIND_Y+(j-1)*D1S, (WIND_N+j)*R], [WIND_Y+j*D1S, (WIND_N+j)*R]);
    pts.push([yb, LAND_Z], [yb, LAND_Z - STAIR_T], [LOW_L, LAND_Z - STAIR_T]);
    const sg = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([u,v]) => new THREE.Vector2(u*S, v*S))), { depth:SW*S, bevelEnabled:false });
    sg.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0,0,-1), new THREE.Vector3(0,1,0), new THREE.Vector3(1,0,0)));
    const sm = new THREE.Mesh(sg, mat.carpet);
    sm.add(new THREE.LineSegments(new THREE.EdgesGeometry(sg, 25), edgeStatic));
    g1.add(sm); measurables.push(sm);
  }
  for (let k = 1; k <= UP_N; k++) box(SW+(k-1)*D2, SW+k*D2, FLIGHT_Y, yBack-1, (LOW_N+k)*R-5, (LOW_N+k)*R, mat.carpet, g1, { measure:true });
  // косоуры верхнего марша: низ идёт от U_LOW (слева) до U_HIGH (справа) — как замерено
  beam([SW, FLIGHT_Y+3, U_LOW+13], [W1, FLIGHT_Y+3, U_HIGH+13], 6, 26, mat.red, g1);
  beam([SW, yBack-3, U_LOW+13], [W1, yBack-3, U_HIGH+13], 6, 26, mat.red, g1);
  beam([SW, FLIGHT_Y+3, U_LOW+1], [W1, FLIGHT_Y+3, U_HIGH+1], 3, 2, mat.led, g1);
  wall(sp.part, g1, false);
  railing([SW+2, WIND_Y, partTop(WIND_Y)], [SW+2, LOW_L, partTop(LOW_L)], g1);
  railing([SW, FLIGHT_Y, LAND_Z], [W1, FLIGHT_Y, H1], g1);
  person(cx1 + 9, 110, 0, g1);
  label('Зал 1 этажа', [cx1, 170, 40], g1);
  label('Тамбур, вход', [VEST_CX, -VEST_D+16, 250], g1, 'soft');
  label('Лестница', [SW/2, 150, 190], g1, 'soft');
  label(`Под лестницей открыто · h ${Math.round(soffitAt(Y_CUT))}–${Math.round(LAND_Z - STAIR_T)}`, [SW/2, (Y_CUT + back1(0))/2, 60], g1, 'soft');
  label(`Бар · под маршем ${U_LOW}–${U_HIGH}`, [cx1, (FLIGHT_Y+yBack)/2, 120], g1, 'soft');

  /* ---- 2 этаж ---- */
  const slabShape = new THREE.Shape(slabPoly().map(([x,y]) => new THREE.Vector2(x*S, y*S)));
  const slabGeo = new THREE.ExtrudeGeometry(slabShape, { depth:SLAB*S, bevelEnabled:false });
  slabGeo.rotateX(-Math.PI/2);
  const slab = new THREE.Mesh(slabGeo, [mat.ceil, mat.wall]);
  slab.position.y = (H1-SLAB)*S;
  g2.add(slab);
  g2.add(floorMesh(slabPoly(), H1+0.15, mat.tile2));
  sp.s2.forEach(w => wall(w, g2, true));
  sp.inner.forEach(w => wall(w, g2, false));
  const s = P.slope, c = P.ceil, zw = H1+W2, zc = H1+c, mid = LEN2/2*S;
  const front = quad([[-T,0,zw],[LEN2+T,0,zw],[LEN2+T,s,zc],[-T,s,zc]], mat.ceil);
  addShell(front, g2, new THREE.Vector3(0, s, c-W2), new THREE.Vector3(mid, zw*S, 0));
  const flat = quad([[-T,s,zc],[LEN2+T,s,zc],[LEN2+T,DEPTH2-s,zc],[-T,DEPTH2-s,zc]], mat.ceil);
  addShell(flat, g2, new THREE.Vector3(0,1,0), new THREE.Vector3(mid, zc*S, -DEPTH2/2*S));
  const backQ = quad([[-T,DEPTH2-s,zc],[LEN2+T,DEPTH2-s,zc],[LEN2+T,DEPTH2,zw],[-T,DEPTH2,zw]], mat.ceil);
  addShell(backQ, g2, new THREE.Vector3(0, s, -(c-W2)), new THREE.Vector3(mid, zw*S, -DEPTH2*S));
  // балки поперёк зала и в складе: низ на BEAM_Z, верх по профилю потолка
  const ceilBeam = (b) => {
    const ys = [0, P.slope, b.y1 - P.slope, b.y1].filter((y, i, a) => y >= 0 && y <= b.y1 && a.indexOf(y) === i);
    const top = ys.map(y => [y, Math.max(ceilAt(Math.min(y, DEPTH2)), BEAM_Z + 2)]);
    const pts = [[0, BEAM_Z], [b.y1, BEAM_Z], ...top.slice().reverse()];
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([u,v]) => new THREE.Vector2(u*S, v*S))), { depth:(b.x1-b.x0)*S, bevelEnabled:false });
    geo.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0,0,-1), new THREE.Vector3(0,1,0), new THREE.Vector3(1,0,0)).setPosition(b.x0*S, H1*S, 0));
    const mesh = new THREE.Mesh(geo, mat.ceil);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), edgeStatic));
    g2.add(mesh);
  };
  BEAMS.forEach(ceilBeam); STORE_BEAMS.forEach(ceilBeam);
  railing([RAIL_X, 2, H1], [RAIL_X, FLIGHT_Y, H1], g2, RAIL_H);
  box(RAIL_X-2, RAIL_X, 0, FLIGHT_Y, H1-SLAB, H1, mat.red, g2, { edges:false });
  const wx = sp.wx, r = P.winD/2, wz = H1 + P.winC;
  const glass = new THREE.Mesh(new THREE.CircleGeometry(r*S, 48), mat.glass);
  glass.position.set(wx*S, wz*S, T/2*S); g2.add(glass);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r*S, .025, 8, 56), mat.frame);
  ring.position.set(wx*S, wz*S, .03); g2.add(ring);
  for (let i = 0; i < 4; i++) { const sp1 = new THREE.Mesh(new THREE.BoxGeometry(2*r*S, .018, .018), mat.frame); sp1.position.set(wx*S, wz*S, .03); sp1.rotation.z = i*Math.PI/4; g2.add(sp1); }
  const rd = D.radiator;
  box(wx+rd.fromWindowCenter, wx+rd.fromWindowCenter+rd.width, 3, 11, H1+rd.fromFloor, H1+rd.fromFloor+rd.height, mat.dark, g2);
  const hx = (RAIL_X + STORE_X) / 2, sx = (STORE_X + LEN2) / 2;
  person(hx + 150, DEPTH2*0.61, H1, g2);
  label('Зал 2 этажа', [hx + 56, DEPTH2*0.7, H1+40], g2);
  label('Склад', [sx, STORE_Y/2, H1+40], g2);
  label(PARTITIONS.some(p => p.floor === 2 && p.room) ? 'Санузел' : 'Проход', [sx, (STORE_Y+DEPTH2)/2, H1+40], g2, 'soft');
  label('Второй свет', [(SW+RAIL_X)/2, FLIGHT_Y/2, H1+30], g2, 'soft');
  label('Круглое окно', [wx, 0, wz + r + 22], g2, 'soft');

  /* ---- инженерия: щит, ввод воды и канализации (данные — data/elektrika.js, data/santehnika.js) ---- */
  for (const p of ELEC_POINTS) {
    const g = p.floor === 2 ? g2 : g1, z0 = p.floor === 2 ? H1 : 0;
    // светильники, розетки, кабели, трубы, телевизоры, вывеска, камеры, датчики дыма, огнетушители, планы эвакуации — js/eng3d.js (через interior3d.js)
    if (p.type !== 'panel') continue;
    box(p.x, p.x + (p.d || 15), p.y - p.w/2, p.y + p.w/2, z0 + p.z - p.h/2, z0 + p.z + p.h/2, mat.panel, g).userData.info = INFO.panel();
    label(p.name || p.id, [p.x + 25, p.y, z0 + p.z + p.h/2 + 15], g);
  }
  for (const f of FIXTURES) {
    const g = f.floor === 2 ? g2 : g1, z0 = f.floor === 2 ? H1 : 0;
    if (f.type !== 'riser') continue;
    pipe([f.x, f.y - 9, z0], [f.x, f.y - 9, z0 + 45], 2.5, mat.water, g);   // В1, вода
    pipe([f.x - 2, f.y + 10, z0], [f.x - 2, f.y + 10, z0 + 30], 5.5, mat.sewer, g);   // К1, канализация
    label(f.name || f.id, [f.x - 40, f.y, z0 + 85], g);
  }

  /* ---- мебель, оборудование, сантехника, шторы (interior3d.js, данные — data/) ---- */
  const inter = buildInterior();
  gi1 = inter.g1; gi2 = inter.g2; giCats = inter.cats; g1.add(gi1); g2.add(gi2);
  for (const l of inter.labels) label(l.text, l.pos, l.cat ? giCats[l.cat][l.floor === 2 ? 1 : 0] : (l.floor === 2 ? gi2 : gi1), l.cls || '');

  /* ---- соседнее помещение под залом ---- */
  const gb = box(W1+T, LEN2+T, -T, DEPTH2+T, 0, H1-SLAB-1, mat.ghost, ghost, { edges:false });
  gb.add(new THREE.LineSegments(new THREE.EdgesGeometry(gb.geometry), new THREE.LineBasicMaterial({ color:0x8c969c, transparent:true, opacity:.5 })));
  label('Соседнее помещение, не ваше', [(W1+LEN2)/2, DEPTH2/2, 170], ghost, 'soft');

  scene.add(bld);
  applyToggles();
  people.forEach(p => { p.visible = !fp.on; });
}

/* ---- точки обзора ---- */
const VIEWS = {
  overview: { pos:[LEN2*0.52, -700, 900],  tgt:[LEN2*0.48, DEPTH2/2, 250], floor2:true },
  top:      { pos:[LEN2/2, DEPTH2/2-16, 2300], tgt:[LEN2/2, DEPTH2/2, 300], floor2:true },
  top1:     { pos:[W1*0.58, DEPTH2*0.42, 1250], tgt:[W1*0.58, DEPTH2*0.47, 0], floor2:false },
  entry:    { pos:[VEST_CX, -VEST_D+11, 160], tgt:[VEST_CX+9, 320, 150], floor2:true },
  street:   { pos:[VEST_CX+40, FACADE_Y-430, 190], tgt:[VEST_CX, FACADE_Y, 250], floor2:true, cut:false },   // фасад не прятать: видна вывеска
  under:    { pos:[W1-40, Y_CUT-30, 150], tgt:[SW/2, (Y_CUT+back1(0))/2+10, 85], floor2:true },
  hall2:    { pos:[STORE_X-35, DEPTH2*0.42, H1+160], tgt:[(SW+RAIL_X)/2+5, DEPTH2*0.44, H1+105], floor2:true },
};
let tween = null;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function goTo(name, instant=false){
  const v = VIEWS[name]; if (!v) return;
  $('t-floor2').checked = v.floor2; $('t-cut').checked = v.cut !== false; applyToggles();
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === name));
  const to = { p:v3(v.pos), t:v3(v.tgt) };
  if (name === 'overview' && camera.aspect < 1.3) to.p.sub(to.t).multiplyScalar(Math.min(2.2, 1.3 / camera.aspect)).add(to.t);
  if (instant || reduceMotion) { camera.position.copy(to.p); controls.target.copy(to.t); controls.update(); tween = null; return; }
  tween = { from:{ p:camera.position.clone(), t:controls.target.clone() }, to, t0:performance.now(), dur:850 };
}
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { if (fp.on) exitFP(); goTo(b.dataset.view); }));
controls.addEventListener('start', () => { tween = null; });

function applyToggles(){
  if (!bld) return;
  g2.visible = $('t-floor2').checked;
  ghost.visible = $('t-ghost').checked;
  for (const c of CATS) for (const g of giCats[c.id] || []) g.visible = !hiddenCats.has(c.id);
  labelRenderer.domElement.style.display = $('t-labels').checked ? '' : 'none';
}
['t-floor2','t-ghost','t-labels'].forEach(id => $(id).addEventListener('change', applyToggles));

/* кнопки групп мебели и оборудования: показать / убрать (только на экране, до перезагрузки) */
function renderCats(){
  const box = $('cats');
  box.replaceChildren();
  const mk = (text, cls, fn, pressed) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.className = cls;
    if (pressed !== undefined) { b.setAttribute('aria-pressed', String(pressed)); b.classList.toggle('on', pressed); }
    b.addEventListener('click', fn); box.append(b); return b;
  };
  for (const c of CATS) mk(c.name, 'cat', () => { if (hiddenCats.has(c.id)) hiddenCats.delete(c.id); else hiddenCats.add(c.id); renderCats(); applyToggles(); }, !hiddenCats.has(c.id));
  mk('Показать всё', 'cat all', () => { hiddenCats.clear(); renderCats(); applyToggles(); });
  mk('Убрать всё', 'cat all', () => { CATS.forEach(c => hiddenCats.add(c.id)); renderCats(); applyToggles(); });
}
renderCats();

/* ---- срез: прячем части оболочки, чья наружная сторона смотрит на камеру ---- */
const tmp = new THREE.Vector3();
function updateCutaway(){
  const on = $('t-cut').checked;
  for (const o of shell) {
    const hide = on && tmp.copy(camera.position).sub(o.p).dot(o.n) > 0.02;
    o.mesh.visible = !hide;
    o.edges.material.opacity = hide ? 0.16 : 0.55;
  }
}

/* ---- рулетка ---- */
const measureG = new THREE.Group(); scene.add(measureG);
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let mPts = [], down = null;
const dotMat = new THREE.MeshBasicMaterial({ color:0x1d6c8a, depthTest:false });
const lineMat = new THREE.LineBasicMaterial({ color:0x1d6c8a, depthTest:false });
function clearMeasure(){
  measureG.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isCSS2DObject) o.element.remove(); });
  measureG.clear(); mPts = []; $('readout').hidden = true;
}
function isShown(o){ while (o) { if (!o.visible) return false; o = o.parent; } return true; }
function pick(e){
  const rect = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX-rect.left)/rect.width)*2-1, -((e.clientY-rect.top)/rect.height)*2+1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(measurables, false).find(h => isShown(h.object));
  if (!hit) return;
  if (mPts.length >= 2) clearMeasure();
  const p = hit.point.clone();
  mPts.push(p);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(.035, 16, 10), dotMat); dot.position.copy(p); dot.renderOrder = 10; measureG.add(dot);
  if (mPts.length === 2) {
    const [a,b] = mPts;
    const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]), lineMat); ln.renderOrder = 10; measureG.add(ln);
    const d = a.distanceTo(b)/S, dh = Math.abs(a.y-b.y)/S, dxy = Math.hypot(a.x-b.x, a.z-b.z)/S;
    const txt = `${Math.round(d)} см` + (dh > 5 ? ` · по полу ${Math.round(dxy)}, по высоте ${Math.round(dh)}` : '');
    const d1 = document.createElement('div'); d1.className = 'lbl3d meas'; d1.textContent = `${Math.round(d)} см`;
    const o = new CSS2DObject(d1); o.position.addVectors(a,b).multiplyScalar(.5); measureG.add(o);
    $('readout').textContent = 'Рулетка: ' + txt; $('readout').hidden = false;
  } else { $('readout').textContent = 'Рулетка: кликните вторую точку'; $('readout').hidden = false; }
}
renderer.domElement.addEventListener('pointerdown', e => { down = { x:e.clientX, y:e.clientY }; });
renderer.domElement.addEventListener('pointerup', e => {
  if (fp.on || !$('t-measure').checked || !down) return;
  if (Math.hypot(e.clientX-down.x, e.clientY-down.y) > 5) return;
  pick(e);
});
$('t-measure').addEventListener('change', e => {
  wrap.classList.toggle('measuring', e.target.checked);
  if (!e.target.checked) clearMeasure();
  else { $('readout').textContent = 'Рулетка: кликните первую точку'; $('readout').hidden = false; }
});

/* ---- прогулка от первого лица (где можно ходить — walk-zones.js) ---- */
const fp = { on:false, x:0, y:0, foot:0, footS:0, yaw:0, pitch:0, keys:new Set(), joy:{ x:0, y:0 }, drag:null, where:'' };
function teleport(name){
  const s = SPOTS[name] || SPOTS.entry;
  Object.assign(fp, { x:s.x, y:s.y, foot:s.foot, footS:s.foot, yaw:s.yaw, pitch:-0.06 });
}
function enterFP(spot = 'entry'){
  teleport(spot);
  if (fp.on) return;
  fp.on = true; tween = null; controls.enabled = false;
  $('t-floor2').checked = true; applyToggles();
  if ($('t-measure').checked) { $('t-measure').checked = false; wrap.classList.remove('measuring'); }
  clearMeasure();
  camera.fov = fpFov(); camera.updateProjectionMatrix();
  for (const o of shell) { o.mesh.visible = true; o.edges.material.opacity = .55; }
  people.forEach(p => { p.visible = false; });
  document.body.classList.add('walking'); setImmersive(true); showHelp();
  wrap.classList.add('fp'); $('fp-hud').hidden = false; $('v-walk').textContent = 'Выйти из прогулки';
  document.querySelectorAll('[data-view]').forEach(b => b.classList.remove('on'));
}
function exitFP(){
  showInfo(null);
  if (!fp.on) return;
  fp.on = false; fp.keys.clear(); fp.joy.x = fp.joy.y = 0; fp.drag = null;
  publishState(true);
  if (document.pointerLockElement) document.exitPointerLock();
  const f = new THREE.Vector3(); camera.getWorldDirection(f);
  controls.target.copy(camera.position).addScaledVector(f, 3);
  controls.enabled = true; camera.fov = 52; camera.updateProjectionMatrix();
  people.forEach(p => { p.visible = true; });
  document.body.classList.remove('walking'); setImmersive(false);
  wrap.classList.remove('fp'); $('fp-hud').hidden = true; $('v-walk').textContent = 'Пройтись внутри';
  goTo('overview');
}
/* карточка предмета: луч из центра экрана; ближайшая видимая поверхность — предмет с карточкой или стена */
const pickRay = new THREE.Raycaster(); pickRay.far = 7;
const pickC = new THREE.Vector2(0, 0);
let pickT = 0, pickInfo = null;
function showInfo(info){
  if (info === pickInfo) return;
  pickInfo = info;
  const el = $('fp-info');
  if (!info) { el.hidden = true; return; }
  el.replaceChildren();
  const h = document.createElement('b'); h.textContent = info.title; el.append(h);
  for (const [k, v] of info.rows) {
    const row = document.createElement('div'), a = document.createElement('span'), b = document.createElement('span');
    a.textContent = k; b.textContent = v; row.append(a, b); el.append(row);
  }
  el.hidden = false;
}
function updatePick(now){
  if (now - pickT < 150 || !bld) return; pickT = now;
  pickRay.setFromCamera(pickC, camera);
  let info = null;
  for (const h of pickRay.intersectObject(bld, true)) {
    if (h.object.isLine || h.object.isPoints) continue;                // рёбра и линии не считаем
    let vis = true, inf = null;
    for (let o = h.object; o; o = o.parent) { if (!o.visible) { vis = false; break; } if (!inf && o.userData.info) inf = o.userData.info; }
    if (!vis) continue;                                                // скрытые группы не мешают
    if (h.object.material && h.object.material.transparent && !inf) continue;   // сквозь стекло без карточки смотрим дальше
    info = inf; break;
  }
  showInfo(info);
}
function updateFP(dt){
  const has = c => fp.keys.has(c);
  const fwd = (has('KeyW') || has('ArrowUp') ? 1 : 0) - (has('KeyS') || has('ArrowDown') ? 1 : 0) - fp.joy.y;
  const str = (has('KeyD') ? 1 : 0) - (has('KeyA') ? 1 : 0) + fp.joy.x;
  fp.yaw += ((has('ArrowLeft') ? 1 : 0) - (has('ArrowRight') ? 1 : 0)) * 1.9 * dt;
  const len = Math.hypot(fwd, str);
  if (len > 0.02) {
    const run = has('ShiftLeft') || has('ShiftRight') || Math.hypot(fp.joy.x, fp.joy.y) > 0.92;
    const n = Math.max(1, len), sp = (run ? 270 : 150) * dt;
    const sy = Math.sin(fp.yaw), cy = Math.cos(fp.yaw);
    tryMove(fp, (-sy * fwd + cy * str) / n * sp, (cy * fwd + sy * str) / n * sp);
  }
  fp.footS += (fp.foot - fp.footS) * (1 - Math.exp(-dt * 12));
  camera.position.set(fp.x * S, (fp.footS + EYE) * S, -fp.y * S);
  camera.rotation.set(fp.pitch, fp.yaw, 0, 'YXZ');
  const where = fp.footS < 40 ? '1 этаж' : fp.footS > H1 - 35 ? '2 этаж' : 'Лестница';
  if (where !== fp.where) { fp.where = where; $('fp-where').textContent = where; }
}
function setImmersive(on){
  document.body.classList.toggle('immersive', on);
  requestAnimationFrame(resize);
}
let helpT = 0;
function showHelp(){
  const h = document.querySelector('.fp-help');
  h.classList.remove('fade'); clearTimeout(helpT);
  helpT = setTimeout(() => h.classList.add('fade'), 7000);
}
$('ov-full').addEventListener('click', () => setImmersive(true));
$('ov-close').addEventListener('click', () => setImmersive(false));
$('ov-walk').addEventListener('click', () => startWalk('entry'));
const MOVE_KEYS = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
window.addEventListener('keydown', e => {
  if (e.code === 'Escape' && !fp.on && document.body.classList.contains('immersive')) { setImmersive(false); return; }
  if (!fp.on || !MOVE_KEYS.has(e.code)) return;
  const t = e.target;
  if (t && ((t.tagName === 'INPUT' && t.type !== 'checkbox') || t.tagName === 'TEXTAREA')) return;
  fp.keys.add(e.code); e.preventDefault();
});
window.addEventListener('keyup', e => fp.keys.delete(e.code));
window.addEventListener('blur', () => fp.keys.clear());
const cvs = renderer.domElement;
function look(dx, dy, k){ fp.yaw -= dx * k; fp.pitch = Math.min(1.35, Math.max(-1.35, fp.pitch - dy * k)); }
cvs.addEventListener('pointerdown', e => {
  if (!fp.on || document.pointerLockElement === cvs) return;
  fp.drag = { id:e.pointerId, x:e.clientX, y:e.clientY, sx:e.clientX, sy:e.clientY, touch:e.pointerType !== 'mouse' };
  try { cvs.setPointerCapture(e.pointerId); } catch (err) {}
});
cvs.addEventListener('pointermove', e => {
  const d = fp.drag; if (!fp.on || !d || e.pointerId !== d.id) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
  look(dx, dy, d.touch ? 0.005 : 0.0045);
});
cvs.addEventListener('pointerup', e => {
  const d = fp.drag; if (!fp.on || !d || e.pointerId !== d.id) return;
  fp.drag = null;
  if (!d.touch && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) {
    try { const p = cvs.requestPointerLock(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (err) {}
  }
});
cvs.addEventListener('pointercancel', () => { fp.drag = null; });
document.addEventListener('mousemove', e => { if (fp.on && document.pointerLockElement === cvs) look(e.movementX, e.movementY, 0.0024); });
const joy = $('fp-joy'), knob = joy.querySelector('.fp-knob');
let joyId = null;
function joyMove(e){
  const r = joy.getBoundingClientRect(), R0 = r.width / 2 - 12;
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const m = Math.hypot(dx, dy); if (m > R0) { dx *= R0 / m; dy *= R0 / m; }
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  fp.joy.x = dx / R0; fp.joy.y = dy / R0;
}
joy.addEventListener('pointerdown', e => { joyId = e.pointerId; try { joy.setPointerCapture(e.pointerId); } catch (err) {} joyMove(e); e.preventDefault(); });
joy.addEventListener('pointermove', e => { if (e.pointerId === joyId) joyMove(e); });
const joyEnd = e => { if (e.pointerId !== joyId) return; joyId = null; fp.joy.x = fp.joy.y = 0; knob.style.transform = ''; };
joy.addEventListener('pointerup', joyEnd);
joy.addEventListener('pointercancel', joyEnd);
document.querySelectorAll('[data-spot]').forEach(b => b.addEventListener('click', () => enterFP(b.dataset.spot)));
$('fp-exit').addEventListener('click', exitFP);
$('v-walk').addEventListener('click', () => { if (fp.on) exitFP(); else startWalk('entry'); });

/* ---- совместная прогулка через публичный MQTT-ретранслятор ----
   Каждая открытая страница публикует номер (или имя), цвет и место в модели; остальные рисуют персонажей.
   IP-адреса не показываются и не собираются. ROOM — своя для каждой папки помещения. */
const ROOM = 'dzh-3dplan/pushkinskaya/v1';
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const MQTT_URL = 'https://cdn.jsdelivr.net/npm/mqtt@5.15.1/dist/mqtt.esm.js';
const me = { id: Math.random().toString(36).slice(2, 10), name: String(1000 + Math.floor(Math.random() * 9000)) };
me.hue = [...me.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 360, 7);
me.color = `hsl(${me.hue}, 70%, 50%)`;
try { localStorage.removeItem('kofe-name'); localStorage.removeItem('kofe-plan-params-v1'); } catch (e) {}
const TOPIC = `${ROOM}/p/${me.id}`;
const clients = [];
let netState = 'connecting';
const others = new Map();
const othersG = new THREE.Group(); scene.add(othersG);
const visorMat = new THREE.MeshStandardMaterial({ color:0x1b2329, roughness:.3, metalness:.4 });
const clampN = (v, a, b) => Math.min(b, Math.max(a, (typeof v === 'number' && Number.isFinite(v)) ? v : 0));

function setOnline(){
  const all = [...others.values()], walkers = all.filter(o => o.walking).length;
  const on = netState === 'on';
  const txt = on ? `На сайте: ${all.length + 1}` + (walkers ? ` · гуляют: ${walkers}` : '') : (netState === 'off' ? 'Без связи с другими' : 'Связь…');
  for (const id of ['online-a', 'online-b']) { const el = $(id); el.classList.toggle('off', !on); el.querySelector('.txt').textContent = txt; }
}
function updateNet(){ netState = clients.some(c => c.connected) ? 'on' : (netState === 'connecting' ? 'connecting' : 'off'); setOnline(); }
async function startPresence(){
  let connect = null;
  try { const mod = await import(MQTT_URL); const api = mod.default || mod; connect = api.connect || (api.default && api.default.connect); } catch (e) {}
  if (!connect) { netState = 'off'; setOnline(); return; }
  BROKERS.forEach((url, i) => {
    try {
      const c = connect(url, { clientId:`kofe_${me.id}_${i}`, clean:true, keepalive:30, connectTimeout:8000, reconnectPeriod:6000,
        will:{ topic:TOPIC, payload:JSON.stringify({ id:me.id, leave:1 }), qos:0, retain:false } });
      c.on('connect', () => { c.subscribe(`${ROOM}/p/+`, { qos:0 }); netState = 'on'; setOnline(); publishState(true); });
      c.on('message', (topic, buf) => onPresence(buf));
      c.on('error', () => {});
      c.on('offline', updateNet);
      c.on('close', updateNet);
      clients.push(c);
    } catch (e) {}
  });
  setTimeout(() => { if (!clients.some(c => c.connected)) { netState = 'off'; setOnline(); } }, 12000);
}
function makeOther(id){
  const m = new THREE.MeshStandardMaterial({ color:0x888888, roughness:.6 });
  const g = new THREE.Group(), inner = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.12, 1.0, 4, 14), m); body.scale.set(1, 1, .7); body.position.y = .8;   // узкая фигура
  const head = new THREE.Mesh(new THREE.SphereGeometry(.1, 20, 14), m); head.position.y = 1.58;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(.13, .04, .03), visorMat); visor.position.set(0, 1.61, -.088);
  inner.add(body, head, visor); g.add(inner);
  const el = document.createElement('div'); el.className = 'lbl3d who';
  const dot = document.createElement('span'); dot.className = 'wdot';
  const nameEl = document.createElement('span');
  el.append(dot, nameEl);
  const lab = new CSS2DObject(el); lab.position.y = 1.98; g.add(lab);
  g.visible = false; othersG.add(g);
  return { id, g, inner, mat:m, el, dot, nameEl, name:'', hue:-1, walking:false, last:0, tgt:null, cur:null, phase:0 };
}
function dropOther(id){
  const o = others.get(id); if (!o) return;
  othersG.remove(o.g);
  o.g.traverse(x => { if (x.geometry) x.geometry.dispose(); });
  o.mat.dispose(); o.el.remove();
  others.delete(id); setOnline();
}
function onPresence(buf){
  let m;
  try { if (!buf || buf.length > 600) return; m = JSON.parse(typeof buf === 'string' ? buf : new TextDecoder().decode(buf)); } catch (e) { return; }
  if (!m || typeof m.id !== 'string' || m.id === me.id || m.id.length > 16) return;
  if (m.leave) { dropOther(m.id); return; }
  let o = others.get(m.id), fresh = false;
  if (!o) { if (others.size >= 30) return; o = makeOther(m.id); others.set(m.id, o); fresh = true; }
  o.last = performance.now();
  const wasWalking = o.walking; o.walking = !!m.w;
  const name = (typeof m.n === 'string' ? m.n : '').trim().slice(0, 24) || 'Гость';
  if (name !== o.name) { o.name = name; o.nameEl.textContent = name; }
  const hue = Math.round(clampN(m.h, 0, 359));
  if (hue !== o.hue) { o.hue = hue; o.mat.color.set(`hsl(${hue}, 70%, 50%)`); o.dot.style.background = `hsl(${hue}, 70%, 50%)`; }
  o.tgt = { x:clampN(m.x, -200, LEN2+200), y:clampN(m.y, -200, DEPTH2+200), f:clampN(m.f, 0, H1+50), yaw:clampN(m.a, -1e4, 1e4) };
  if (!o.cur || !wasWalking) o.cur = { ...o.tgt };
  if (fresh || wasWalking !== o.walking) setOnline();
}
function tickOthers(dt){
  const now = performance.now(), k = 1 - Math.exp(-dt * 10);
  for (const [id, o] of others) {
    if (now - o.last > 7000) { dropOther(id); continue; }
    if (!o.cur) continue;
    const dx = o.tgt.x - o.cur.x, dy = o.tgt.y - o.cur.y;
    o.cur.x += dx * k; o.cur.y += dy * k; o.cur.f += (o.tgt.f - o.cur.f) * k;
    const da = Math.atan2(Math.sin(o.tgt.yaw - o.cur.yaw), Math.cos(o.tgt.yaw - o.cur.yaw)); o.cur.yaw += da * k;
    const moving = Math.hypot(dx, dy) > 2;
    o.phase += moving ? dt * 9 : 0;
    o.g.position.set(o.cur.x * S, o.cur.f * S, -o.cur.y * S);
    o.g.rotation.y = o.cur.yaw;
    o.inner.position.y = moving ? Math.abs(Math.sin(o.phase)) * .035 : 0;
    o.g.visible = o.walking && (g2.visible || o.cur.f < H1 - 65);
  }
}
let lastPub = 0, lastSent = null;
function publishState(force){
  if (!clients.some(c => c.connected)) return;
  const now = performance.now(), w = fp.on ? 1 : 0;
  const st = w ? { x:Math.round(fp.x), y:Math.round(fp.y), f:Math.round(fp.footS), a:Math.round(fp.yaw * 100) / 100 } : { x:0, y:0, f:0, a:0 };
  const changed = !lastSent || w !== lastSent.w || Math.abs(st.x - lastSent.x) > 2 || Math.abs(st.y - lastSent.y) > 2 || Math.abs(st.f - lastSent.f) > 2 || Math.abs(st.a - lastSent.a) > 0.04;
  if (!force && !(changed && now - lastPub > 120) && now - lastPub < 2500) return;
  const msg = JSON.stringify({ id:me.id, n:me.name, h:me.hue, w, ...st });
  for (const c of clients) if (c.connected) c.publish(TOPIC, msg, { qos:0, retain:false });
  lastPub = now; lastSent = { w, ...st };
}
window.addEventListener('pagehide', () => {
  const msg = JSON.stringify({ id:me.id, leave:1 });
  for (const c of clients) if (c.connected) c.publish(TOPIC, msg, { qos:0, retain:false });
});

/* Перед первой прогулкой окошко предлагает случайный номер: «Войти» или своё имя. Ничего не сохраняется. */
let named = false, afterName = null;
function updateMe(){ $('fp-me-name').textContent = `Вы: ${me.name}`; $('fp-me-dot').style.background = me.color; }
function askName(then){
  afterName = then || null;
  if (document.pointerLockElement) document.exitPointerLock();
  const inp = $('name-input');
  inp.value = me.name; $('name-dlg').hidden = false;
  if (!COARSE) setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) {} }, 30);
}
function startWalk(spot){ if (!named) askName(() => enterFP(spot)); else enterFP(spot); }
$('name-form').addEventListener('submit', e => {
  e.preventDefault();
  me.name = $('name-input').value.trim().slice(0, 24) || me.name;
  named = true; $('name-dlg').hidden = true; updateMe(); publishState(true);
  const f = afterName; afterName = null; if (f) f();
});
$('name-cancel').addEventListener('click', () => { $('name-dlg').hidden = true; afterName = null; });
$('fp-me').addEventListener('click', () => askName(null));

/* ---- размер и цикл отрисовки ---- */
function resize(){
  const w = wrap.clientWidth, h = wrap.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h); labelRenderer.setSize(w, h);
  camera.aspect = w/h;
  if (fp.on) camera.fov = fpFov();
  camera.updateProjectionMatrix();
}
function fpFov(){ return camera.aspect < 1 ? 88 : 72; }
new ResizeObserver(resize).observe(wrap);
let lastT = performance.now();
renderer.setAnimationLoop(now => {
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
  tickOthers(dt); publishState(false);
  if ($('view-model').hidden) return;
  if (fp.on) { updateFP(dt); updatePick(now); }
  else {
    if (tween) {
      const k = Math.min(1, (now - tween.t0)/tween.dur), e = k < .5 ? 2*k*k : 1 - Math.pow(-2*k+2, 2)/2;
      camera.position.lerpVectors(tween.from.p, tween.to.p, e);
      controls.target.lerpVectors(tween.from.t, tween.to.t, e);
      if (k >= 1) tween = null;
    }
    controls.update();
    updateCutaway();
  }
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
});

/* ================= чертежи ================= */
function renderPlans(){
  $('svg-plan1').innerHTML = planF1();
  $('svg-plan2').innerHTML = planF2();
  $('svg-secA').innerHTML = sectionA();
  $('svg-secB').innerHTML = sectionB();
  $('svg-bar').innerHTML = planBar();
  $('svg-bar-front').innerHTML = elevGuest();
  $('cap-h2').textContent = `отметка +${H1} · сетка 1 м`;
}

/* строка «Безопасность» в списках под схемами — из data/bezopasnost.js; все места там — оценка эскиза */
function idList(a){                       // ВН3, ВН4, ВН5 → «ВН3–ВН5»; иначе через запятую
  const k = a.map(x => x.id), pre = s => s.replace(/\d+$/, ''), num = s => Number((s.match(/\d+$/) || [])[0]);
  const run = k.length > 2 && k.every((s, i) => pre(s) === pre(k[0]) && (!i || num(s) === num(k[i - 1]) + 1));
  return run ? `${k[0]}–${k.at(-1)}` : k.join(', ');
}
function safetyRow(floor, title){
  const on = a => a.filter(x => x.floor === floor), w = (a, one, many) => a.length ? `${a.length > 1 ? many : one} ${idList(a)}` : '';
  const cams = on(CAMERAS), det = on(DETECTORS);
  const parts = [cams.length && `${w(cams, 'видеокамера', 'видеокамеры')} по Wi-Fi, к каждой только розетка`,
    det.length && `${w(det, 'датчик дыма', 'датчики дыма')} на батарейках, без проводов`,
    w(on(EXTINGUISHERS), 'огнетушитель', 'огнетушители'), w(on(FIRST_AID), 'аптечка', 'аптечки'),
    ...on(EVAC_PLANS).map(p => `план эвакуации ${p.id} ${p.place}`)].filter(Boolean);
  return parts.length ? `<li><b>${title}</b> — ${parts.join('; ')} <span class="est">места примерные</span></li>` : '';
}

/* строка «Вентиляция» в списках под схемами — из data/ventilyaciya.js (решения владельца 04.12.2026); трасса, расходы
   и места — оценка эскиза. На 2 этаже — решётки, вентилятор и выход в отверстия фасада, на 1 этаже — ветка бара. */
function ventRow(floor){
  const sys = V_SYS[0]; if (!sys) return '';
  const gr = V_GRILLES.filter(g => g.floor === floor), sum = gr.reduce((a, g) => a + g.flow, 0), fan = V_FANS.find(f => f.id === sys.fan);
  const est = t => ` <span class="est">${t}</span>`, low = t => t ? t[0].toLowerCase() + t.slice(1) : '';
  if (floor === 2) return `<li><b>Вентиляция ${sys.mark}</b> — ${low(sys.name)}; одна общая вытяжка (решение владельца). `
    + `На 2 этаже решётки ${idList(gr)} (${sum} м³/ч); вентилятор ${fan ? fan.id : sys.fan} у фасада между перилами и круглым окном; `
    + `выход — в два существующих отверстия в фасаде ${idList(V_OUTLETS.filter(o => sys.outlets.includes(o.id)))}`
    + `${est('трасса и расходы — оценка; места и диаметр отверстий — замерить')}</li>`
    + `<li><b>Кондиционирование</b> — ${V_AC.note.replace(/^кондиционирование\s*—\s*/i, '')}</li>`;
  if (!gr.length) return '';
  const where = gr.map(g => `${g.id} ${g.place.replace(/^бар,\s*под верхним маршем\s*/, '')}`).join(', ');
  return `<li><b>Вентиляция ${sys.mark}</b> — решётки под верхним маршем: ${where} (${sum} м³/ч). Воздуховод выходит из-под марша, `
    + `идёт над телевизорами-меню по краю перекрытия и стояком в углу второго света над входом поднимается на 2 этаж к вентилятору `
    + `${fan ? fan.id : sys.fan}${est('трасса — оценка')}</li>`;
}

/* список под планом 2 этажа: мебель одинаковых моделей вместе, затем перепланировка и санузел */
function renderF2List(){
  const est = t => ` <span class="est">${t}</span>`, groups = new Map();
  for (const f of FURNITURE) if (f.floor === 2) {
    const key = f.model || `${f.name} ${f.w}×${f.d}`, g = groups.get(key) || { f, n: 0 };
    g.n++; groups.set(key, g);
  }
  const title = f => f.model && f.model.startsWith(f.name) ? `<b>${f.model}</b>` : `<b>${f.name}</b>${f.model ? ` — ${f.model}` : ''}`;
  const rows = [...groups.values()].map(({ f, n }) =>
    `<li>${title(f)}, ${f.w} × ${f.d}${f.h ? ` × ${f.h}` : ''}${n > 1 ? ` · ${n} шт.` : ''}`
    + `${f.type === 'shelf' || !f.model && f.type !== 'shelf' ? est(f.type === 'shelf' ? 'оценка' : 'модель не выбрана') : ''}</li>`);
  for (const e of EQUIPMENT) if (e.floor === 2 && e.d) rows.push(`<li><b>${e.name}</b> ${e.note || ''} — ${e.w} × ${e.d}${est('размер примерный')}</li>`);
  rows.push(`<li><b>Подушка в круглом окне</b> — чтобы сидеть на окне</li>`);
  for (const p of PARTITIONS) if (p.floor === 2) rows.push(`<li><b>Новая стена</b> закрывает проход у склада — там будет ${p.room}: унитаз у ввода канализации, раковина у входа. ${p.entry ? p.entry[0].toUpperCase() + p.entry.slice(1) : 'Вход — уточнить'}</li>`);
  for (const d of NEW_DOORS) if (d.floor === 2) rows.push(`<li><b>Новая дверь в склад</b> из зала — ${d.width}</li>`);
  rows.push(`<li><b>Диваны и кресла у задней стены</b> — в 10 см от неё: за ними трасса воды и канализации</li>`);
  rows.push(safetyRow(2, 'Безопасность'));
  rows.push(ventRow(2));
  $('f2-list').innerHTML = rows.join('');
}

/* список оборудования под схемой бара — из data/oborudovanie.js и data/mebel.js */
function renderBarList(){
  const dec = v => String(Math.round(v * 10) / 10).replace('.', ',');
  const rows = BAR_ITEMS.map(i => `<li><b>${i.id}</b> ${i.name}${i.model ? ` ${i.model}` : ''} — ${dec(i.length)} × ${dec(i.depth)}, высота ${dec(i.h)}`
    + `${i.note ? `. ${i.note[0].toUpperCase()}${i.note.slice(1)}` : ''}${i.model ? '' : ' <span class="est">модель не выбрана</span>'}</li>`);
  rows.push(BAR_GAP >= 0
    ? `<li><b>Зазор</b> до правой стены — ${dec(BAR_GAP)}</li>`
    : `<li><b>Не помещается:</b> оборудование ${dec(BAR_LEN)}, а стена ${dec(BAR_LEN + BAR_GAP)} — лишние ${dec(-BAR_GAP)} <span class="est">решить</span></li>`);
  const g = GUEST, v = g.vit, est = t => ` <span class="est">${t}</span>`;
  rows.push(`<li><b>Проход бариста</b> — ${g.aisle} от холодильных столов до стойки, за витриной ${dec(g.vitAisle)}</li>`);
  rows.push(`<li><b>Гостевой бар</b> — ${g.length} от правой стены. ${g.top.finish[0].toUpperCase()}${g.top.finish.slice(1)}, глубина ${g.top.depth}; ${g.body.finish}, глубина ${g.body.depth}. Высота ${g.height}${est('оценка')}</li>`);
  rows.push(`<li><b>Витрина</b> ${v.model}, встраиваемая — ${dec(v.length)} × ${dec(v.depth)}, высота ${v.h}${est('уточняется')}</li>`);
  rows.push(`<li><b>На столешнице</b> справа налево: ${g.zones.map(z => z.name.toLowerCase()).join(', ')}${est('места примерные')}</li>`);
  for (const t of TABLES1) rows.push(`<li><b>${t.id}</b> ${t.name} — ${t.w} × ${t.d}, высота ${t.h}${t.note ? `. ${t.note[0].toUpperCase()}${t.note.slice(1)}` : ''}</li>`);
  for (const c of TOP_ITEMS) {
    const on = c.support ? (c.support.name || '').toLowerCase() : '?';
    const conn = [c.power ? `${dec(c.power)} кВт${c.voltage === 380 ? ', 380 В' : ''}` : '', c.water ? 'вода' : '', c.drain ? 'слив' : ''].filter(Boolean).join(', ');
    rows.push(`<li><b>${c.id}</b> ${c.name} — на ${c.on} (${on}), ${c.w} × ${c.d}${conn ? ` · ${conn}` : ''}</li>`);
  }
  rows.push(`<li><b>Итого техника бара:</b> ${dec(LOAD1.kw)} кВт${LOAD1.v380.length ? `, 380 В — ${LOAD1.v380.join(', ').toLowerCase()}` : ''}; воды — ${LOAD1.water} точек, слива — ${LOAD1.drain}${est('сверить с выделенной мощностью')}</li>`);
  const sc = g.screen;
  rows.push(`<li><b>LED-экран</b> на фасаде под кассой — ${sc.cols}×${sc.rows} модуля ${sc.module.w}×${sc.module.h}, всего ${sc.w}×${sc.h}${est('положение примерное')}</li>`);
  if (g.passLeft < 60) rows.push(`<li><b>Проход за стойку</b> слева, между стойкой и лестницей, — всего ${cm(g.passLeft)}${est('решить')}</li>`);
  rows.push(safetyRow(1, 'Безопасность на 1 этаже'));
  rows.push(ventRow(1));
  $('bar-list').innerHTML = rows.join('');
}

/* ================= ползунки оценок ================= */
const PARAMS = ['ceil','slope','winD','winX','winC'];
function syncInputs(){ for (const k of PARAMS) { $('p-'+k).value = P[k]; $('o-'+k).textContent = P[k]; } }
let raf = 0;
function scheduleRebuild(){ cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { buildScene(); renderPlans(); }); }
for (const k of PARAMS) $('p-'+k).addEventListener('input', e => { P[k] = Number(e.target.value); clampP(); syncInputs(); scheduleRebuild(); });
$('p-reset').addEventListener('click', () => { Object.assign(P, DEFAULTS); clampP(); syncInputs(); scheduleRebuild(); });
$('p-winX').max = String(Math.round(STORE_X - RAIL_X - 50));

/* ================= вкладки ================= */
const TABS = ['model','plan-1','bar','plan-2','sections'];
function showTab(id){
  const walk = id === 'walk';
  if (!TABS.includes(id)) id = 'model';
  for (const t of TABS) { $('view-'+t).hidden = t !== id; $('tab-'+t).setAttribute('aria-selected', String(t === id)); }
  if (id === 'model') requestAnimationFrame(resize);
  if (walk) startWalk('entry'); else if (id !== 'model') exitFP();
}
document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => {
  if (location.hash.slice(1) === b.dataset.tab) showTab(b.dataset.tab); else location.hash = b.dataset.tab;
}));
window.addEventListener('hashchange', () => showTab(location.hash.slice(1)));

renderFacts();
syncInputs();
buildScene();
renderPlans();
renderBarList();
renderF2List();
resize();
goTo('overview', true);
updateMe();
showTab(location.hash.slice(1));
startPresence();
