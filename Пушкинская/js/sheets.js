/* Чертежи для альбома документов (docs/): электрика ЭО и ЭМ, однолинейная схема щита, вода и канализация,
   развёртка стены бара, гостевой бар и мебель для мебельщиков, вывеска на фасаде.
   Всё строится из data/ через geometry.js, bar.js и engineering.js. Без 3D — можно звать из тестов.
   Обозначения на планах — по ГОСТ 21.210-2014, на схеме — по ГОСТ 2.702/2.755 (эскиз, расшифровка в легенде). */
import { W1, L1, T, F1, back1, SW, RAIL_X, FLIGHT_Y, LEN2, DEPTH2, H1, BACK_W, U_LOW, U_HIGH, LAND_Z, STAIR_T,
  slabPoly, buildSpec, cm, VEST_X0, VEST_X1, VEST_D, D, STORE_X, DOOR_U0, DOOR_U1, TRANSOM, ENTRY_H, FRAME, FACADE_Y } from './geometry.js';
import { r1, polyS, plineS, lineS, rectS, textS, dimS, gridS, wallPolys, stairS, svgDoc, dec, barS, hall2S, engS, wrapWords, lightsS, lightSym, equip1S } from './plans.js';
import { BAR_ITEMS, GUEST, TOP_ITEMS } from './bar.js';
import { SOCKETS, SWITCHES, GROUPS, PHASES, TOTAL, PANEL, LIGHT_TREE, LIGHT_IDS, CABLES, laneOf, edgeKeyOf, supply, wiring } from './engineering.js';
import { lines as ELEC_LINES } from '../data/elektrika.js';
import { pipes as PIPES, fixtures as FIXTURES } from '../data/santehnika.js';
import { equipment as EQUIPMENT } from '../data/oborudovanie.js';
import { models as MODELS, furniture as FURNITURE } from '../data/mebel.js';

const hz = z => `${z >= 0 ? '+' : '−'}${(Math.abs(z) / 100).toFixed(3).replace('.', ',')}`;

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
    for (const it of arr) { l = along(it) - prev < fs * 2.6 ? (l + 1) % 3 : 0; lvl.set(it.s.id, l); prev = along(it); }
  }
  let o = '';
  for (const { s, n } of list) {
    o += sockSym(s.x, s.y, n, r, s);
    const L = lvl.get(s.id) || 0, f = fs * .52;
    const g = GROUPS.find(q => q.id === s.group);
    const t1 = `${s.id}·${s.n || 1}${s.usb ? '+USB' : ''}`, t2 = `${g ? g.id : ''} ${hz(s.z)}${s.ip44 ? ' IP44' : ''}${s.kind === 'power' ? ' 32 А' : ''}`;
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
    o += switchSym(s.x, s.y, fs * .5, s.keys) + textS(s.x - fs * .7, s.y - fs * .2, `${s.id} ${hz(s.z)}`, 'skT', fs * .5, { anchor: 'end' });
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
      const q = offs(a, b, c.group);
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
    if (L > fs * 6) {
      const lab = n > 1 ? `гр.${set.map(g => g.replace('гр.', '')).join(', ')}` : set[0];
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
  if (q) o += textS(W1 - 14, q.y, `ТВ очереди, низ ${hz(q.z0)}`, 'tvT', fs * .5, { rot: -90 });
  return o;
}
function signS(fs){
  let o = '';
  for (const e of EQUIPMENT) if (e.kind === 'sign')
    o += rectS(e.x - e.w / 2, e.y - 4, e.x + e.w / 2, e.y, 'sign') + textS(e.x, e.y - 14, `вывеска «Coffee Exchange» ${e.w}×${e.h}, низ ${hz(e.z0)}`, 'sub', fs * .55);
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
    textS(p.x + d + fs * .4, p.y - fs * .4, hz(p.z), 'skH', fs * .5, { anchor: 'start' });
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
    b += mode === 'eo' ? lightTreeS(1) + lightsS(1, fs, true) + switchesS(1, fs) : cablesS(1, fs) + tvS(fs) + signS(fs) + socketsS(1, fs);
    b += panelS(1, fs);
    return svgDoc('e' + mode + '1', ...box, fs, b, (mode === 'eo' ? 'Освещение' : 'Розетки и силовые сети') + ' 1 этажа');
  }
  const fs = 20;
  box = [-150, LEN2 + 150, -70, DEPTH2 + 60];
  b = gridS(box[0], box[1], box[2], box[3], 100) + polyS(slabPoly(), 'fl');
  b += rectS(SW, 0, RAIL_X, FLIGHT_Y, 'vd') + `<g class="faint">${stairS(false, fs, 'e' + mode + 2, 'upper')}</g>` + lineS(RAIL_X, 0, RAIL_X, FLIGHT_Y, 'rail');
  sp.s2.forEach(w => { b += wallPolys(w); }); sp.inner.forEach(w => { b += wallPolys(w); });
  b += `<g class="faint">${hall2S(fs, sp.wx, { pipes: false, lights: false })}</g>`;
  b += mode === 'eo' ? lightTreeS(2) + lightsS(2, fs, true) + switchesS(2, fs) : cablesS(2, fs) + socketsS(2, fs);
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
    ['ΔU, %', g => g.spare ? '—' : String(g.du).replace('.', ',')],
    ['Номер группы', g => g.id],
    ['Розетки / светильники на плане', g => g.lights ? `${LIGHT_IDS}, ВК1–ВК3` : g.sockets.map(s => s.id).join(', ') || '—'],
  ];
  const rh = 24, nameH = 120, H = yTab + rows.length * rh + nameH + 70;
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
  s += t(bx + 12, 58, `Щит ${PANEL.id}: ${PANEL.name.toLowerCase()}, ${PANEL.system}`, 'slT', 13, 'start');
  [`Установленная мощность Руст = ${dec(TOTAL.kw)} кВт`, `Коэффициент спроса Кс = ${dec(TOTAL.kc)} (оценка)`,
   `Расчётная мощность Рр = ${dec(TOTAL.demand)} кВт при разрешённой ${TOTAL.limit} кВт`,
   ...PHASES.map(p => `${p.phase}: Руст ${dec(p.kw)} кВт, Рр ${dec(p.demand)} кВт, Iр ${dec(p.amps)} А`)]
    .forEach((str, i) => { s += t(bx + 12, 82 + i * 19, str, 'slS', 12, 'start'); });
  s += box(1000, 40, W - 1010, 160, 'slBox');
  s += t(1012, 58, 'Обозначения', 'slT', 13, 'start');
  [['QF', 'выключатель автоматический (главный)'], ['QFD', 'АВДТ (дифавтомат), 30 мА, тип A'], ['FV', 'УЗИП классов I+II+III'], ['PI', 'счётчик активной энергии'],
   ['KT', 'реле времени (вывеска)']]
    .forEach(([c, d], i) => { s += t(1012, 80 + i * 17, c, 'slC', 11.5, 'start') + t(1060, 80 + i * 17, d, 'slS', 11.5, 'start'); });
  // отходящие группы
  gs.forEach((g, i) => {
    const x = hw + cw * i + cw / 2, yp = bus[g.phase];
    s += `<circle class="slDot" cx="${x}" cy="${yp}" r="3"/>` + ln(x, yp, x, yDev);
    s += brk(x, yDev, /диф/.test(g.rcd));
    s += ln(x, yDev + 64, x, yTab);
    s += t(x + 16, yDev + 54, g.code, 'slC', 11, 'start');
  });
  // таблица
  const tw = hw + cw * gs.length;
  s += box(10, yTab, tw - 10, rows.length * rh + nameH, 'slTab');
  rows.forEach(([h, f], j) => {
    const y = yTab + j * rh;
    if (j) s += ln(10, y, tw, y, 'slGrid');
    s += t(18, y + rh / 2, h, 'slH', 11.5, 'start');
    gs.forEach((g, i) => {
      const x = hw + cw * i + cw / 2, v = String(f(g));
      s += t(x, y + rh / 2, v.length > 15 ? v.slice(0, 15) + '…' : v, g.spare ? 'slV spare' : 'slV', v.length > 11 ? 10 : 11.5);
    });
  });
  const yN = yTab + rows.length * rh;
  s += ln(10, yN, tw, yN, 'slGrid') + t(18, yN + nameH / 2, 'Наименование потребителя', 'slH', 11.5, 'start');
  gs.forEach((g, i) => {
    const x = hw + cw * i, lns = wrapWords(g.spare ? 'Резерв' : g.name, 14).slice(0, 7);
    lns.forEach((l, k) => { s += t(x + cw / 2, yN + 14 + k * 15, l, 'slV', 10.5); });
  });
  for (let i = 0; i <= gs.length; i++) s += ln(hw + cw * i, yTab, hw + cw * i, yN + nameH, 'slGrid');
  s += t(10, H - 40, `Сеть 3L+N+PE, групповые линии L+N+PE; N и PE на схеме отдельно не показаны (ГОСТ 21.613-2014). Проводка — ${wiring.type}; ${wiring.cable}, гр.1 — 3×4 мм².`, 'slN', 12, 'start');
  s += t(10, H - 20, 'Аппараты, сечения, Кс и cos φ — предложение эскиза; подтверждает проектировщик. Iр = Рр / (U·cos φ), ΔU = 2·L·I·ρ / (S·U), ρ = 0,0225 Ом·мм²/м.', 'slN', 12, 'start');
  return s + '</svg>';
}

/* ---------- вода и канализация ---------- */
const PIPE_CLS = { 'В1': 'pB', 'К1': 'pK', 'К1н': 'pKn' };
function pipesS(floor, fs, labels = true){
  let o = '';
  for (const p of PIPES) if (p.floor === floor) {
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
  b += textS(520, DEPTH2 + 40, 'В1 и К1н — одной прямой по задней стене на +0,100: за диванами и над верхним маршем, без подъёмов', 'pNote', fs * .45);
  b += textS(10, -30, '↓ в углу — вниз через отверстие в площадке, под мойку 1 этажа', 'pNote', fs * .45, { anchor: 'start' });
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
  b += textS(14, L1 + 22, 'стояк с 2 этажа: В1 Ø25 и К1н Ø32 — в углу, через площадку', 'pNote', fs * .62, { anchor: 'start' });
  b += textS(170, back1(170) - 16, 'В1 после фильтра: ринзер, кофемашина, льдогенератор, бойлер', 'pBT', fs * .55);
  b += textS(150, back1(150) + 10, 'К1 самотёком к сололифту, уклон ≈0,02', 'pKT', fs * .55);
  return svgDoc('v1', ...box, fs, b, 'Вода и канализация бара');
}

/* ---------- развёртка задней стены бара (вид из зала): X — вдоль стены, вверх — высота ---------- */
const TV_Z0 = EQUIPMENT.find(e => e.kind === 'tv' && e.wall === 'flight')?.z0 ?? 0;
export function barWall(){
  const fs = 9, box = [-40, BACK_W + 110, -30, 388];
  const soff = x => x < SW ? LAND_Z - STAIR_T : U_LOW + (x - SW) / (W1 - SW) * (U_HIGH - U_LOW);
  let b = gridS(box[0], BACK_W + 10, 0, 380, 50);
  b += lineS(-10, 0, BACK_W + 10, 0, 'thin');
  b += polyS([[0, 0], [BACK_W, 0], [BACK_W, soff(BACK_W)], [SW, soff(SW)], [SW, soff(0)], [0, soff(0)]], 'fl');
  b += plineS([[0, soff(0)], [SW, soff(0)], [SW, U_LOW], [BACK_W, soff(BACK_W)]], 'dash');
  b += textS(SW + 150, (U_LOW + U_HIGH) / 2 + 14, 'низ верхнего марша', 'sub', fs * .7, { rot: -Math.atan2(U_HIGH - U_LOW, W1 - SW) * 180 / Math.PI });
  for (const it of BAR_ITEMS) b += rectS(it.x0, 0, it.x1, it.h, 'eq') + textS((it.x0 + it.x1) / 2, it.h / 2, it.id, 'lbl in', fs * .75);
  for (const c of TOP_ITEMS) if (c.z0) b += rectS(c.x0, c.z0, c.x1, c.z0 + (c.h || 30), 'teq');
  for (const e of EQUIPMENT) if (e.kind === 'tv' && e.wall === 'flight') b += rectS(e.x - e.w / 2, e.z0, e.x + e.w / 2, e.z0 + e.h, 'tvR') + textS(e.x, e.z0 + e.h / 2, e.id, 'lbl in', fs * .7);
  b += lineS(4, 200, BACK_W - 4, 200, 'cab');
  for (const s of SOCKETS) if (s.floor === 1 && (s.y > back1(s.x) - 8 || s.mount === 'flight')) {
    b += lineS(s.x, 200, s.x, s.z + 4, 'cab');
    b += rectS(s.x - 3.5, s.z - 3.5, s.x + 3.5, s.z + 3.5, s.kind === 'power' ? 'skP' : s.ip44 ? 'skW' : 'sk');
    b += textS(s.x, s.z + (s.z > 150 ? 9 : -9), `${s.id}·${s.n}`, 'skT', fs * .55);
  }
  for (const p of PIPES) if (p.floor === 1) b += plineS(p.points.map(q => [q[0], Math.min(q[2], 370)]), PIPE_CLS[p.sys]);
  for (const f of FIXTURES) if (f.floor === 1 && f.w) b += rectS(f.x - f.w / 2, f.z0 || 0, f.x + f.w / 2, (f.z0 || 0) + f.h, f.type === 'pump' ? 'pumpR' : 'filtR');
  const mark = (z, lab) => lineS(BACK_W + 8, z, BACK_W + 20, z, 'dl') + textS(BACK_W + 23, z, lab, 'dt', fs * .7, { anchor: 'start' });
  b += mark(0, '±0,000 пол') + mark(15, '+0,150 вода') + mark(86, '+0,860 столешницы') + mark(110, '+1,100 розетки') +
       mark(TV_Z0, `${hz(TV_Z0)} низ ТВ`) + mark(200, '+2,000 кабель') + mark(U_LOW, `${hz(U_LOW)} низ марша`);
  b += dimS(0, 0, BACK_W, 0, -20, dec(BACK_W), fs * .85);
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
  b += dimS(g.x0, g.yTop, v.x0, g.yTop, -20, dec(v.x0 - g.x0), fs) + dimS(v.x0, g.yTop, v.x1, g.yTop, -20, dec(v.length), fs);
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
      b += rectS(a + ins.panel, 50, c, 52, 'shelfR') + rectS(a + 5, 52, a + 19, 56, 'eq') + rectS(a + 23, 52, a + 41, 57, 'eq');
      for (let k = 0; k < 10; k++) b += rectS(a + 4 + k * 4.3, 62, a + 7.6 + k * 4.3, 65.6, 'sk');
      b += textS((a + c) / 2, 71, 'блок 10 розеток Р9', 'skT', fs * .55) + textS((a + c) / 2, 30, 'роутер, мини-ПК', 'sub', fs * .55);
    } else if (z.hole) {
      const cx = (a + c) / 2, bw = ins.bin.w;
      b += rectS(cx - bw / 2, ins.plinth, cx + bw / 2, ins.plinth + ins.bin.h, 'binR') + rectS(cx - 5, ins.plinth + ins.bin.h, cx + 5, H - tT, 'binR');
      b += textS(cx, ins.plinth + ins.bin.h / 2, 'бак', 'sub', fs * .6);
    } else {
      for (const zs of ins.shelves) b += rectS(a + ins.panel, zs, c, zs + 2, 'shelfR');
      b += textS((a + c) / 2, 32, 'открытые полки', 'sub', fs * .55);
    }
  }
  b += rectS(U(g.x0) - ins.panel, ins.plinth, U(g.x0), H - tT, 'sheet');
  b += dimS(0, 0, g.length, 0, -22, cm(g.length), fs);
  b += dimS(U(v.x1), 0, U(v.x0), 0, -10, dec(v.length), fs * .85);
  for (const z of g.zones) b += dimS(U(z.x1), 0, U(z.x0), 0, -10, dec(z.x1 - z.x0), fs * .85);
  const R = U(g.x0) + 6;
  b += dimS(R, 0, R, ins.plinth, -8, ins.plinth, fs * .8) + dimS(R, 0, R, ins.shelves[1], -18, ins.shelves[1], fs * .8)
     + dimS(R, 0, R, H - tT, -28, H - tT, fs * .8) + dimS(R, 0, R, H, -38, H, fs * .8);
  b += dimS(-8, 0, -8, zVt, 12, cm(zVt), fs * .8);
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
export function furnSheet(){
  const fs = 9;
  const smallT = FURNITURE.filter(f => f.floor === 2 && f.type === 'table' && f.w < 150);
  const uniq = [...new Map(smallT.map(f => [`${f.w}×${f.d}`, f])).values()];
  const items = [
    ['Диван', MODELS.sofa, seatViews(MODELS.sofa, 'sofa')],
    ['Кресло', MODELS.armchair, seatViews(MODELS.armchair, 'arm')],
    ['Стул', MODELS.chair, seatViews(MODELS.chair, 'chair')],
    ['Большой стол', MODELS.bigTable, tableViews(MODELS.bigTable)],
    ...uniq.map(f => [`Столик ${f.w}×${f.d}`, f, tableViews({ ...f, h: f.note?.includes('низкий') ? 45 : 75 })]),
  ];
  let b = '', y = 0, x = 0, rowH = 0, top = 0;
  const W = 760;
  for (const [name, m, v] of items) {
    const need = v.w + v.d + v.w + 90;
    if (x + need > W) { x = 0; y -= rowH + 60; rowH = 0; }
    const ox = x, h = v.h;
    if (y === 0) top = Math.max(top, h + 30);
    b += `<g transform="translate(0 ${-y})">`;            // ряд: пол на высоте y
    b += v.front(ox) + v.side(ox + v.w + 30) + v.top(ox + v.w + v.d + 60, 0);
    b += dimS(ox, 0, ox + v.w, 0, -10, v.w, fs * .8) + dimS(ox, 0, ox, h, 10, h, fs * .8);
    b += dimS(ox + v.w + 30, 0, ox + v.w + 30 + v.d, 0, -10, v.d, fs * .8);
    if (v.sh) b += dimS(ox + v.w + 30 + v.d, 0, ox + v.w + 30 + v.d, v.sh, -8, v.sh, fs * .7);
    b += textS(ox, h + 22, name, 'lbl', fs, { anchor: 'start' }) + textS(ox, h + 11, (m.model || m.name || '').slice(0, 80), 'sub', fs * .6, { anchor: 'start' });
    b += textS(ox + v.w / 2, -24, 'спереди', 'sub', fs * .6) + textS(ox + v.w + 30 + v.d / 2, -24, 'сбоку', 'sub', fs * .6) + textS(ox + v.w + v.d + 60 + v.w / 2, -24, 'сверху', 'sub', fs * .6);
    b += '</g>';
    x += need; rowH = Math.max(rowH, Math.max(h, v.d) + 30);
  }
  return svgDoc('fv', -20, W + 20, y - 34, top, fs, b, 'Мебель — виды');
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
    b += dimS(sg.x - sg.w / 2 - 22, 0, sg.x - sg.w / 2 - 22, sg.z0, 0, sg.z0, fs);
  }
  b += dimS(x0, 0, xd, 0, -14, D.vestibule.doorWidth, fs * .85, true) + dimS(xd, 0, x1, 0, -14, dec(x1 - xd), fs * .85, true) + dimS(x0, 0, x1, 0, -28, dec(x1 - x0), fs * .85, true);
  b += dimS(x0 - 8, 0, x0 - 8, TRANSOM.z0 - fr, 8, D.vestibule.doorHeight, fs * .8, true);
  b += textS(box[0] + 4, box[3] - 14, 'Фасад у входа условно; размеры блока входа и вывески — оценка по фото владельца, замерить', 'sub', fs * .7, { anchor: 'start' });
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
    default: return '';
  }
}
