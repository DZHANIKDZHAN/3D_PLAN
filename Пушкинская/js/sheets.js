/* Чертежи для альбома документов (docs/): электрика ЭО и ЭМ, однолинейная схема щита, вода и канализация,
   развёртки задней стены бара, правой стены 1 этажа и стен 2 этажа, гостевой бар и мебель для мебельщиков,
   расстановка мебели 2 этажа, вывеска и узел фрамуги, знаки условных обозначений.
   Всё строится из data/ через geometry.js, bar.js и engineering.js. Без 3D — можно звать из тестов.
   Обозначения на планах — по ГОСТ 21.210-2014, на схеме — по ГОСТ 2.702/2.755 (эскиз, расшифровка в легенде). */
import { W1, L1, T, F1, back1, SW, RAIL_X, FLIGHT_Y, LEN2, DEPTH2, H1, BACK_W, U_LOW, U_HIGH, LAND_Z, STAIR_T,
  slabPoly, buildSpec, cm, VEST_X0, VEST_X1, VEST_D, D, STORE_X, DOOR_U0, DOOR_U1, TRANSOM, ENTRY_H, FRAME, FACADE_Y,
  SLAB, W2, P, winXabs, BEAMS, STORE_BEAMS, BEAM_Z, STORE_T, STORE_Y, back2, WIND_Y, WIND_N, STR_N, D1S, R as RISE, LOW_N, LOW_L, UP_N, D2, RAIL_H } from './geometry.js';
import { r1, polyS, plineS, lineS, rectS, textS, dimS, gridS, wallPolys, stairS, svgDoc, dec, barS, hall2S, engS, wrapWords, lightsS, lightSym, equip1S } from './plans.js';
import { BAR_ITEMS, GUEST, TOP_ITEMS } from './bar.js';
import { SOCKETS, SWITCHES, GROUPS, PHASES, TOTAL, PANEL, LIGHT_TREE, LIGHT_IDS, CABLES, laneOf, edgeKeyOf, lineOfLight, supply, wiring, LIGHTS as LIGHTS_ALL } from './engineering.js';
import { lines as ELEC_LINES } from '../data/elektrika.js';
import { pipes as PIPES, fixtures as FIXTURES } from '../data/santehnika.js';
import { equipment as EQUIPMENT } from '../data/oborudovanie.js';
import { models as MODELS, furniture as FURNITURE } from '../data/mebel.js';
import { partitions as PARTITIONS, newDoors as NEW_DOORS, curtains as CURTAINS } from '../data/otdelka.js';

const hz = z => `${z >= 0 ? '+' : '−'}${(Math.abs(z) / 100).toFixed(3).replace('.', ',')}`;
const n2 = v => String(Math.round(v * 100) / 100).replace('.', ',');

/* ---------- условные знаки ---------- */
/* Розетка штепсельная с защитным контактом (ГОСТ 21.210): полукруг диаметром к стене, от дуги — отвод
   с поперечной чертой (защитный контакт). Влагозащищённая — залитый полукруг. Блок в мебели — круг. */
export function sockSym(x, y, nrm, r, s){
  const cls = s.kind === 'power' ? 'skP' : s.ip44 ? 'skW' : 'sk';
  if (!nrm) {
    return `<circle class="${cls}" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(r * .75)}"/>` +
      lineS(x - r * .5, y, x + r * .5, y, 'skL') + lineS(x, y - r * .5, x, y + r * .5, 'skL');
  }
  const [nx, ny] = nrm, tx = -ny, ty = nx;
  const a = [x + tx * r, y + ty * r], b = [x - tx * r, y - ty * r];
  const ds = [b[0] - a[0], -(b[1] - a[1])], ns = [nx, -ny];          // в экранных координатах
  const sweep = ns[0] * ds[1] + ns[1] * -ds[0] > 0 ? 1 : 0;
  let o = `<path class="${cls}" d="M${r1(a[0])} ${r1(-a[1])} A${r1(r)} ${r1(r)} 0 0 ${sweep} ${r1(b[0])} ${r1(-b[1])} Z"/>`;
  const e = [x + nx * r * 1.75, y + ny * r * 1.75];
  o += lineS(x + nx * r, y + ny * r, e[0], e[1], 'skL') + lineS(e[0] + tx * r * .55, e[1] + ty * r * .55, e[0] - tx * r * .55, e[1] - ty * r * .55, 'skL');
  if (s.kind === 'power') o += lineS(x + nx * r * .3 + tx * r * .5, y + ny * r * .3 + ty * r * .5, x + nx * r * .3 - tx * r * .5, y + ny * r * .3 - ty * r * .5, 'skL');
  return o;
}
/* Выключатель (ГОСТ 21.210): кружок с отводом, на отводе черточки по числу клавиш */
export function switchSym(x, y, r, keys = 1){
  const ang = Math.PI / 4, ex = x + Math.cos(ang) * r * 2.2, ey = y + Math.sin(ang) * r * 2.2;
  let o = `<circle class="sw" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(r * .55)}"/>` + lineS(x + Math.cos(ang) * r * .55, y + Math.sin(ang) * r * .55, ex, ey, 'skL');
  for (let k = 0; k < Math.min(keys, 3); k++) {
    const px = ex - Math.cos(ang) * k * r * .45, py = ey - Math.sin(ang) * k * r * .45;
    o += lineS(px, py, px + Math.cos(ang + Math.PI / 2) * r * .6, py + Math.sin(ang + Math.PI / 2) * r * .6, 'skL');
  }
  return o;
}
/* Шкаф (щит) распределительный (ГОСТ 21.210, табл. 4, п. 5): залитый прямоугольник со светлой полосой
   вдоль длинной стороны, противоположной стене */
export function panelSym(x0, y0, x1, y1){
  const w = x1 - x0, h = y1 - y0, band = Math.min(w, h) * .28;
  return rectS(x0, y0, x1, y1, 'pnlF') + (w < h ? rectS(x1 - band - .5, y0 + .5, x1 - .5, y1 - .5, 'pnl') : rectS(x0 + .5, y1 - band - .5, x1 - .5, y1 - .5, 'pnl'));
}
/* Подъём (up) или опуск проводки (ГОСТ 21.210, табл. 3, п. 3.1–3.2): точка со стрелкой */
const dropS = (x, y, r, up = false) => {
  const L = r * 1.1, a = [x + L * .7, y + L * .7], tip = up ? a : [x, y], base = up ? [x, y] : a;
  const ux = (tip[0] - base[0]) / L, uy = (tip[1] - base[1]) / L, h = r * .35;
  return `<circle class="drop" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(r * .22)}"/>` + lineS(base[0], base[1], tip[0], tip[1], 'skL') +
    polyS([tip, [tip[0] - ux * h - uy * h * .6, tip[1] - uy * h + ux * h * .6], [tip[0] - ux * h + uy * h * .6, tip[1] - uy * h - ux * h * .6]], 'drop');
};

/* сторона стены, у которой стоит розетка: нормаль внутрь помещения */
function wallNormal(s){
  if (s.mount && s.mount !== 'wall') return null;
  const backY = s.floor === 1 ? back1(s.x) : DEPTH2;
  if (s.y >= backY - 6) return [0, -1];
  if (s.y <= 6) return [0, 1];
  if (s.x <= 6) return [1, 0];
  if (s.floor === 1 ? s.x >= W1 - 6 : s.x >= LEN2 - 6) return [-1, 0];
  return null;
}
/* розетки этажа с подписями «номер·гнёзд», группа и высота. Близкие подписи разводятся по рядам. */
function socketsS(floor, fs){
  const r = fs * .5, list = SOCKETS.filter(s => s.floor === floor).map(s => ({ s, n: wallNormal(s) }));
  const lvl = new Map(), sides = {};
  for (const it of list) { const k = it.n ? it.n.join(',') : 'free'; (sides[k] ||= []).push(it); }
  for (const [k, arr] of Object.entries(sides)) {
    const along = k === '0,-1' || k === '0,1' ? (it => it.s.x) : (it => it.s.y);
    arr.sort((a, b) => along(a) - along(b));
    let prev = -1e9, l = 0;
    for (const it of arr) { l = along(it) - prev < fs * 4.4 ? (l + 1) % 3 : 0; lvl.set(it.s.id, l); prev = along(it); }   // подписи соседних розеток — на разных уровнях
  }
  let o = '';
  for (const { s, n } of list) {
    o += sockSym(s.x, s.y, n, r, s);
    const L = lvl.get(s.id) || 0, f = fs * .52;
    const g = GROUPS.find(q => q.id === s.group);
    const t1 = `${s.id}·${s.n || 1}${s.usb ? '+USB' : ''}`, t2 = `${g ? g.id : ''} ${hz(s.z)}${s.ip44 ? ' IP44' : ''}${s.mount === 'outside' ? ' IP65' : ''}${s.kind === 'power' ? ' 32 А' : ''}`;
    if (!n) { o += textS(s.x + r * 1.1, s.y + f * .55, t1, 'skT', f, { anchor: 'start' }) + textS(s.x + r * 1.1, s.y - f * .55, t2, 'skH', f * .85, { anchor: 'start' }); continue; }
    const d = r * 2.3 + bundleMax(floor) * LANE(fs) + L * f * 2.3, cx = s.x + n[0] * d, cy = s.y + n[1] * d;
    if (L) o += lineS(s.x + n[0] * r * 1.9, s.y + n[1] * r * 1.9, cx - n[0] * f * .9, cy - n[1] * f * .9, 'skLead');
    const anchor = n[0] > 0 ? 'start' : n[0] < 0 ? 'end' : 'middle';
    const dy = n[1] < 0 ? -1 : 1;
    if (n[1]) o += textS(cx, cy, t1, 'skT', f, { anchor }) + textS(cx, cy + dy * f, t2, 'skH', f * .85, { anchor });
    else o += textS(cx, cy + f * .5, t1, 'skT', f, { anchor }) + textS(cx, cy - f * .5, t2, 'skH', f * .85, { anchor });
  }
  return o;
}
function switchesS(floor, fs){
  let o = '';
  for (const s of SWITCHES) if (s.floor === floor) {
    const right = s.x < 20;                       // у левой стены подпись ставится справа
    o += switchSym(s.x, s.y, fs * .5, s.keys) + textS(s.x + (right ? fs * 1.6 : -fs * .7), s.y - fs * .2, `${s.id} · ${s.keys} кл. ${hz(s.z)}`, 'skT', fs * .5, { anchor: right ? 'start' : 'end' });
  }
  return o;
}
/* трассы: открытая прокладка (ГОСТ 21.210, табл. 3, п. 2.1) — линия с Z-образными засечками;
   «на изоляторах» поясняется надписью в условных обозначениях; спуски к розеткам — знак опуска */
/* кабели групп: каждая группа — своя линия; на общем участке — параллельные линии (ГОСТ 21.210, табл. 3,
   п. 2.2), над пучком — номера групп. Ряд 0 — у стены, следующие — к середине помещения. */
const LANE = fs => fs * .22;                                       // шаг параллельных линий кабелей на плане
const bundleMax = floor => Math.max(1, ...CABLES.flatMap(c => c.paths.flatMap(p => p.slice(1).map((b, i) => {
  const a = p[i]; return Math.hypot(b[0] - a[0], b[1] - a[1]) >= 1 && (Math.min(a[2], b[2]) >= H1 - 1 ? 2 : 1) === floor ? laneOf(a, b, null)[1] : 0;
}))));
function cablesS(floor, fs){
  const sp = LANE(fs), ctr = floor === 1 ? [W1 / 2, 230] : [LEN2 / 2, DEPTH2 / 2];
  const onFloor = (a, b) => (Math.min(a[2], b[2]) >= H1 - 1 ? 2 : 1) === floor;
  const offs = (a, b, gid) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) return null;
    let nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    if (nx * (ctr[0] - (a[0] + b[0]) / 2) + ny * (ctr[1] - (a[1] + b[1]) / 2) < 0) { nx = -nx; ny = -ny; }
    const [lane] = laneOf(a, b, gid);
    return [[a[0] + nx * lane * sp, a[1] + ny * lane * sp], [b[0] + nx * lane * sp, b[1] + ny * lane * sp], nx, ny, L];
  };
  let o = '';
  const bundles = new Map();
  for (const c of CABLES) for (const p of c.paths) {
    let pts = [];
    const flush = () => { if (pts.length > 1) o += plineS(pts, 'cab'); pts = []; };
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i];
      if (!onFloor(a, b)) { flush(); continue; }
      const q = offs(a, b, c.id || c.group);
      if (!q) continue;                                   // вертикальный участок — в плане точка
      pts.push(q[0], q[1]);
      const k = edgeKeyOf(a, b);
      if (!bundles.has(k)) bundles.set(k, { a, b, nx: q[2], ny: q[3], L: q[4] });
    }
    flush();
  }
  for (const { a, b, nx, ny, L } of bundles.values()) {            // засечки открытой прокладки и номера групп
    if (L < fs * 3) continue;
    const [, n, set] = laneOf(a, b, null), tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L, h = fs * .2;
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (let lane = 0; lane < n; lane++) {
      const c = [m[0] + nx * lane * sp, m[1] + ny * lane * sp];
      o += plineS([[c[0] - tx * h + nx * h, c[1] - ty * h + ny * h], [c[0] + nx * h, c[1] + ny * h], [c[0] - nx * h, c[1] - ny * h], [c[0] + tx * h - nx * h, c[1] + ty * h - ny * h]], 'cabZ');
    }
    if (L > fs * (floor === 1 ? 7.5 : 6) && (n > 1 || L > fs * 12)) {   // одиночный кабель на коротком участке понятен по розетке
      const cnt = new Map(); for (const id of set) { const base = id.split('-')[0].replace('гр.', ''); cnt.set(base, (cnt.get(base) || 0) + 1); }
      const lab = 'гр.' + [...cnt].map(([g, k]) => k > 1 ? `${g}×${k}` : g).join(', ');   // «10×3» — три кабеля группы освещения
      const t = [m[0] + tx * fs * 2.2 + nx * (n * sp + fs * .45), m[1] + ty * fs * 2.2 + ny * (n * sp + fs * .45)];
      const ang = Math.abs(tx) > Math.abs(ty) ? 0 : -90;
      o += textS(t[0], t[1], lab, 'cabT', fs * .42, { rot: ang });
    }
  }
  for (const l of ELEC_LINES) {                                      // опуски к розеткам и подъёмы
    const fl = l.floor === 2 ? 2 : 1; if (fl !== floor) continue;
    const pts = l.points;
    if (pts.every(q => Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]) < 1)) o += dropS(pts[0][0], pts[0][1], fs, pts.at(-1)[2] > pts[0][2]);
    else if (Math.hypot(pts.at(-1)[0] - pts.at(-2)[0], pts.at(-1)[1] - pts.at(-2)[1]) < 1 && pts.at(-1)[2] !== pts.at(-2)[2]) o += dropS(pts.at(-1)[0], pts.at(-1)[1], fs);
  }
  return o;
}
function lightTreeS(floor){
  return (LIGHT_TREE[floor] || []).map(([a, b]) => plineS([[a[0], a[1]], [b[0], a[1]], [b[0], b[1]]], 'cabL')).join('');
}
function tvS(fs){
  let o = '';
  const yTv = e => e.y ?? back1(e.x);                     // задняя сторона телевизора-меню
  for (const e of EQUIPMENT) if (e.kind === 'tv' && e.floor === 1) {
    if (e.wall !== 'right') o += rectS(e.x - e.w / 2, yTv(e) - 5, e.x + e.w / 2, yTv(e), 'tvR');
    else o += rectS(W1 - 8, e.y - e.w / 2, W1 - 3, e.y + e.w / 2, 'tvR');
  }
  const tv = EQUIPMENT.filter(e => e.kind === 'tv' && e.wall === 'flight');
  if (tv.length) o += textS((tv[0].x + tv.at(-1).x) / 2, yTv(tv[0]) - 16, `ТВ-меню 43″ ×${tv.length} на раме, низ ${hz(tv[0].z0)}`, 'tvT', fs * .5);
  const q = EQUIPMENT.find(e => e.kind === 'tv' && e.floor === 1 && e.wall === 'right');
  if (q) o += textS(W1 + T + 5, q.y + fs * .3, 'ТВ очереди', 'tvT', fs * .5, { anchor: 'start' }) + textS(W1 + T + 5, q.y - fs * .3, `низ ${hz(q.z0)}`, 'tvT', fs * .5, { anchor: 'start' });
  return o;
}
function signS(fs){
  let o = '';
  for (const e of EQUIPMENT) if (e.kind === 'sign')
    o += rectS(e.x - e.w / 2, e.y - 4, e.x + e.w / 2, e.y, 'sign') + textS(e.x, e.y - 14, `вывеска «Coffee Exchange» ${e.w}×${e.h}, низ ≈${hz(e.z0)}`, 'sub', fs * .55);
  for (const e of EQUIPMENT) if (e.kind === 'transom') {
    const W = e.cols * e.module.w, ys = -VEST_D - T / 2 + 1 + (e.gap || 2);
    o += rectS(e.x - W / 2, ys, e.x + W / 2, ys + e.box, 'tvR') + textS(e.x, ys + e.box + 8, `LED-дисплей ${e.cols}×${e.rows}, изнутри`, 'tvT', fs * .45);
  }
  return o;
}
function panelS(floor, fs){
  if (PANEL.floor !== floor) return '';
  const p = PANEL, d = p.d || 15;
  return panelSym(p.x, p.y - p.w / 2, p.x + d, p.y + p.w / 2) + textS(p.x + d + fs * .4, p.y + fs * .5, p.id, 'lbl', fs * .7, { anchor: 'start' }) +
    textS(p.x + d + fs * .4, p.y - fs * .4, `≈${hz(p.z)}`, 'skH', fs * .5, { anchor: 'start' });   // место щита — оценка по фото
}

/* ЭО и ЭМ: mode 'eo' — свет, выключатели, трасса гр.10; 'em' — розетки, трассы, щит, ТВ, вывеска */
export function elecPlan(floor, mode){
  const sp = buildSpec();
  let b, box;
  if (floor === 1) {
    const fs = 11;
    box = [-100, W1 + 110, -140, L1 + 60];
    b = gridS(box[0], box[1], box[2], box[3], 100) + polyS(F1, 'fl') + `<g class="faint">${stairS(false, fs, 'e' + mode + 1, 'lower')}</g>`;
    sp.s1.forEach(w => { b += wallPolys(w); }); b += wallPolys(sp.part);
    b += `<g class="faint">${barS(fs, false)}${equip1S(fs)}</g>`;
    b += mode === 'eo' ? lightTreeS(1) + lightsS(1, fs, true, lineOfLight) + switchesS(1, fs) : cablesS(1, fs) + tvS(fs) + signS(fs) + socketsS(1, fs);
    b += panelS(1, fs);
    return svgDoc('e' + mode + '1', ...box, fs, b, (mode === 'eo' ? 'Освещение' : 'Розетки и силовые сети') + ' 1 этажа');
  }
  const fs = 20;
  box = [-150, LEN2 + 150, -70, DEPTH2 + 60];
  b = gridS(box[0], box[1], box[2], box[3], 100) + polyS(slabPoly(), 'fl');
  b += rectS(SW, 0, RAIL_X, FLIGHT_Y, 'vd') + `<g class="faint">${stairS(false, fs, 'e' + mode + 2, 'upper')}</g>` + lineS(RAIL_X, 0, RAIL_X, FLIGHT_Y, 'rail');
  sp.s2.forEach(w => { b += wallPolys(w); }); sp.inner.forEach(w => { b += wallPolys(w); });
  b += `<g class="faint">${hall2S(fs, sp.wx, { pipes: false, lights: false })}</g>`;
  b += mode === 'eo' ? lightTreeS(2) + lightsS(2, fs, true, lineOfLight) + switchesS(2, fs) : cablesS(2, fs) + socketsS(2, fs);
  const rt = ELEC_LINES.find(l => /стояк/.test(l.group));
  if (rt) b += dropS(rt.points[0][0], rt.points[0][1], fs, true) + textS(rt.points[0][0] + 12, rt.points[0][1] - 18, 'подъём с 1 этажа', 'sub', fs * .45, { anchor: 'start' });
  return svgDoc('e' + mode + '2', ...box, fs, b, (mode === 'eo' ? 'Освещение' : 'Розетки и силовые сети') + ' 2 этажа');
}

/* ---------- однолинейная схема ЩР-1 по форме схемы распределительной сети (ГОСТ 21.613) ---------- */
export function singleLine(){
  const gs = GROUPS, hw = 300, cw = 100, W = hw + cw * gs.length + 20, fs = 12;
  const yBus = 300, yDev = 360, yTab = 470;
  const rows = [
    ['Обозначение аппарата', g => g.code],
    ['Тип, полюсы', g => /диф/.test(g.rcd) ? 'АВДТ 1P+N' : 'автомат 1P'],
    ['Iн, А / характеристика', g => `${g.rating || '—'} / ${(g.breaker || '').replace(/\d/g, '') || '—'}`],
    ['IΔn, мА; тип', g => /диф/.test(g.rcd) ? '30; A' : '—'],
    ['Кабель, марка', g => g.spare ? '—' : 'ретро нг(А)-HF'],
    ['Жилы × сечение, мм²', g => g.spare ? '—' : (g.cable.split(' ').at(-1))],
    ['Длина, м (оценка)', g => g.lenM || '—'],
    ['Iдоп кабеля, А', g => g.spare ? '—' : g.iz || '—'],
    ['Фаза', g => g.phase],
    ['Руст, кВт', g => String(g.kw).replace('.', ',')],
    ['Кс (оценка)', g => String(g.k ?? 1).replace('.', ',')],
    ['Рр, кВт', g => String(g.demand).replace('.', ',')],
    ['cos φ', g => g.spare ? '—' : String(g.cos).replace('.', ',')],
    ['Iр, А', g => String(g.ampsDemand).replace('.', ',')],
    ['ΔU при Руст, %', g => g.spare ? '—' : String(g.du).replace('.', ',')],
    ['Номер группы', g => g.id],
    ['Розетки / светильники на плане', g => g.lights ? `${LIGHT_IDS}, ${SWITCHES.map(x => x.id).join(', ')}` : g.sockets.map(s => s.id).join(', ') || '—'],
  ];
  const rh = 24, lastH = 54, nameH = 120, tabH = (rows.length - 1) * rh + lastH, H = yTab + tabH + nameH + 88;   // последняя строка — высокая, с переносом
  const t = (x, y, str, cls, f = fs, a = 'middle', rot = 0) => `<text class="${cls}" x="${r1(x)}" y="${r1(y)}" font-size="${f}" text-anchor="${a}" dominant-baseline="central"${rot ? ` transform="rotate(${rot} ${r1(x)} ${r1(y)})"` : ''}>${str}</text>`;
  const ln = (x1, y1, x2, y2, c = 'slL') => `<line class="${c}" x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}"/>`;
  const box = (x, y, w, h, c = 'slB') => `<rect class="${c}" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"/>`;
  /* выключатель автоматический (ГОСТ 2.755): разрыв с наклонным контактом и крестиком на неподвижном */
  const brk = (x, y, rcd) => {
    let o = ln(x, y, x, y + 18) + ln(x, y + 46, x, y + 64) + ln(x, y + 46, x - 12, y + 22);
    o += ln(x - 4, y + 14, x + 4, y + 22) + ln(x + 4, y + 14, x - 4, y + 22);
    if (rcd) o += `<ellipse class="slL" cx="${r1(x - 3)}" cy="${r1(y + 34)}" rx="16" ry="7"/>` + t(x + 20, y + 34, 'IΔ', 'slN', 10, 'start');
    return o;
  };
  let s = `<svg class="plan sl" viewBox="0 0 ${W} ${H}" role="img" aria-label="Однолинейная схема щита ${PANEL.id}">`;
  // ввод
  const x0 = 70;
  s += t(x0, 18, `Ввод от ВРУ здания: 3 фазы × ${supply.kwPerPhase} кВт = ${TOTAL.limit} кВт, ~${supply.voltage}/400 В, ${PANEL.system}`, 'slT', 14, 'start');
  s += ln(x0, 36, x0, 60) + box(x0 - 24, 60, 48, 30) + t(x0, 75, 'Wh', 'slS', 12) + t(x0 + 32, 75, 'PI1', 'slC', 12, 'start');
  s += ln(x0, 90, x0, 130) + brk(x0, 130, false) + t(x0 + 22, 152, 'QF1  главный автомат 3P C25', 'slC', 12, 'start');
  s += t(x0 + 22, 170, 'дальше — только дифавтоматы на каждую группу', 'slN', 11, 'start');
  s += ln(x0, 194, x0, yBus + 22);
  const bus = { L1: yBus, L2: yBus + 11, L3: yBus + 22 };
  for (const [ph, y] of Object.entries(bus)) { s += ln(x0, y, W - 10, y, 'slBus'); s += t(x0 - 8, y, ph, 'slS', 10, 'end'); }
  s += `<circle class="slDot" cx="${x0}" cy="${yBus}" r="3"/>`;
  // УЗИП
  const xf = 340;
  s += ln(xf, yBus - 70, xf, yBus) + box(xf - 9, yBus - 70, 18, 30) + ln(xf, yBus - 70, xf, yBus - 84) + ln(xf - 10, yBus - 84, xf + 10, yBus - 84);
  s += t(xf + 14, yBus - 58, 'FV1 УЗИП кл. I+II+III', 'slC', 11, 'start');
  // итоговая нагрузка щита
  const bx = 420;
  s += box(bx, 40, 560, 160, 'slBox');
  s += t(bx + 12, 58, `Щит ${PANEL.id}: щит распределительный, ${PANEL.system}`, 'slT', 13, 'start');
  [`Установленная мощность Руст = ${n2(TOTAL.kw)} кВт`, `Коэффициент спроса Кс = ${n2(TOTAL.kc)} (оценка)`,
   `Расчётная мощность Рр = ${n2(TOTAL.demand)} кВт при разрешённой ${TOTAL.limit} кВт`,
   ...PHASES.map(p => `${p.phase}: Руст ${n2(p.kw)} кВт, Рр ${n2(p.demand)} кВт, Iр ${dec(p.amps)} А; если включить всё сразу — ${dec(p.ampsMax)} А`)]
    .forEach((str, i) => { s += t(bx + 12, 82 + i * 19, str, 'slS', 12, 'start'); });
  s += box(1000, 40, W - 1010, 160, 'slBox');
  s += t(1012, 58, 'Обозначения', 'slT', 13, 'start');
  [['QF', 'выключатель автоматический (главный)'], ['QFD', 'АВДТ (дифавтомат), 30 мА, тип A'], ['FV', 'УЗИП классов I+II+III'], ['PI', 'счётчик активной энергии'],
   ['KT', 'реле времени: отключает линию гр.12']]
    .forEach(([c, d], i) => { s += t(1012, 80 + i * 17, c, 'slC', 11.5, 'start') + t(1060, 80 + i * 17, d, 'slS', 11.5, 'start'); });
  // отходящие группы
  gs.forEach((g, i) => {
    const x = hw + cw * i + cw / 2, yp = bus[g.phase];
    s += `<circle class="slDot" cx="${x}" cy="${yp}" r="3"/>` + ln(x, yp, x, yDev);
    s += brk(x, yDev, /диф/.test(g.rcd));
    s += ln(x, yDev + 64, x, yTab);
    s += t(x + 16, yDev + 54, g.code, 'slC', 11, 'start');
    if (g.relay) s += box(x - 9, yDev + 72, 18, 22, 'slBox') + ln(x - 5, yDev + 78, x + 5, yDev + 88) + t(x + 14, yDev + 83, g.relay, 'slC', 11, 'start');   // реле времени в линии группы
  });
  // таблица
  const tw = hw + cw * gs.length;
  s += box(10, yTab, tw - 10, tabH + nameH, 'slTab');
  rows.forEach(([h, f], j) => {
    const y = yTab + j * rh, last = j === rows.length - 1, hh = last ? lastH : rh;
    if (j) s += ln(10, y, tw, y, 'slGrid');
    s += t(18, y + hh / 2, h, 'slH', 11.5, 'start');
    gs.forEach((g, i) => {
      const x = hw + cw * i + cw / 2, v = String(f(g));
      if (last) { const ls = wrapWords(v, 14).slice(0, 3); ls.forEach((l, k) => { s += t(x, y + hh / 2 + (k - (ls.length - 1) / 2) * 15, l, g.spare ? 'slV spare' : 'slV', 10.5); }); }
      else s += t(x, y + rh / 2, v, g.spare ? 'slV spare' : 'slV', v.length > 11 ? 10 : 11.5);
    });
  });
  const yN = yTab + tabH;
  s += ln(10, yN, tw, yN, 'slGrid') + t(18, yN + nameH / 2, 'Наименование потребителя', 'slH', 11.5, 'start');
  gs.forEach((g, i) => {
    const x = hw + cw * i, lns = wrapWords(g.spare ? 'Резерв' : g.name, 14).slice(0, 8);
    lns.forEach((l, k) => { s += t(x + cw / 2, yN + 14 + k * 15, l, 'slV', 10.5); });
  });
  for (let i = 0; i <= gs.length; i++) s += ln(hw + cw * i, yTab, hw + cw * i, yN + nameH, 'slGrid');
  const g10 = gs.find(g => g.lights);
  s += t(10, H - 62, `Сеть 3L+N+PE, групповые линии L+N+PE; N и PE на схеме отдельно не показаны (ГОСТ 21.613-2014). Проводка — ${wiring.type}; ${wiring.cable}, гр.1 — 3×4 мм².`, 'slN', 12, 'start');
  s += t(10, H - 42, 'Аппараты, сечения, Кс и cos φ — предложение эскиза; подтверждает проектировщик. Iр = Рр / (U·cos φ); ток фазы — сумма токов её групп. Длина — весь кабель группы.', 'slN', 12, 'start');
  s += t(10, H - 22, `ΔU = 2·L·Iуст·ρ / (S·U), Iуст = Руст / (U·cos φ), ρ = 0,0225 Ом·мм²/м — при полной нагрузке группы в конце линии${g10 ? `; гр.10 — по самой длинной цепи, ${g10.duLen} м` : ''}. KT1 отключает всю линию гр.12: вывеску и LED-дисплей.`, 'slN', 12, 'start');
  return s + '</svg>';
}

/* ---------- вода и канализация ---------- */
const PIPE_CLS = { 'В1': 'pB', 'К1': 'pK', 'К1Н': 'pKn' };
/* вертикальная труба между этажами: кружок и марка «Ст В1-1» (ГОСТ 21.601) */
const riserS = (x, y, sys, fs, label = true) => `<circle class="${PIPE_CLS[sys]}St" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(fs * .28)}"/>` +
  (label ? textS(x + fs * .5, y + (sys === 'В1' ? -1 : 1) * fs * .55, `Ст ${sys}-1`, `${PIPE_CLS[sys]}T`, fs * .45, { anchor: 'start' }) : '');
function pipesS(floor, fs, labels = true){
  let o = '';
  for (const p of PIPES) if (p.floor === floor) {
    for (let i = 1; i < p.points.length; i++) { const a = p.points[i - 1], c = p.points[i]; if (Math.hypot(c[0] - a[0], c[1] - a[1]) < 1 && Math.abs(c[2] - a[2]) > 150) o += riserS(a[0], a[1], p.sys, fs, labels); }
    const pts = p.points.map(q => [q[0], q[1]]);
    const flat = pts.every(q => Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]) < 1);
    if (flat) { o += `<circle class="${PIPE_CLS[p.sys]}St" cx="${r1(pts[0][0])}" cy="${r1(-pts[0][1])}" r="${r1(fs * .25)}"/>`; continue; }
    o += plineS(pts, PIPE_CLS[p.sys]);
    if (!labels) continue;
    let best = 0, bi = 0;
    for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (L > best) { best = L; bi = i; } }
    if (best > 80) {
      const m = [(pts[bi][0] + pts[bi - 1][0]) / 2, (pts[bi][1] + pts[bi - 1][1]) / 2], vert = Math.abs(pts[bi][0] - pts[bi - 1][0]) < 1;
      o += textS(m[0] + (vert ? fs * .5 : 0), m[1] + (vert ? 0 : (p.sys === 'В1' ? -1 : 1) * fs * .55), `${p.sys} Ø${p.d}`, `${PIPE_CLS[p.sys]}T`, fs * .48, { rot: vert ? -90 : 0 });
    }
  }
  return o;
}
export function vkPlan2(){
  const fs = 20, sp = buildSpec();
  let b = gridS(-150, LEN2 + 150, -60, DEPTH2 + 60, 100) + polyS(slabPoly(), 'fl');
  b += rectS(SW, 0, RAIL_X, FLIGHT_Y, 'vd') + `<g class="faint">${stairS(false, fs, 'v2', 'upper')}</g>` + lineS(RAIL_X, 0, RAIL_X, FLIGHT_Y, 'rail');
  sp.s2.forEach(w => { b += wallPolys(w); }); sp.inner.forEach(w => { b += wallPolys(w); });
  b += `<g class="faint">${hall2S(fs, sp.wx, { pipes: false, lights: false })}</g>`;
  b += pipesS(2, fs) + engS(2, fs);
  for (const p of PIPES) if (p.floor === 1 && p.points.some(q => q[2] > H1)) { const q = p.points.find(t => t[2] > H1); b += riserS(q[0], q[1], p.sys, fs); }
  for (const f of FIXTURES) if (f.floor === 2 && f.w) b += textS(f.x, f.y - f.d / 2 - 9, f.id, 'lbl', fs * .5);
  b += textS(1025, 424, 'К1 Ø50, i=0,03 → к вводу', 'pKT', fs * .4);
  b += textS(520, DEPTH2 + 64, 'В1 на +0,100 и К1Н на +0,060 — одной прямой по задней стене: за диванами и над верхним маршем, без подъёмов', 'pNote', fs * .45);
  b += textS(10, -30, '↓ в углу — опуск через отверстие в площадке, под мойку 1 этажа', 'pNote', fs * .45, { anchor: 'start' });
  return svgDoc('v2', -160, LEN2 + 160, -70, DEPTH2 + 80, fs, b, 'Водоснабжение и канализация 2 этажа');
}
export function vkPlan1(){
  const fs = 9, sp = buildSpec(), g = GUEST;
  const box = [-70, W1 + 40, g.yTop - 20, L1 + 40];
  let b = gridS(...box, 50) + polyS(F1, 'fl');
  sp.s1.forEach(w => { b += wallPolys(w); }); b += wallPolys(sp.part);
  b += `<g class="faint">${barS(fs, false)}</g>`;
  for (const f of FIXTURES) if (f.floor === 1 && f.w) {
    b += rectS(f.x - f.w / 2, f.y - f.d / 2, f.x + f.w / 2, f.y + f.d / 2, f.type === 'pump' ? 'pumpR' : 'filtR');
    b += textS(f.x - f.w / 2 - 3, f.y, f.type === 'pump' ? 'сололифт НС' : 'фильтр Ф', 'pNote', fs * .6, { anchor: 'end' });
  }
  b += pipesS(1, fs, false);
  b += textS(14, L1 + 22, 'Ст В1-1 Ø25 (опуск с 2 этажа) и Ст К1Н-1 Ø32 (подъём на 2 этаж) — в углу, через площадку; стояки закрыть коробом', 'pNote', fs * .62, { anchor: 'start' });
  b += textS(190, back1(190) - 30, 'В1 Ø20 после фильтра, отводы Ø15: ринзер и смеситель, кофемашина, льдогенератор, бойлер', 'pBT', fs * .5);
  b += textS(190, back1(190) - 40, 'К1 Ø40 самотёком к сололифту, i≈0,03 →; выпуск льдогенератора не ниже +0,250', 'pKT', fs * .5);
  return svgDoc('v1', ...box, fs, b, 'Вода и канализация бара');
}

/* ---------- развёртка задней стены бара (вид из зала): X — вдоль стены, вверх — высота ---------- */
const TV_Z0 = EQUIPMENT.find(e => e.kind === 'tv' && e.wall === 'flight')?.z0 ?? 0;
export function barWall(){
  const fs = 9, box = [-40, BACK_W + 110, -46, 380];
  const soff = x => x < SW ? LAND_Z - STAIR_T : U_LOW + (x - SW) / (W1 - SW) * (U_HIGH - U_LOW);
  let b = gridS(box[0], BACK_W + 10, 0, 380, 50);
  b += lineS(-10, 0, BACK_W + 10, 0, 'thin');
  b += polyS([[0, 0], [BACK_W, 0], [BACK_W, soff(BACK_W)], [SW, soff(SW)], [SW, soff(0)], [0, soff(0)]], 'fl');
  b += plineS([[0, soff(0)], [SW, soff(0)], [SW, U_LOW], [BACK_W, soff(BACK_W)]], 'dash');
  b += textS(SW + 38, U_LOW + 38 / (W1 - SW) * (U_HIGH - U_LOW) + 12, 'низ верхнего марша', 'sub', fs * .7, { rot: -Math.atan2(U_HIGH - U_LOW, W1 - SW) * 180 / Math.PI });
  for (const it of BAR_ITEMS) b += rectS(it.x0, 0, it.x1, it.h, 'eq') + textS((it.x0 + it.x1) / 2, it.h / 2, it.id, 'lbl in', fs * .75);
  for (const c of TOP_ITEMS) if (c.z0 && BAR_ITEMS.some(i => i.id === c.on)) b += rectS(c.x0, c.z0, c.x1, c.z0 + (c.h || 30), 'teq');   // только то, что стоит на линии бара
  for (const e of EQUIPMENT) if (e.kind === 'tv' && e.wall === 'flight') b += rectS(e.x - e.w / 2, e.z0, e.x + e.w / 2, e.z0 + e.h, 'tvR') + textS(e.x, e.z0 + e.h / 2, e.id, 'lbl in', fs * .7);
  b += lineS(4, 200, BACK_W - 4, 200, 'cab');
  for (const s of SOCKETS) if (s.floor === 1 && (s.y > back1(s.x) - 8 || s.mount === 'flight')) {
    b += lineS(s.x, 200, s.x, s.z + 4, 'cab');
    b += rectS(s.x - 3.5, s.z - 3.5, s.x + 3.5, s.z + 3.5, s.kind === 'power' ? 'skP' : s.ip44 ? 'skW' : 'sk');
    b += textS(s.x, s.z + (s.z > 150 ? 9 : -9), `${s.id}·${s.n}${s.mount === 'flight' ? ' на раме ТВ' : ''}`, 'skT', fs * .55);
  }
  for (const p of PIPES) if (p.floor === 1) b += plineS(p.points.map(q => [q[0], Math.min(q[2], 370)]), PIPE_CLS[p.sys]);
  for (const f of FIXTURES) if (f.floor === 1 && f.w) b += rectS(f.x - f.w / 2, f.z0 || 0, f.x + f.w / 2, (f.z0 || 0) + f.h, f.type === 'pump' ? 'pumpR' : 'filtR');
  const mark = (z, lab) => lineS(BACK_W + 8, z, BACK_W + 20, z, 'dl') + textS(BACK_W + 23, z, lab, 'dt', fs * .7, { anchor: 'start' });
  b += mark(0, '±0,000 пол') + mark(15, '+0,150 вода') + mark(BAR_ITEMS[1].h, `${hz(BAR_ITEMS[1].h)} столешницы (мойка ${hz(BAR_ITEMS[0].h)})`) + mark(110, '+1,100 розетки') +
       mark(TV_Z0, `${hz(TV_Z0)} низ ТВ`) + mark(200, '+2,000 кабель') + mark(U_LOW, `${hz(U_LOW)} низ марша`);
  b += dimS(0, 0, BACK_W, 0, -20, dec(BACK_W), fs * .85);
  // привязки розеток от левой стены и рама телевизоров
  const wallS = SOCKETS.filter(s => s.floor === 1 && s.y > back1(s.x) - 8 && (!s.mount || s.mount === 'wall')).map(s => s.x);
  b += chainS([0, BACK_W, ...wallS], 0, -34, fs * .7);
  const tvs = EQUIPMENT.filter(e => e.kind === 'tv' && e.wall === 'flight');
  if (tvs.length) {
    const a = Math.min(...tvs.map(e => e.x - e.w / 2)), c = Math.max(...tvs.map(e => e.x + e.w / 2)), zt = tvs[0].z0 + tvs[0].h;
    b += dimS(0, zt, a, zt, 9, dec(a), fs * .7) + dimS(a, zt, c, zt, 9, `рама ТВ ${dec(c - a)}`, fs * .7) + dimS(a, tvs[0].z0, a, zt, 9, dec(tvs[0].h), fs * .7);
  }
  return svgDoc('bw', ...box, fs, b, 'Развёртка задней стены бара');
}

/* ---------- гостевой бар: чертежи для мебельщиков ---------- */
export function gbPlan(){
  const fs = 7, g = GUEST, v = g.vit;
  const box = [g.x0 - 30, g.x1 + 34, g.yTop - 46, v.y1 + 36];
  let b = gridS(...box, 10);
  b += rectS(g.x0, g.yTop, v.x0, g.yBack, 'gb') + lineS(g.x0, g.yBody, v.x0, g.yBody, 'dash');
  b += lineS(g.x0, g.yTop + 1.5, v.x0, g.yTop + 1.5, 'led');
  b += rectS(v.x0, v.y0, v.x1, v.y1, 'eq') + textS((v.x0 + v.x1) / 2, (v.y0 + v.y1) / 2, 'ниша витрины', 'sub', fs * .7);
  b += rectS(v.x0, g.yBody, v.x1, g.yBody + g.inside.panel, 'sheet');                 // лист перед корпусом витрины
  b += dimS(v.x0 + 8, g.yTop, v.x0 + 8, v.y0, 0, dec(v.y0 - g.yTop), fs * .7);
  const cy = (g.yTop + g.yBack) / 2;
  for (const z of g.zones) {
    if (z.x0 > g.x0 + 1) b += lineS(z.x0, g.yBody, z.x0, g.yBack, 'thin');
    const cx = (z.x0 + z.x1) / 2;
    if (z.hole) b += `<circle class="hole" cx="${r1(cx)}" cy="${r1(-cy)}" r="${z.hole / 2}"/>` + dimS(z.x0, cy, cx - z.hole / 2, cy, 0, dec(cx - z.hole / 2 - z.x0), fs * .7);
    b += textS(cx, g.yBack - 4, z.name.toLowerCase(), 'sub', fs * .7);
  }
  b += dimS(g.x0, g.yTop, g.x1, g.yTop, -34, cm(g.length), fs);
  b += dimS(g.x0, g.yTop, v.x0, g.yTop, -20, dec(v.x0 - g.x0), fs) + dimS(v.x0, g.yTop, v.x1, g.yTop, -20, dec(v.length), fs, true);   // длина витрины уточняется
  for (const z of g.zones) b += dimS(z.x0, g.yBack, z.x1, g.yBack, 12, dec(z.x1 - z.x0), fs * .85);
  b += dimS(g.x0, g.yTop, g.x0, g.yBack, 16, g.top.depth, fs) + dimS(g.x0 + 10, g.yTop, g.x0 + 10, g.yBody, 0, g.top.overhang, fs * .7);
  b += dimS(v.x1, v.y0, v.x1, v.y1, -16, dec(v.depth), fs);
  b += textS((g.x0 + v.x0) / 2, g.yTop - 8, 'сторона гостя — свес с LED-подсветкой', 'sub', fs * .7);
  b += textS((v.x0 + v.x1) / 2, g.yTop - 8, 'лист в плоскости стойки', 'sub', fs * .6);
  b += textS((g.x0 + v.x0) / 2, g.yBack + 28, 'сторона бариста — открыто, без дверец', 'sub', fs * .7);
  return svgDoc('gbp', ...box, fs, b, 'Гостевой бар — вид сверху');
}
export function gbBack(){
  const fs = 7, g = GUEST, v = g.vit, ins = g.inside, H = g.height, tT = g.top.thickness;
  const U = x => g.x1 - x;                          // со стороны бариста витрина слева
  const zVb = v.legs + v.baseH, zVt = v.legs + v.h, box = [-36, g.length + 44, -30, zVt + 14];
  let b = gridS(box[0], box[1], 0, box[3], 10) + lineS(box[0], 0, box[1], 0, 'thin');
  b += rectS(U(v.x1), 0, U(v.x0), zVb, 'sheet') + rectS(U(v.x1), zVb, U(v.x0), zVt, 'vglass');
  b += textS(U(v.x1) + v.length / 2, zVb + 12, 'витрина: дверцы бариста', 'sub', fs * .55);
  b += rectS(U(v.x0), H - tT, U(g.x0), H, 'top') + rectS(U(v.x0), 0, U(g.x0), ins.plinth, 'sheet');
  for (const z of g.zones) {
    const a = U(z.x1), c = U(z.x0);
    b += rectS(a, ins.plinth, a + ins.panel, H - tT, 'sheet');
    if (z.item) {
      const zs = ins.shelves[1];
      b += rectS(a + ins.panel, zs, c, zs + 2, 'shelfR') + rectS(a + 5, zs + 2, a + 19, zs + 6, 'eq') + rectS(a + 23, zs + 2, a + 41, zs + 7, 'eq');
      for (let k = 0; k < 10; k++) b += rectS(a + 4 + k * 4.3, 62, a + 7.6 + k * 4.3, 65.6, 'sk');
      b += textS((a + c) / 2, 71, 'блок 10 розеток Р9', 'skT', fs * .55) + textS((a + c) / 2, 30, 'роутер, мини-ПК', 'sub', fs * .55);
    } else if (z.hole) {
      const cx = (a + ins.panel + c) / 2, bw = ins.bin.w;
      b += rectS(cx - bw / 2, ins.plinth, cx + bw / 2, ins.plinth + ins.bin.h, 'binR') + rectS(cx - 5, ins.plinth + ins.bin.h, cx + 5, H - tT, 'binR');
      b += textS(cx, ins.plinth + ins.bin.h / 2, 'бак', 'sub', fs * .6);
    } else {
      for (const zs of ins.shelves) b += rectS(a + ins.panel, zs, c, zs + 2, 'shelfR');
      b += textS((a + c) / 2, 32, 'открытые полки', 'sub', fs * .55);
    }
  }
  b += rectS(U(g.x0) - ins.panel, ins.plinth, U(g.x0), H - tT, 'sheet');
  b += dimS(0, 0, g.length, 0, -22, cm(g.length), fs);
  b += dimS(U(v.x1), 0, U(v.x0), 0, -10, dec(v.length), fs * .85, true);
  for (const z of g.zones) b += dimS(U(z.x1), 0, U(z.x0), 0, -10, dec(z.x1 - z.x0), fs * .85);
  const R = U(g.x0) + 6;
  b += dimS(R, 0, R, ins.plinth, -8, ins.plinth, fs * .8) + dimS(R, 0, R, ins.shelves[1], -18, ins.shelves[1], fs * .8)
     + dimS(R, 0, R, H - tT, -28, H - tT, fs * .8) + dimS(R, 0, R, H, -38, H, fs * .8);
  b += dimS(-8, 0, -8, zVt, 12, cm(zVt), fs * .8, true);   // опоры витрины — оценка
  return svgDoc('gbb', ...box, fs, b, 'Гостевой бар — вид со стороны бариста');
}
export function gbSection(){
  const fs = 7, g = GUEST, ins = g.inside, H = g.height, tT = g.top.thickness, Dp = g.top.depth, ov = g.top.overhang, bd = g.body.depth;
  const box = [-34, Dp + 54, -18, H + 30];
  let b = gridS(box[0], box[1], 0, box[3], 10) + lineS(box[0], 0, box[1], 0, 'thin');
  b += rectS(0, H - tT, Dp, H, 'top') + rectS(ov, ins.plinth, ov + 2, H - tT, 'sheet') + rectS(ov + ins.setback, 0, Dp - 2, ins.plinth, 'sheet');
  b += lineS(1, H - tT - .8, ov - 1, H - tT - .8, 'led');
  for (const zs of ins.shelves) b += rectS(ov + 2, zs, ov + 2 + ins.shelfDepth, zs + 2, 'shelfR');
  b += textS(ov + 2 + ins.shelfDepth / 2, ins.shelves[1] + 8, `полка ${ins.shelfDepth}`, 'sub', fs * .6);
  b += textS(-4, H - tT - 6, 'LED', 'ltT', fs * .6, { anchor: 'end' }) + textS(Dp + 4, H - tT / 2, `столешница ${tT * 10} мм`, 'sub', fs * .6, { anchor: 'start' });
  b += textS(Dp + 4, 40, 'бариста →', 'sub', fs * .6, { anchor: 'start' }) + textS(-4, 40, '← гость', 'sub', fs * .6, { anchor: 'end' });
  b += dimS(0, H, Dp, H, 10, Dp, fs) + dimS(0, H, ov, H, 20, ov, fs * .8) + dimS(ov, H, Dp, H, 20, bd, fs * .8);
  b += dimS(Dp, 0, Dp, H, -14, H, fs * .85) + dimS(Dp, 0, Dp, ins.shelves[1], -26, ins.shelves[1], fs * .8);
  return svgDoc('gbs', ...box, fs, b, 'Гостевой бар — разрез');
}

/* ---------- мебель 2 этажа: каждая модель в трёх видах (спереди, сбоку, сверху) ---------- */
function seatViews(m, sofa){
  const w = m.w, d = m.d, h = m.h, sh = m.seatH, arm = sofa === 'chair' ? 0 : 13, back = 14;
  const front = (ox) => sofa === 'chair'
    ? rectS(ox + 4, 0, ox + 6, sh, 'fu') + rectS(ox + w - 6, 0, ox + w - 4, sh, 'fu') + rectS(ox, sh - 5, ox + w, sh, 'fu') + rectS(ox + 6, sh, ox + w - 6, h, 'fu')
    : rectS(ox, 0, ox + w, sh, 'fu') + rectS(ox, 0, ox + arm, h - 14, 'fub') + rectS(ox + w - arm, 0, ox + w, h - 14, 'fub') + rectS(ox + arm, sh, ox + w - arm, h, 'fu');
  const side = (ox) => sofa === 'chair'
    ? rectS(ox + 3, 0, ox + 5, sh, 'fu') + rectS(ox + d - 5, 0, ox + d - 3, sh, 'fu') + rectS(ox, sh - 5, ox + d, sh, 'fu') + rectS(ox + d - 7, sh, ox + d - 3, h, 'fu')
    : rectS(ox, 0, ox + d, h - 14, 'fub') + rectS(ox + d - back, 0, ox + d, h, 'fu');
  const top = (ox, oy) => sofa === 'chair'
    ? `<circle class="fu" cx="${r1(ox + w / 2)}" cy="${r1(-(oy + d / 2))}" r="${r1(w / 2)}"/>` + rectS(ox + 5, oy + d - 7, ox + w - 5, oy + d, 'fub')
    : rectS(ox, oy, ox + w, oy + d, 'fu') + rectS(ox, oy + d - back, ox + w, oy + d, 'fub') + rectS(ox, oy, ox + arm, oy + d - back, 'fub') + rectS(ox + w - arm, oy, ox + w, oy + d - back, 'fub');
  return { front, side, top, w, d, h, sh };
}
function tableViews(m){
  const w = m.w, d = m.d, h = m.h || 75, t = 4;
  return {
    front: ox => rectS(ox, h - t, ox + w, h, 'fu') + rectS(ox + w / 2 - 3, 0, ox + w / 2 + 3, h - t, 'fu') + rectS(ox + w / 2 - 22, 0, ox + w / 2 + 22, 3, 'fu'),
    side: ox => rectS(ox, h - t, ox + d, h, 'fu') + rectS(ox + d / 2 - 3, 0, ox + d / 2 + 3, h - t, 'fu') + rectS(ox + d / 2 - 18, 0, ox + d / 2 + 18, 3, 'fu'),
    top: (ox, oy) => rectS(ox, oy, ox + w, oy + d, 'fu') + rectS(ox + 3, oy + 3, ox + w - 3, oy + d - 3, 'fub'), w, d, h,
  };
}
export function furnSheet(part = 'seats'){
  const fs = part === 'seats' ? 9 : 16, k = fs / 9;
  const smallT = FURNITURE.filter(f => f.floor === 2 && f.type === 'table' && f.w < 150);
  const uniq = [...new Map(smallT.map(f => [`${f.w}×${f.d}×${f.h}`, f])).values()];
  const arm = FURNITURE.filter(f => f.type === 'armchair'), em = arm.filter(f => f.color).length;
  const rack = FURNITURE.find(f => f.type === 'shelf');
  const items = part === 'seats' ? [
    ['Диван', MODELS.sofa, seatViews(MODELS.sofa, 'sofa')],
    ['Кресло', { name: `${MODELS.armchair.name.replace(', коричневый велюр', ', велюр')}: коричневый — ${arm.length - em} шт., изумрудный — ${em} шт. (у перил)` }, seatViews(MODELS.armchair, 'arm')],
    ['Стул', MODELS.chair, seatViews(MODELS.chair, 'chair')],
    ['Большой стол', MODELS.bigTable, tableViews(MODELS.bigTable)],
    ...uniq.map(f => [`Столик ${f.w}×${f.d}`, { name: f.name === 'Столик' ? 'модель не выбрана; высота — оценка' : `${f.name}; высота — оценка`, hEst: f.hEst }, tableViews(f)]),
  ] : [
    ...(rack ? [['Стеллаж склада, секция 100', { name: `глубина ${rack.w}, высота ${rack.h || 200} — оценка`, hEst: true }, rackViews(rack)]] : []),
    ...FURNITURE.filter(f => f.floor === 1 && f.kind === 'work').map(f => [`Рабочий стол ${f.id}`, { name: 'металлокаркас, столешница — нержавеющая сталь' }, workViews(f)]),
  ];
  let b = '', y = 0, x = 0, rowH = 0, top = 0;
  const W = part === 'seats' ? 760 : 1000;
  for (const [name, m, v] of items) {
    const need = v.w + v.d + v.w + 90;
    if (x + need > W) { x = 0; y -= rowH + 60 * k; rowH = 0; }
    const ox = x, h = v.h;
    if (y === 0) top = Math.max(top, h + 30 * k);
    b += `<g transform="translate(0 ${-y})">`;            // ряд: пол на высоте y
    b += v.front(ox) + v.side(ox + v.w + 30) + v.top(ox + v.w + v.d + 60, 0);
    b += dimS(ox, 0, ox + v.w, 0, -10 * k, v.w, fs * .8) + dimS(ox, 0, ox, h, 10 * k, h, fs * .8, !!m.hEst);
    b += dimS(ox + v.w + 30, 0, ox + v.w + 30 + v.d, 0, -10 * k, v.d, fs * .8);
    if (v.sh) b += dimS(ox + v.w + 30 + v.d, 0, ox + v.w + 30 + v.d, v.sh, -8 * k, v.sh, fs * .7);
    b += textS(ox, h + 22 * k, name, 'lbl', fs, { anchor: 'start' }) + textS(ox, h + 11 * k, m.model || m.name || '', 'sub', fs * .6, { anchor: 'start' });
    b += textS(ox + v.w / 2, -24 * k, 'спереди', 'sub', fs * .6) + textS(ox + v.w + 30 + v.d / 2, -24 * k, 'сбоку', 'sub', fs * .6) + textS(ox + v.w + v.d + 60 + v.w / 2, -24 * k, 'сверху', 'sub', fs * .6);
    b += '</g>';
    x += need; rowH = Math.max(rowH, Math.max(h, v.d) + 30 * k);
  }
  return svgDoc('fv' + part, -20 * k, W + 20, y - 34 * k, top, fs, b, part === 'seats' ? 'Мебель — виды' : 'Стеллаж и рабочие столы — виды');
}

/* ---------- вход и вывеска на фасаде: дверь, узкое окно справа, фрамуга с LED-дисплеем, буквы над входом ---------- */
export function facadeSign(){
  const fs = 10, sg = EQUIPMENT.find(e => e.kind === 'sign'), tr = EQUIPMENT.find(e => e.kind === 'transom');
  const x0 = VEST_X0 + DOOR_U0, x1 = VEST_X0 + DOOR_U1, xd = x0 + D.vestibule.doorWidth, fr = FRAME;
  const top = sg ? sg.z0 + sg.h + 40 : H1, box = [-60, W1 + 90, -40, Math.max(H1, top) + 30];
  let b = gridS(box[0], box[1], 0, box[3], 50) + lineS(box[0], 0, box[1], 0, 'thin');
  b += rectS(-T, 0, W1 + T, Math.max(H1, top) - 10, 'facade');
  b += rectS(x0, 0, x1, ENTRY_H, 'frameR');                                                 // рама блока
  b += rectS(x0 + fr, 0, xd - fr / 2, TRANSOM.z0 - fr, 'vglass');                          // дверь
  b += rectS(xd + fr / 2, 0, x1 - fr, TRANSOM.z0 - fr, 'vglass');                          // узкое окно справа
  b += rectS(x0 + fr, TRANSOM.z0, x1 - fr, ENTRY_H - fr, 'vglass');                        // фрамуга
  b += rectS(xd - 14, 80, xd - 11, 150, 'frameR');                                         // ручка
  b += textS((x0 + xd) / 2, 110, 'дверь', 'sub', fs * .8) + textS((xd + x1) / 2, 110, 'окно', 'sub', fs * .7, { rot: -90 });
  if (tr) {
    const W = tr.cols * tr.module.w, Hh = tr.rows * tr.module.h, zc = TRANSOM.z0 + TRANSOM.h / 2, sx = tr.x - W / 2, sz = zc - Hh / 2;
    for (let r = 0; r < tr.rows; r++) for (let c = 0; c < tr.cols; c++) b += rectS(sx + c * tr.module.w, sz + r * tr.module.h, sx + (c + 1) * tr.module.w, sz + (r + 1) * tr.module.h, 'scr');
    b += textS(tr.x, zc, `LED ${tr.cols}×${tr.rows}`, 'scrT', fs * .8);
    b += dimS(sx, sz, sx + W, sz, -9, W, fs * .8) + dimS(x1 + 6, TRANSOM.z0, x1 + 6, ENTRY_H - fr, -8, TRANSOM.h, fs * .75, true);
    b += textS(x1 + 20, zc + 12, 'узел 1', 'secT', fs * .8, { anchor: 'start' }) + lineS(x1 - 2, zc, x1 + 18, zc + 8, 'thin');
  }
  if (sg) {
    const lines = sg.lines || ['ВЫВЕСКА'], lh = sg.h / lines.length;
    lines.forEach((t, i) => { b += textS(sg.x, sg.z0 + sg.h - lh * (i + .5), t, 'signT', lh * .82); });
    b += rectS(sg.x - sg.w / 2, sg.z0, sg.x + sg.w / 2, sg.z0 + sg.h, 'dash');
    b += dimS(sg.x - sg.w / 2, sg.z0 + sg.h, sg.x + sg.w / 2, sg.z0 + sg.h, 12, sg.w, fs) + dimS(sg.x + sg.w / 2, sg.z0, sg.x + sg.w / 2, sg.z0 + sg.h, -12, sg.h, fs);
    b += dimS(0, sg.z0 + sg.h + 30, sg.x - sg.w / 2, sg.z0 + sg.h + 30, 0, cm(sg.x - sg.w / 2), fs);
    b += dimS(sg.x - sg.w / 2 - 22, 0, sg.x - sg.w / 2 - 22, sg.z0, 0, sg.z0, fs, true);   // низ вывески — оценка; размер 130 × 40 согласован, без ≈
  }
  b += dimS(x0, 0, xd, 0, -14, D.vestibule.doorWidth, fs * .85, true) + dimS(xd, 0, x1, 0, -14, dec(x1 - xd), fs * .85, true) + dimS(x0, 0, x1, 0, -28, dec(x1 - x0), fs * .85, true);
  b += dimS(x0 - 8, 0, x0 - 8, TRANSOM.z0 - fr, 8, D.vestibule.doorHeight, fs * .8, true);
  b += textS(box[0] + 4, box[3] - 14, 'Фасад у входа условно; размеры блока входа и низ вывески — оценка по фото владельца, замерить', 'sub', fs * .7, { anchor: 'start' });
  if (sg?.sizeNote) b += textS(box[0] + 4, box[3] - 25, `Вывеска ${sg.w} × ${sg.h} см — размер ${sg.sizeNote}`, 'sub', fs * .7, { anchor: 'start' });
  return svgDoc('fs', ...box, fs, b, 'Вход и вывеска на фасаде');
}
/* узел 1: разрез по фрамуге — стекло в раме, за ним короб дисплея на распорной штанге; улица слева */
export function transomNode(){
  const fs = 4, tr = EQUIPMENT.find(e => e.kind === 'transom');
  const yOut = FACADE_Y, yIn = -VEST_D, yg = -VEST_D - T / 2, fr = FRAME;
  const z0 = TRANSOM.z0 - 25, z1 = ENTRY_H + 25, box = [yOut - 30, yIn + 30, z0 - 10, z1 + 12];
  let b = gridS(box[0], box[1], z0, z1, 10);
  b += rectS(yOut, ENTRY_H, yIn, z1, 'w') + textS((yOut + yIn) / 2, z1 - 8, 'стена над проёмом', 'onDark', fs * .9);
  b += rectS(yg - 3, TRANSOM.z0 - fr, yg + 3, TRANSOM.z0, 'frameR') + rectS(yg - 3, ENTRY_H - fr, yg + 3, ENTRY_H, 'frameR');
  b += lineS(yg, TRANSOM.z0, yg, ENTRY_H - fr, 'glass') + lineS(yg, z0, yg, TRANSOM.z0 - fr, 'glass');
  if (tr) {
    const Hh = tr.rows * tr.module.h, zc = TRANSOM.z0 + TRANSOM.h / 2, ys = yg + 1 + (tr.gap || 2);
    b += rectS(ys, zc - Hh / 2 - 2, ys + tr.box, zc + Hh / 2 + 2, 'tvR') + lineS(ys, zc - Hh / 2, ys, zc + Hh / 2, 'led');
    b += `<circle class="frameR" cx="${r1(ys + tr.box / 2)}" cy="${r1(-(zc + Hh / 2 + 5))}" r="1.4"/>`;
    b += dimS(yg, zc - Hh / 2 - 6, ys, zc - Hh / 2 - 6, 0, tr.gap || 2, fs * .9) + dimS(ys, zc + Hh / 2 + 10, ys + tr.box, zc + Hh / 2 + 10, 0, tr.box, fs * .9);
    b += dimS(ys + tr.box + 3, zc - Hh / 2, ys + tr.box + 3, zc + Hh / 2, -4, Hh, fs * .9);
    b += textS(ys + tr.box + 6, zc + Hh / 2 + 6, 'распорная штанга между откосами', 'sub', fs * .8, { anchor: 'start' });
    b += textS(ys + tr.box + 6, zc - 4, 'короб: модули, контроллер, БП', 'sub', fs * .8, { anchor: 'start' });
  }
  b += textS(yOut - 4, z0 + 8, 'улица', 'sub', fs, { anchor: 'end' }) + textS(yIn + 4, z0 + 8, 'тамбур', 'sub', fs, { anchor: 'start' });
  b += textS(yg - 5, (TRANSOM.z0 + ENTRY_H) / 2, 'стекло фрамуги', 'sub', fs * .8, { anchor: 'end' });
  b += textS(yg - 5, TRANSOM.z0 - fr - 6, 'рама — не сверлить', 'dt q', fs * .8, { anchor: 'end' });
  return svgDoc('tn', ...box, fs, b, 'Узел 1: дисплей во фрамуге');
}

/* ---------- развёртки стен: что висит на стене и на какой высоте (вид из помещения) ---------- */
const sockE = (u, s, fs, side = 1, tail = '') => rectS(u - 3.5, s.z - 3.5, u + 3.5, s.z + 3.5, s.kind === 'power' ? 'skP' : s.ip44 ? 'skW' : 'sk') +
  textS(u, s.z + side * (5 + fs * .45), `${s.id}·${s.n || 1}${tail}`, 'skT', fs * .55);
/* цепочка размеров по горизонтали: us — отметки вдоль стены, z — уровень, off — отступ размерной линии */
function chainS(us, z, off, fs){
  const a = [...new Set(us.map(v => Math.round(v * 10) / 10))].sort((p, q) => p - q);
  let o = '';
  for (let i = 1; i < a.length; i++) if (a[i] - a[i - 1] >= 4) o += dimS(a[i - 1], z, a[i], z, off, dec(a[i] - a[i - 1]), fs);
  return o;
}

/* правая стена 1 этажа, вид из зала: слева — задняя стена, справа — фасад */
export function wallRight1(){
  const fs = 9, g = GUEST, v = g.vit, RW = back1(W1), U = y => RW - y;
  const ceil = H1 - SLAB, top = Math.max(ceil, U_HIGH), xm = RW + T + 6;
  const box = [-T - 14, RW + T + 120, -62, top + 22];
  let b = gridS(0, RW, 0, top, 50);
  b += polyS([[0, 0], [RW, 0], [RW, ceil], [U(FLIGHT_Y), ceil], [U(FLIGHT_Y), U_HIGH], [0, U_HIGH]], 'fl');
  b += rectS(-T, -6, 0, U_HIGH + 6, 'w') + rectS(RW, -6, RW + T, ceil + 6, 'w') + lineS(-T, 0, RW + T, 0, 'thin');
  b += textS(-T / 2, U_HIGH / 2, 'задняя стена', 'onDark', fs * .7, { rot: -90 }) + textS(RW + T / 2, ceil / 2, 'фасад', 'onDark', fs * .7, { rot: -90 });
  b += textS(U(FLIGHT_Y) / 2, U_HIGH + 9, `верхний марш у правой стены, низ ${hz(U_HIGH)}`, 'sub', fs * .65);
  b += textS((U(FLIGHT_Y) + RW) / 2, ceil + 9, `низ перекрытия ≈${hz(ceil)} (оценка)`, 'sub', fs * .65);   // толщина плиты условная
  // оборудование у задней стены, что стоит у правой стены
  const last = BAR_ITEMS.at(-1);
  b += rectS(U(last.y1), 0, U(last.y0), last.h, 'eq') + textS(U((last.y0 + last.y1) / 2), last.h / 2, last.id, 'lbl in', fs * .75);
  for (const c of TOP_ITEMS) if (c.on === last.id && c.x1 > W1 - 45) b += rectS(U(c.y1), c.z0, U(c.y0), c.z0 + (c.h || 30), 'teq') + textS(U(c.y), c.z0 + (c.h || 30) + 7, c.id, 'sub', fs * .6);
  // гостевой бар и витрина
  const zVb = v.legs + v.baseH, zVt = v.legs + v.h;
  b += rectS(U(g.yBack), 0, U(g.yTop), g.height, 'dash') + textS(U(g.yTop) + 4, g.height - 8, 'гостевой бар', 'sub', fs * .6, { anchor: 'start' });
  b += rectS(U(v.y1), 0, U(v.y0), zVb, 'eq') + rectS(U(v.y1), zVb, U(v.y0), zVt, 'vglass') + textS(U((v.y0 + v.y1) / 2), zVb / 2, `${v.id || 'витрина'}`, 'lbl in', fs * .75);
  b += textS(U((v.y0 + v.y1) / 2), zVt + 8, 'витрина', 'sub', fs * .65);
  // киоски у входа
  const ks = EQUIPMENT.filter(e => e.kind === 'kiosk' && e.floor === 1);
  if (ks.length) { const k = ks.at(-1); b += rectS(U(k.y + k.d / 2), 0, U(k.y - k.d / 2), k.h, 'eq') + textS(U(k.y), k.h + 8, `киоски ${ks.map(e => e.id).join(', ')}`, 'sub', fs * .65); }
  // телевизоры: меню — с торца у края марша, очередь — на стене
  const tvF = EQUIPMENT.find(e => e.kind === 'tv' && e.wall === 'flight'), tvQ = EQUIPMENT.find(e => e.kind === 'tv' && e.floor === 1 && e.wall === 'right');
  if (tvF) b += rectS(U(tvF.y), tvF.z0, U(tvF.y - 5), tvF.z0 + tvF.h, 'tvR') + textS(U(tvF.y) - 4, tvF.z0 + tvF.h / 2, 'ТВ-меню, с торца', 'sub', fs * .6, { rot: -90 });
  if (tvQ) {
    const u0 = U(tvQ.y + tvQ.w / 2), u1 = U(tvQ.y - tvQ.w / 2);
    b += rectS(u0, tvQ.z0, u1, tvQ.z0 + tvQ.h, 'tvR') + textS((u0 + u1) / 2, tvQ.z0 + 14, tvQ.id, 'lbl in', fs * .75);
    b += dimS(u0, tvQ.z0, u1, tvQ.z0, -8, dec(tvQ.w), fs * .7) + dimS(u1, tvQ.z0, u1, tvQ.z0 + tvQ.h, -8, dec(tvQ.h), fs * .7);
  }
  // кабели по правой стене и розетки
  for (const l of ELEC_LINES) if (l.floor === 1) for (let i = 1; i < l.points.length; i++) {
    const a = l.points[i - 1], c = l.points[i];
    if (a[0] >= W1 - 8 && c[0] >= W1 - 8) b += lineS(U(a[1]), a[2], U(c[1]), c[2], 'cab');
  }
  const socks = SOCKETS.filter(s => s.floor === 1 && s.x >= W1 - 6 && (!s.mount || s.mount === 'wall'));
  for (const s of socks) b += sockE(U(s.y), s, fs, s.z > 250 ? -1 : 1);
  b += textS(U(321), 14, 'к Р9 — у пола в трубе', 'sub', fs * .55, { anchor: 'end' });
  // отметки
  const marks = [[0, '±0,000 пол'], [30, '+0,300 розетки'], [200, '+2,000 кабели'], ...(tvQ ? [[tvQ.z0, `${hz(tvQ.z0)} низ ТВ`], [tvQ.z0 + tvQ.h, `${hz(tvQ.z0 + tvQ.h)} верх ТВ`]] : []),
    ...socks.filter(s => s.z > 250).map(s => [s.z, `${hz(s.z)} ${s.id}`]), [ceil, `≈${hz(ceil)} низ перекрытия`]].sort((p, q) => p[0] - q[0]);
  let prev = -99; for (const [z, lab] of marks) { const zz = Math.max(z, prev + 9); b += lineS(xm, z, xm + 12, zz, 'dl') + textS(xm + 15, zz, lab, 'dt', fs * .7, { anchor: 'start' }); prev = zz; }
  // привязки от фасада (справа налево): киоски, розетки, витрина, край марша
  const k0 = ks.at(-1);
  b += chainS([0, RW, U(FLIGHT_Y), U(v.y1), U(v.y0), ...socks.filter(s => s.z < 100).map(s => U(s.y)), ...(k0 ? [U(k0.y - k0.d / 2), U(k0.y + k0.d / 2)] : [])], 0, -16, fs * .72);
  if (tvQ) b += chainS([0, U(tvQ.y + tvQ.w / 2), U(tvQ.y - tvQ.w / 2), RW], 0, -36, fs * .72);
  b += dimS(0, 0, RW, 0, -52, dec(RW), fs * .8);
  b += textS(RW, -47, 'размеры — от фасада', 'sub', fs * .55, { anchor: 'end' });
  return svgDoc('wr1', ...box, fs, b, 'Развёртка правой стены 1 этажа');
}

/* отметки справа от развёртки: подписи разводятся, чтобы не слипались */
function marksS(xm, marks, fs){
  let o = '', prev = -9999;
  for (const [z, lab] of [...marks].sort((p, q) => p[0] - q[0])) {
    const zz = Math.max(z, prev + fs * .95);
    o += lineS(xm, z, xm + fs * 1.1, zz, 'dl') + textS(xm + fs * 1.4, zz, lab, 'dt', fs * .7, { anchor: 'start' });
    prev = zz;
  }
  return o;
}

/* 2 этаж: стена фасада, вид из зала — слева склад, справа второй свет и лестница */
export function wall2Front(){
  const fs = 20, U = x => LEN2 - x, wx = winXabs(), r = P.winD / 2, xm = LEN2 + T + 8;
  const box = [-T - 14, LEN2 + T + fs * 14, -fs * 4.6, W2 + fs * 2.4];
  let b = gridS(0, LEN2, 0, W2, 50);
  b += rectS(0, 0, LEN2, W2, 'fl') + rectS(-T, -6, 0, W2 + 6, 'w') + rectS(LEN2, -6, LEN2 + T, W2 + 6, 'w');
  b += lineS(-T, 0, U(RAIL_X), 0, 'thin') + lineS(U(RAIL_X), 0, U(RAIL_X), RAIL_H, 'rail') + lineS(U(RAIL_X), 0, LEN2, 0, 'dash');
  b += textS((U(RAIL_X) + LEN2) / 2, 70, 'второй свет', 'sub', fs * .6) + textS((U(RAIL_X) + LEN2) / 2, 70 - fs * .8, 'и лестница', 'sub', fs * .6);
  b += rectS(U(STORE_X + STORE_T), 0, U(STORE_X), W2, 'w');
  for (const c of CURTAINS) if (c.floor === 2) b += lineS(U(c.x - c.gap), 0, U(c.x - c.gap), W2, 'curt');
  for (const bm of [...BEAMS, ...STORE_BEAMS]) b += rectS(U(bm.x1), BEAM_Z, U(bm.x0), W2, 'dash');
  b += `<circle class="vglass" cx="${r1(U(wx))}" cy="${r1(-P.winC)}" r="${r1(r)}"/>` + textS(U(wx), P.winC, `окно Ø ${P.winD}`, 'sub', fs * .55);
  const rd = D.radiator;
  if (rd) b += rectS(U(wx + rd.fromWindowCenter + rd.width), rd.fromFloor, U(wx + rd.fromWindowCenter), rd.fromFloor + rd.height, 'eq') +
    textS(U(wx + rd.fromWindowCenter + rd.width / 2), rd.fromFloor + rd.height / 2, 'радиатор', 'sub', fs * .45);
  // мебель и оборудование у стены
  for (const f of FURNITURE) if (f.floor === 2 && f.y - (f.rot % 180 ? f.w : f.d) / 2 < 25 && f.type !== 'shelf') {
    const w = f.rot % 180 ? f.d : f.w;
    b += rectS(U(f.x + w / 2), 0, U(f.x - w / 2), f.h || 72, 'fu') + textS(U(f.x), (f.h || 72) / 2, f.id, 'lbl in', fs * .5);
  }
  for (const e of EQUIPMENT) if (e.floor === 2 && e.d && e.h && e.y - e.d / 2 < 12) b += rectS(U(e.x + e.w / 2), 0, U(e.x - e.w / 2), e.h, 'eq') + textS(U(e.x), e.h / 2, e.id, 'lbl in', fs * .5);
  const tv = EQUIPMENT.find(e => e.floor === 2 && e.kind === 'tv' && e.wall === 'front');
  if (tv) {
    const u0 = U(tv.x + tv.w / 2), u1 = U(tv.x - tv.w / 2);
    b += rectS(u0, tv.z0, u1, tv.z0 + tv.h, 'tvR') + textS((u0 + u1) / 2, tv.z0 + tv.h - fs * .8, `${tv.id} · ТВ ≈${(tv.name.match(/\d+″/) || [''])[0]}`, 'lbl in', fs * .5);   // диагональ ещё выбирается
    b += dimS(u0, tv.z0, u1, tv.z0, -fs * .7, dec(tv.w), fs * .6) + dimS(u0, 0, u0, tv.z0, fs * .9, dec(tv.z0), fs * .6);
  }
  for (const l of LIGHTS_ALL) if (l.floor === 2 && l.kind === 'cove' && l.y < 20) b += lineS(U(l.x1), l.z, U(l.x0), l.z, 'cove') + textS(U((l.x0 + l.x1) / 2) + 110, l.z + fs * .7, `${l.id} — оранжевая лента`, 'ltT', fs * .5);
  for (const l of ELEC_LINES) if (l.floor === 2) for (let i = 1; i < l.points.length; i++) {
    const a = l.points[i - 1], c = l.points[i];
    if (a[1] <= 12 && c[1] <= 12) b += lineS(U(a[0]), a[2], U(c[0]), c[2], 'cab');
  }
  const socks = SOCKETS.filter(s => s.floor === 2 && s.y <= 6 && (!s.mount || s.mount === 'wall'));
  for (const s of socks) b += sockE(U(s.x), s, fs, s.z > 150 ? -1 : 1);
  b += marksS(xm, [[0, '±0,000 пол 2 этажа'], [P.winC, `≈${hz(P.winC)} центр окна`], ...socks.map(s => [s.z, `${hz(s.z)} ${s.id}`]),
    ...(tv ? [[tv.z0, `${hz(tv.z0)} низ ТВ`], [tv.z0 + tv.h, `${hz(tv.z0 + tv.h)} верх ТВ`]] : []), [210, '+2,100 кабели'], [W2, `${hz(W2)} верх стены, лента`]], fs);
  b += chainS([0, LEN2, U(STORE_X), U(RAIL_X), U(wx), ...(tv ? [U(tv.x + tv.w / 2), U(tv.x - tv.w / 2)] : []), ...socks.map(s => U(s.x))], 0, -fs * 1.5, fs * .62);
  b += dimS(0, 0, LEN2, 0, -fs * 3.2, dec(LEN2), fs * .7);
  return svgDoc('w2f', ...box, fs, b, 'Развёртка стены фасада 2 этажа');
}

/* 2 этаж: задняя стена, вид из зала — слева лестница, справа санузел */
export function wall2Back(){
  const fs = 20, zL = LAND_Z - H1, xm = LEN2 + T + 8;
  const box = [-T - 14, LEN2 + T + fs * 14, zL - fs * 4.4, W2 + fs * 2.4];
  const steps = [[0, zL], [SW, zL]];
  for (let k = 1; k <= UP_N; k++) { const x0 = SW + (k - 1) * D2, z = (LOW_N + k) * RISE - H1; steps.push([x0, z], [x0 + D2, z]); }
  let b = gridS(0, LEN2, zL, W2, 50);
  b += polyS([...steps, [LEN2, 0], [LEN2, W2], [0, W2]], 'fl') + plineS([...steps, [LEN2, 0]], 'thin');
  b += rectS(-T, zL - 6, 0, W2 + 6, 'w') + rectS(LEN2, -6, LEN2 + T, W2 + 6, 'w');
  b += textS(SW / 2, zL + fs * .7, 'площадка', 'sub', fs * .5) + textS(SW + 150, zL / 2 - fs * 2.2, 'верхний марш', 'sub', fs * .55, { rot: -Math.atan2(-zL, W1 - SW) * 180 / Math.PI });
  for (const p of PARTITIONS) if (p.floor === 2) b += rectS(p.x, 0, p.x + p.t, W2, 'wn') + textS(p.x + p.t / 2, W2 + fs * .8, `${p.id} — новая стена`, 'dt q', fs * .5);
  for (const c of CURTAINS) if (c.floor === 2) b += lineS(c.x - c.gap, 0, c.x - c.gap, W2, 'curt');
  for (const bm of BEAMS) b += rectS(bm.x0, BEAM_Z, bm.x1, W2, 'dash');
  // мебель и сантехника у стены
  for (const f of FURNITURE) if (f.floor === 2 && f.y > DEPTH2 - 80 && f.type !== 'shelf') {
    const w = f.rot % 180 ? f.d : f.w;
    b += rectS(f.x - w / 2, 0, f.x + w / 2, f.h || 72, 'fu') + textS(f.x, (f.h || 72) / 2, f.id, 'lbl in', fs * .5);
  }
  for (const f of FIXTURES) if (f.floor === 2 && f.w && f.y > DEPTH2 - 80) {
    const hh = f.type === 'wc' ? 42 : 85;
    b += rectS(f.x - f.w / 2, f.type === 'wc' ? 0 : 62, f.x + f.w / 2, hh, 'fx') + textS(f.x, hh + fs * .7, `${f.id} ${f.type === 'wc' ? 'унитаз' : 'раковина'}`, 'sub', fs * .5);
  }
  // трубы по стене и опуски в углу
  for (const p of PIPES) if (p.floor === 2) for (let i = 1; i < p.points.length; i++) {
    const a = p.points[i - 1], c = p.points[i];
    if (a[1] >= 436 && c[1] >= 436) b += lineS(a[0], a[2], c[0], c[2], PIPE_CLS[p.sys]);
  }
  for (const p of PIPES) if (p.floor === 1 && p.points.some(q => q[2] > H1)) { const q = p.points.find(t => t[2] > H1); b += lineS(q[0], q[2] - H1, q[0], zL, PIPE_CLS[p.sys]); }
  b += textS(SW + 10, 14 + fs * .9, 'В1 и К1Н — в коробе над маршем и площадкой', 'pNote', fs * .5, { anchor: 'start' });
  b += dimS(SW / 2, zL, SW / 2, 6, 0, cm(6 - zL), fs * .6, true);   // отметка площадки — расчёт по числу ступеней, не замер
  b += textS(22, zL / 2, 'В1 ↓, К1Н ↑', 'pNote', fs * .45, { rot: -90 });
  // электрика
  for (const l of LIGHTS_ALL) if (l.floor === 2 && l.kind === 'cove' && l.y > 400) b += lineS(l.x0, l.z, l.x1, l.z, 'cove') + textS((l.x0 + l.x1) / 2 - 110, l.z + fs * .7, `${l.id} — оранжевая лента`, 'ltT', fs * .5);
  for (const l of ELEC_LINES) if (l.floor === 2) for (let i = 1; i < l.points.length; i++) {
    const a = l.points[i - 1], c = l.points[i];
    if (a[1] >= 440 && c[1] >= 440) b += lineS(a[0], a[2], c[0], c[2], 'cab');
  }
  const socks = SOCKETS.filter(s => s.floor === 2 && s.y >= DEPTH2 - 6 && (!s.mount || s.mount === 'wall'));
  for (const s of socks) b += sockE(s.x, s, fs, 1);
  b += marksS(xm, [[zL, `≈${hz(zL)} площадка`], [0, '±0,000 пол 2 этажа'], [8, '+0,060 К1Н · +0,100 В1'], ...[...new Set(socks.map(s => s.z))].map(z => [z, `${hz(z)} розетки`]),
    [210, '+2,100 кабели'], [W2, `${hz(W2)} верх стены, лента`]], fs);
  b += chainS([0, SW, W1, STORE_X, LEN2, ...socks.map(s => s.x), ...FIXTURES.filter(f => f.floor === 2 && f.type === 'washbasin').map(f => f.x)], zL, -fs * 1.4, fs * .62);
  b += dimS(0, zL, LEN2, zL, -fs * 3.1, dec(LEN2), fs * .7);
  return svgDoc('w2b', ...box, fs, b, 'Развёртка задней стены 2 этажа');
}

/* 2 этаж: левая стена над лестницей, вид из зала поверх перил второго света — слева фасад, справа задняя стена */
export function wall2Left(){
  const fs = 14, zB = -160, xm = DEPTH2 + T + 8;
  const box = [-T - fs * 4.6, DEPTH2 + T + fs * 14, zB - fs * 3.6, W2 + fs * 2.4];
  let b = gridS(0, DEPTH2, zB, W2, 50);
  b += rectS(0, zB, DEPTH2, W2, 'fl') + rectS(-T, zB - 6, 0, W2 + 6, 'w') + rectS(DEPTH2, zB - 6, DEPTH2 + T, W2 + 6, 'w');
  b += textS(-T / 2, 60, 'фасад', 'onDark', fs * .6, { rot: -90 }) + textS(DEPTH2 + T / 2, 60, 'задняя стена', 'onDark', fs * .6, { rot: -90 });
  // лестница вдоль стены: ступени нижнего марша и площадка (ниже уровня пола 2 этажа)
  const st = [];
  for (let j = 0; j < STR_N; j++) { const y = WIND_Y + j * D1S, z = (WIND_N + j + 1) * RISE - H1; st.push([y, z], [Math.min(y + D1S, LOW_L), z]); }
  const vis = st.filter(q => q[1] >= zB);
  if (vis.length) b += plineS([...vis, [LOW_L, LAND_Z - H1], [DEPTH2, LAND_Z - H1]], 'tr');
  b += textS((LOW_L + DEPTH2) / 2, LAND_Z - H1 + fs * .7, 'площадка', 'sub', fs * .55) + textS(LOW_L - 150, LAND_Z - H1 + fs * .2, 'нижний марш', 'sub', fs * .55);
  b += lineS(0, 0, DEPTH2, 0, 'dash') + textS(8, fs * .6, 'уровень пола 2 этажа', 'sub', fs * .55, { anchor: 'start' });
  b += lineS(0, RAIL_H, FLIGHT_Y, RAIL_H, 'rail') + textS(FLIGHT_Y - 4, RAIL_H - fs * .65, `верх перил второго света ≈${hz(RAIL_H)} (оценка, перед стеной)`, 'sub', fs * .55, { anchor: 'end' });
  const ne = EQUIPMENT.find(e => e.kind === 'neon' && e.wall === 'left');
  if (ne) {
    const u0 = ne.y - ne.w / 2, u1 = ne.y + ne.w / 2, lh = ne.h / ne.lines.length;
    b += rectS(u0, ne.z0, u1, ne.z0 + ne.h, 'dash');
    ne.lines.forEach((t, i) => { b += textS(ne.y, ne.z0 + ne.h - lh * (i + .5), t, 'signT', lh * .8); });
    b += dimS(u0, ne.z0 + ne.h, u1, ne.z0 + ne.h, fs * .7, dec(ne.w), fs * .7) + dimS(u1, ne.z0, u1, ne.z0 + ne.h, -fs * .7, dec(ne.h), fs * .7);
    b += dimS(u0 - fs * 1.4, 0, u0 - fs * 1.4, ne.z0, 0, dec(ne.z0), fs * .7) + dimS(0, ne.z0 + ne.h / 2, u0, ne.z0 + ne.h / 2, 0, dec(u0), fs * .7);
    b += textS(ne.y, ne.z0 + ne.h + fs * 2.1, `${ne.id} — неоновая надпись «Coffee Exchange»`, 'sub', fs * .6);
  }
  for (const l of ELEC_LINES) for (let i = 1; i < l.points.length; i++) {
    const a = l.points[i - 1], c = l.points[i], dz = l.floor === 2 ? 0 : -H1;
    if (a[0] <= 8 && c[0] <= 8 && Math.max(a[2], c[2]) + dz > zB) b += lineS(a[1], Math.max(a[2] + dz, zB), c[1], Math.max(c[2] + dz, zB), 'cab');
  }
  for (const p of PIPES) if (p.floor === 1 && p.points.some(q => q[2] > H1)) { const q = p.points.find(t => t[2] > H1); b += lineS(q[1], q[2] - H1, q[1], LAND_Z - H1, PIPE_CLS[p.sys]); }
  const socks = SOCKETS.filter(s => s.floor === 2 && s.x <= 6 && (!s.mount || s.mount === 'wall'));
  for (const s of socks) b += sockE(s.y, s, fs, -1);
  const rt = ELEC_LINES.find(l => /стояк/.test(l.group));
  if (rt) b += textS(rt.points[0][1] - fs * .7, -55, 'кабели с 1 этажа', 'sub', fs * .5, { rot: -90 });
  b += marksS(xm, [[LAND_Z - H1, `≈${hz(LAND_Z - H1)} площадка`], [0, '±0,000 пол 2 этажа'], [RAIL_H, `≈${hz(RAIL_H)} верх перил`], ...(ne ? [[ne.z0, `${hz(ne.z0)} низ надписи`], [ne.z0 + ne.h, `${hz(ne.z0 + ne.h)} верх надписи`]] : []),
    ...socks.map(s => [s.z, `${hz(s.z)} ${s.id}`]), [210, '+2,100 кабели'], [W2, `${hz(W2)} верх стены`]], fs);
  b += chainS([0, DEPTH2, ...(ne ? [ne.y - ne.w / 2, ne.y + ne.w / 2] : []), ...socks.map(s => s.y), FLIGHT_Y], zB, -fs * 1.4, fs * .7);
  return svgDoc('w2l', ...box, fs, b, 'Развёртка левой стены 2 этажа над лестницей');
}

/* ---------- 2 этаж: план расстановки мебели с позициями и привязками ---------- */
export function furnPlan2(){
  const fs = 20, sp = buildSpec();
  const box = [-150, LEN2 + 150, -120, DEPTH2 + 120];
  let b = gridS(...box, 100) + polyS(slabPoly(), 'fl');
  b += rectS(SW, 0, RAIL_X, FLIGHT_Y, 'vd') + `<g class="faint">${stairS(false, fs, 'fp2', 'upper')}</g>` + lineS(RAIL_X, 0, RAIL_X, FLIGHT_Y, 'rail');
  sp.s2.forEach(w => { b += wallPolys(w); }); sp.inner.forEach(w => { b += wallPolys(w); });
  b += hall2S(fs, sp.wx, { pipes: false, lights: false });
  const ext = f => { const w = f.rot % 180 ? f.d : f.w, d = f.rot % 180 ? f.w : f.d; return { x0: f.x - w / 2, x1: f.x + w / 2, y0: f.y - d / 2, y1: f.y + d / 2 }; };
  const items = [...FURNITURE.filter(f => f.floor === 2), ...EQUIPMENT.filter(e => e.floor === 2 && e.d)];
  for (const f of items) { const e = ext(f); b += textS(e.x0 + 3, e.y1 - fs * .36, f.id, 'dt', fs * .46, { anchor: 'start' }); }
  const F = id => { const f = items.find(i => i.id === id); return f ? ext(f) : null; };
  const hall = items.filter(f => f.x < STORE_X).map(ext);
  // вдоль задней стены и вдоль фасада: цепочки по X
  const backRow = hall.filter(e => e.y1 > DEPTH2 - 80), frontRow = hall.filter(e => e.y0 < 40 && e.x0 < 600);
  b += chainS([W1, STORE_X, ...backRow.flatMap(e => [e.x0, e.x1])], DEPTH2, 74, fs * .7);
  b += chainS([RAIL_X, STORE_X, ...frontRow.flatMap(e => [e.x0, e.x1]), ...(F('М12') ? [F('М12').x0, F('М12').x1] : [])], 0, -72, fs * .7);
  // от стен по Y: кресла со столиком у перил, большой стол, диван, киоск
  const vch = (x, ys, off) => { const a = [...new Set(ys.map(v => Math.round(v * 10) / 10))].sort((p, q) => p - q); let o = ''; for (let i = 1; i < a.length; i++) if (a[i] - a[i - 1] >= 4) o += dimS(x, a[i - 1], x, a[i], off, dec(a[i] - a[i - 1]), fs * .7); return o; };
  if (F('М1') && F('М2') && F('М3')) b += vch(F('М1').x1, [0, F('М1').y1, F('М2').y0, F('М2').y1, F('М3').y0, F('М3').y1], -22);
  if (F('М12')) b += vch(F('М12').x0, [0, F('М12').y0, F('М12').y1], 26);
  if (F('М5')) b += vch(F('М5').x0, [F('М5').y1, back2(F('М5').x0)], 24) + (F('М6') ? vch(F('М6').x0, [F('М6').y1, F('М5').y0], 24) : '');
  if (F('О6')) b += vch(F('О6').x1, [F('О6').y0, F('О6').y1], -22) + dimS(RAIL_X, F('О6').y0, F('О6').x1, F('О6').y0, -16, dec(F('О6').x1 - RAIL_X), fs * .7);
  for (const dr of NEW_DOORS) if (dr.floor === 2) b += vch(STORE_X + STORE_T, [0, dr.from, dr.from + dr.width, STORE_Y + STORE_T, back2(STORE_X)], -44);
  return svgDoc('fp2', ...box, fs, b, 'План расстановки мебели 2 этажа');
}

/* ---------- стеллаж и рабочие столы: виды для листа мебели ---------- */
function rackViews(m){
  const w = 100, d = m.w, h = m.h || 200, n = 5;
  const lv = Array.from({ length: n }, (_, i) => 12 + i * (h - 14) / (n - 1));
  return {
    front: ox => rectS(ox, 0, ox + 3, h, 'fu') + rectS(ox + w - 3, 0, ox + w, h, 'fu') + lv.map(z => rectS(ox, z - 2, ox + w, z, 'fub')).join(''),
    side: ox => rectS(ox, 0, ox + 3, h, 'fu') + rectS(ox + d - 3, 0, ox + d, h, 'fu') + lv.map(z => rectS(ox, z - 2, ox + d, z, 'fub')).join(''),
    top: (ox, oy) => rectS(ox, oy, ox + w, oy + d, 'fu'), w, d, h,
  };
}
function workViews(m){
  const w = m.w, d = m.d, h = m.h || 86, t = 4;
  const legs = (ox, len) => rectS(ox + 2, 0, ox + 6, h - t, 'fu') + rectS(ox + len - 6, 0, ox + len - 2, h - t, 'fu') + rectS(ox + 2, 14, ox + len - 2, 17, 'fub');
  return { front: ox => rectS(ox, h - t, ox + w, h, 'fu') + legs(ox, w), side: ox => rectS(ox, h - t, ox + d, h, 'fu') + legs(ox, d),
    top: (ox, oy) => rectS(ox, oy, ox + w, oy + d, 'fu'), w, d, h };
}

/* ---------- легенда: знаки для листа «Условные обозначения» ---------- */
export function legendSymbol(kind){
  const s = (body, w = 60, h = 30) => `<svg class="plan lgs" viewBox="${-w / 2} ${-h / 2} ${w} ${h}" aria-hidden="true">${body}</svg>`;
  switch (kind) {
    case 'sock': return s(sockSym(0, -8, [0, 1], 9, {}));
    case 'sockW': return s(sockSym(0, -8, [0, 1], 9, { ip44: true }));
    case 'sockP': return s(sockSym(0, -8, [0, 1], 9, { kind: 'power' }));
    case 'sockB': return s(sockSym(0, 0, null, 9, {}));
    case 'switch': return s(switchSym(-6, -4, 9, 2));
    case 'panel': return s(panelSym(-14, -7, 14, 7));
    case 'ceiling': return s(lightSym({ kind: 'ceiling', x: 0, y: 0 }, 8));
    case 'edison': return s(lightSym({ kind: 'edison', x: 0, y: 0 }, 8));
    case 'strip': return s(lightSym({ kind: 'strip', x: 0, y: 0, len: 44 }, 8));
    case 'track': return s(lightSym({ kind: 'track', x: 0, y: 0, len: 46, spots: 4 }, 8));
    case 'cove': return s(lineS(-24, 0, 24, 0, 'cove'));
    case 'cable': return s(plineS([[-26, 0], [26, 0]], 'cab') + [-10, 10].map(x => plineS([[x - 3, 3], [x, 3], [x, -3], [x + 3, -3]], 'cabZ')).join(''));
    case 'cableL': return s(plineS([[-26, 0], [26, 0]], 'cabL'));
    case 'drop': return s(dropS(-12, -3, 10, false) + dropS(8, -3, 10, true));
    case 'tv': return s(rectS(-20, -3, 20, 3, 'tvR'));
    case 'pB': return s(lineS(-26, 0, 26, 0, 'pB'));
    case 'pK': return s(lineS(-26, 0, 26, 0, 'pK'));
    case 'pKn': return s(lineS(-26, 0, 26, 0, 'pKn'));
    case 'pump': return s(rectS(-12, -8, 12, 8, 'pumpR'));
    case 'filt': return s(rectS(-12, -6, 12, 6, 'filtR'));
    case 'riser': return s(`<circle class="pBSt" cx="-8" cy="0" r="3.2"/><circle class="pKnSt" cx="8" cy="0" r="3.2"/>`);
    case 'wallNew': return s(rectS(-22, -4, 22, 4, 'wn'));
    case 'dashed': return s(rectS(-22, -6, 22, 6, 'dash'));
    case 'curt': return s(plineS(Array.from({ length: 23 }, (_, i) => [-22 + i * 2, 2.5 * Math.sin(i / 8 * Math.PI * 2)]), 'curt'));
    case 'sec': return s(lineS(-24, 0, 24, 0, 'sec'));
    case 'est': return s(`<text class="dt q" x="0" y="0" font-size="11" text-anchor="middle" dominant-baseline="central">≈135</text>`);
    case 'sockOut': return s(sockSym(0, 0, null, 9, {}) + `<text class="skH" x="12" y="0" font-size="7" dominant-baseline="central">IP65</text>`);
    default: return '';
  }
}
