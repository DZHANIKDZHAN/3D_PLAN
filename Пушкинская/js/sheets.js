/* Чертежи для альбома документов (docs/): электрика ЭО и ЭМ, однолинейная схема щита, вода и канализация,
   развёртки задней стены бара, правой стены 1 этажа и стен 2 этажа, гостевой бар и мебель для мебельщиков,
   расстановка мебели 2 этажа, вывеска и узел фрамуги, знаки условных обозначений.
   Всё строится из data/ через geometry.js, bar.js и engineering.js. Без 3D — можно звать из тестов.
   Обозначения на планах — по ГОСТ 21.210-2014, на схеме — по ГОСТ 2.702/2.755 (эскиз, расшифровка в легенде). */
import { W1, L1, T, F1, back1, SW, RAIL_X, FLIGHT_Y, LEN2, DEPTH2, H1, BACK_W, U_LOW, U_HIGH, LAND_Z, STAIR_T,
  slabPoly, buildSpec, cm, VEST_X0, VEST_X1, VEST_D, D, STORE_X, DOOR_U0, DOOR_U1, TRANSOM, ENTRY_H, FRAME, FACADE_Y,
  SLAB, W2, P, winXabs, BEAMS, STORE_BEAMS, BEAM_Z, STORE_T, STORE_Y, back2, WIND_Y, WIND_N, STR_N, D1S, R as RISE, LOW_N, LOW_L, UP_N, D2, RAIL_H } from './geometry.js';
import { r1, polyS, plineS, lineS, rectS, textS, dimS, gridS, wallPolys, stairS, svgDoc, dec, barS, hall2S, engS, wrapWords, lightsS, lightSym, equip1S,
  PAPER, paperFs, Lc, ROOMS, roomTagS, hatchS, levelS, levelsS, labelLayer, baseLayer, basePlan, ctxS, outlineOf } from './plans.js';
import * as GEO from './geometry.js';          // для привязок tieWallS / tieFreeS (имена — через GEO.)
import { BAR_ITEMS, GUEST, TOP_ITEMS } from './bar.js';
import { SOCKETS, SWITCHES, GROUPS, PHASES, TOTAL, PANEL, LIGHT_TREE, LIGHT_IDS, CABLES, laneOf, edgeKeyOf, lineOfLight, supply, wiring, LIGHTS as LIGHTS_ALL, LIGHT_LINES } from './engineering.js';
import { lines as ELEC_LINES } from '../data/elektrika.js';
import { pipes as PIPES, fixtures as FIXTURES } from '../data/santehnika.js';
import { equipment as EQUIPMENT } from '../data/oborudovanie.js';
import { models as MODELS, furniture as FURNITURE } from '../data/mebel.js';
import { partitions as PARTITIONS, newDoors as NEW_DOORS, curtains as CURTAINS } from '../data/otdelka.js';
import { vkFlat, vkWhat, vkOwner, vkOwnerName, vkModel, vkZ, vkRisers, vkInlet, vkTags, pipeCodeS, slopeMarkS, vkSlope } from './vk-schemes.js';   // листы ВК
import { ovBandS, ovRiserS, ovGrilleS, ovFanS, ovValveS, ovArrowS, ovHoleS, ovSleeveS, ovZoneS } from './ov-sheets.js';   // знаки ОВ для легенды

const hz = z => `${z >= 0 ? '+' : '−'}${(Math.abs(z) / 100).toFixed(3).replace('.', ',')}`;
const n2 = v => String(Math.round(v * 100) / 100).replace('.', ',');

/* ---------- условные знаки ---------- */
/* Розетка штепсельная с защитным контактом (ГОСТ 21.210): полукруг диаметром к стене, от дуги — отвод
   с поперечной чертой (защитный контакт). Влагозащищённая — залитый полукруг. Блок в мебели — круг. */
export function sockSym(x, y, nrm, r, s){
  if (s.kind === 'box') return boxSym(x, y, r * .75);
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
/* Коробка подключения (клеммная), не розетка (kind 'box' в data/elektrika.js, например Р35 вентилятора ВВ1): квадрат с крестом —
   условный знак эскиза, расшифрован в легенде листа (boxP на плане, boxE на развёртке). h — половина стороны */
export function boxSym(x, y, h){
  return rectS(x - h, y - h, x + h, y + h, 'sk') + lineS(x - h, y - h, x + h, y + h, 'skL') + lineS(x - h, y + h, x + h, y - h, 'skL');
}
/* номер точки питания на чертеже: «Р4·2» — розетка и число гнёзд (tail — «+USB» и т. п.); коробка подключения — «Р35 коробка»:
   гнёзд у неё нет (js/engineering.js, BOXES) */
const sockId = (s, tail = '') => s.kind === 'box' ? `${s.id} коробка` : `${s.id}·${s.n || 1}${tail}`;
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
/* Камера видеонаблюдения — дополнительный знак (в ГОСТ 21.406 знака нет): корпус 4 × 2,5 мм бумаги с центром в (x, y)
   и объектив — треугольник 1,5 мм, раскрытый в сторону обзора aim (градусы против часовой от оси X, 90 — вглубь).
   r — размер знака Tp.sym (2 мм бумаги). Знак в легенде листа — этой же функцией. */
export function camSym(x, y, aim, r){
  const k = r / 2, a = aim * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
  const P = (s, t) => [x + (ux * s + nx * t) * k, y + (uy * s + ny * t) * k];
  return polyS([P(-2, -1.25), P(2, -1.25), P(2, 1.25), P(-2, 1.25)], 'cam') + polyS([P(2, 0), P(3.5, -1.1), P(3.5, 1.1)], 'camL');
}
/* Извещатель пожарный дымовой точечный (ГОСТ 28130-89, табл. 4, п. 4.11): квадрат 5 мм с ломаной «дым»;
   буква «А» справа — автономный (дополнение к знаку по п. 1.2, расшифровка в легенде по п. 1.5). r = Tp.sym. */
export function detSym(x, y, r){
  const k = r / 4, h = 5 * k, Z = [[.5, -3.8], [-1.5, -1.2], [.2, 1.2], [-1.7, 3.8]].map(([u, v]) => [x + (u - 1.2) * k, y - v * k]);
  return rectS(x - h, y - h, x + h, y + h, 'det') + plineS(Z, 'skL', 'fill="none"') + textS(x + 2.4 * k, y - 1.2 * k, 'А', 'detT', r * 1.1);
}
/* Подъём (up) или опуск проводки (ГОСТ 21.210, табл. 3, п. 3.1–3.2): точка со стрелкой */
const dropS = (x, y, r, up = false) => {
  const L = r * 1.1, a = [x + L * .7, y + L * .7], tip = up ? a : [x, y], base = up ? [x, y] : a;
  const ux = (tip[0] - base[0]) / L, uy = (tip[1] - base[1]) / L, h = r * .35;
  return `<circle class="drop" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(r * .22)}"/>` + lineS(base[0], base[1], tip[0], tip[1], 'skL') +
    polyS([tip, [tip[0] - ux * h - uy * h * .6, tip[1] - uy * h + ux * h * .6], [tip[0] - ux * h + uy * h * .6, tip[1] - uy * h - ux * h * .6]], 'drop');
};

/* ===================== Листы ЭО и ЭМ альбома, 04.12.2026 =====================
   Планы ЭО и ЭМ — на подоснове baseLayer (серые стены и лестница, номера помещений, серый контекст);
   предмет листа — чёрным: знаки, кабели, подписи (labelLayer — без наложений), привязки — цепочками в мм.
   Знаки и шрифты — в мм бумаги через paperFs(N): розетка — полукруг R 2 мм, выключатель — кружок Ø2,4 мм,
   светильник — Ø4 мм, линейные — в натуральную длину, щит — в натуральную величину (не меньше 3 × 6 мм).
   Подписи (задание альбома, B6): розетка «Р4·2» / «гр.4 · +1,100 · IP44» [/ «в мебели»]; светильник «Л7 · С5» /
   «8 Вт · +1,750»; выключатель «БВ1 · 6 кл.» / «+1,400 · С1–С6». Отметка — от чистого пола своего этажа, м.
   Кабели ЭМ: общий участок нескольких групп — одна линия с засечкой открытой прокладки и номерами групп у линии
   (ГОСТ 21.210, табл. 3); отметка участка пишется, только если он не на основной высоте трассы этажа. */

const flOf = (a, b) => (Math.min(a[2], b[2]) >= H1 - 1 ? 2 : 1);       // этаж участка кабеля (z — от пола 1 этажа)
const zLoc = (z, fl) => fl === 2 ? z - H1 : z;
const txtW = (str, size) => String(str).length * size * PAPER.ch;
const hitB = (p, q) => p[0] < q[2] && p[2] > q[0] && p[1] < q[3] && p[3] > q[1];
const segBox = (a, b, t) => [Math.min(a[0], b[0]) - t, Math.min(a[1], b[1]) - t, Math.max(a[0], b[0]) + t, Math.max(a[1], b[1]) + t];
const lenR = r => Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]);
const MOUNT_TXT = { counter: 'в мебели', flight: 'на раме ТВ', table: 'в столешнице', rail: 'на тумбе киоска', outside: 'на фасаде' };

/* номера подряд — диапазоном: «гр.1, 2, 4–7, 10»; each — приставка у каждого номера («С7, С8», «С1–С6») */
function numRange(nums, pre, each = false){
  const ns = [...new Set(nums)].filter(Number.isFinite).sort((a, b) => a - b), parts = [], f = n => each ? pre + n : String(n);
  for (let i = 0; i < ns.length; i++) {
    let j = i; while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++;
    parts.push(j === i ? f(ns[i]) : j === i + 1 ? `${f(ns[i])}, ${f(ns[j])}` : `${f(ns[i])}–${f(ns[j])}`); i = j;
  }
  return parts.length ? (each ? '' : pre) + parts.join(', ') : '';
}
const grpLab = ids => numRange([...ids].map(id => parseInt(String(id).replace(/^гр\./, ''), 10)), 'гр.');
const lineLab = ids => numRange([...ids].map(id => parseInt(String(id).replace(/^\D+/, ''), 10)), 'С', true);
/* подпись участка сети освещения: питание блока выключателей — «гр.10», световые линии — «С3–С6» */
const eoLab = ids => {
  const a = [...ids].map(String), lines = a.map(id => (id.match(/С(\d+)$/) || [])[1]).filter(Boolean).map(Number);
  return [a.some(id => !/С\d+$/.test(id)) ? 'гр.10' : '', numRange(lines, 'С', true)].filter(Boolean).join(', ');
};

/* занятые места готового SVG: рамки надписей <text> (с поворотом) и размерных линий — для раскладки подписей */
const TEXT_RE = /<text class="[^"]*" x="([-\d.]+)" y="([-\d.]+)" font-size="([\d.]+)" text-anchor="(\w+)" dominant-baseline="central"(?: transform="rotate\(([-\d.]+)[^"]*")?>([^<]*)<\/text>/g;
function textBoxes(svg){
  const out = [];
  for (const m of String(svg).matchAll(TEXT_RE)) {
    const x = +m[1], y = -m[2], fs = +m[3], w = txtW(m[6], fs), h = fs * 1.1, a = -(+(m[5] || 0)) * Math.PI / 180;
    const s0 = m[4] === 'start' ? 0 : m[4] === 'end' ? -w : -w / 2, d = [Math.cos(a), Math.sin(a)], n = [-d[1], d[0]];
    const pts = [[s0, -h / 2], [s0 + w, -h / 2], [s0, h / 2], [s0 + w, h / 2]].map(([s, t]) => [x + d[0] * s + n[0] * t, y + d[1] * s + n[1] * t]);
    out.push([Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))]);
  }
  return out;
}
const LINE_RE = /<line class="(?:dl|ldr)[^"]*" x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/g;
const lineBoxes = (svg, t) => [...String(svg).matchAll(LINE_RE)].map(m => segBox([+m[1], -m[2]], [+m[3], -m[4]], t));
/* номера помещений (кружок и имя под ним) — занятое место */
const roomBoxes = (fl, Tp) => ROOMS.filter(r => r.floor === fl).flatMap(r => {
  const [x, y] = r.at, rr = Tp.u(3.5), yn = y - rr - Tp.sub * .75, w = txtW(r.short, Tp.sub) / 2;
  return [[x - rr, y - rr, x + rr, y + rr], [x - w, yn - Tp.sub * .6, x + w, yn + Tp.sub * .6]];
});

/* Наложение отрезков: segs [{ a, b, id, z }] → прямые участки { a, b, ids, z }. Отрезки одной прямой (горизонталь
   или вертикаль на одной высоте z) режутся по всем концам; кусок получает все id, что его покрывают; соседние куски
   с тем же набором сливаются. Так каждый общий участок рисуется один раз. Косые отрезки — как есть. */
function overlayRuns(segs){
  const groups = new Map(), out = [];
  for (const s of segs) {
    const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1];
    if (Math.hypot(dx, dy) < .5) continue;
    const hor = Math.abs(dy) < .5, ver = Math.abs(dx) < .5;
    if (!hor && !ver) { out.push({ a: s.a, b: s.b, ids: new Set([s.id]), z: s.z }); continue; }
    const c = hor ? s.a[1] : s.a[0], p = hor ? [s.a[0], s.b[0]] : [s.a[1], s.b[1]];
    const k = `${hor ? 'h' : 'v'}|${Math.round(c * 2) / 2}|${Math.round(s.z ?? 0)}`;
    if (!groups.has(k)) groups.set(k, { hor, c, z: s.z, list: [] });
    groups.get(k).list.push([Math.min(...p), Math.max(...p), s.id]);
  }
  for (const { hor, c, z, list } of groups.values()) {
    const ts = [...new Set(list.flatMap(([p, q]) => [p, q]).map(v => Math.round(v * 10) / 10))].sort((p, q) => p - q);
    const P = t => hor ? [t, c] : [c, t];
    let cur = null;
    for (let i = 1; i < ts.length; i++) {
      const m = (ts[i - 1] + ts[i]) / 2, ids = new Set(list.filter(([p, q]) => p <= m && q >= m).map(e => e[2]));
      if (!ids.size) { if (cur) out.push(cur); cur = null; continue; }
      const key = [...ids].sort().join('|');
      if (cur && cur.key === key) { cur.b = P(ts[i]); continue; }
      if (cur) out.push(cur);
      cur = { a: P(ts[i - 1]), b: P(ts[i]), ids, z, key };
    }
    if (cur) out.push(cur);
  }
  return out;
}
/* Участки одной прямой (одна горизонталь или вертикаль на одной высоте), идущие подряд, — одна линия для подписи
   с номерами всех её групп: группы уходят с неё спусками к своим розеткам (у розетки — номер группы). */
function mergeLines(runs){
  const out = [], groups = new Map();
  for (const r of runs) {
    const hor = Math.abs(r.b[1] - r.a[1]) < .5, ver = Math.abs(r.b[0] - r.a[0]) < .5;
    if (!hor && !ver) { out.push({ a: r.a, b: r.b, ids: new Set(r.ids), z: r.z }); continue; }
    const k = `${hor ? 'h' : 'v'}|${r1(hor ? r.a[1] : r.a[0])}|${r.z}`;
    if (!groups.has(k)) groups.set(k, { hor, c: hor ? r.a[1] : r.a[0], z: r.z, list: [] });
    groups.get(k).list.push(r);
  }
  for (const { hor, c, z, list } of groups.values()) {
    const P = t => hor ? [t, c] : [c, t], q = p => hor ? p[0] : p[1];
    let cur = null;
    for (const r of list.map(r => ({ a: Math.min(q(r.a), q(r.b)), b: Math.max(q(r.a), q(r.b)), ids: r.ids })).sort((x, y) => x.a - y.a)) {
      if (cur && r.a <= cur.b + .6) { cur.b = Math.max(cur.b, r.b); r.ids.forEach(i => cur.ids.add(i)); continue; }
      if (cur) out.push(cur);
      cur = { a: r.a, b: r.b, ids: new Set(r.ids) };
    }
    if (cur) out.push(cur);
    for (const m of out) if (typeof m.a === 'number') { m.a = P(m.a); m.b = P(m.b); m.z = z; }
  }
  return out;
}
/* участки кабелей этажа из CABLES (z — от пола своего этажа); pred — какие кабели */
function cableSegs(fl, pred = () => true){
  const seen = new Set(), segs = [];
  for (const c of CABLES) if (pred(c)) for (const p of c.paths) for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i];
    if (flOf(a, b) !== fl || Math.hypot(b[0] - a[0], b[1] - a[1]) < .5) continue;
    const k = `${edgeKeyOf(a, b)}#${c.id}`; if (seen.has(k)) continue; seen.add(k);
    segs.push({ a: [a[0], a[1]], b: [b[0], b[1]], id: c.id, z: zLoc(Math.min(a[2], b[2]), fl) });
  }
  return segs;
}
/* стояки кабелей между этажами: точка в плане и набор кабелей */
function cableRisers(pred = () => true){
  const m = new Map();
  for (const c of CABLES) if (pred(c)) for (const p of c.paths) for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > .5 || Math.min(a[2], b[2]) >= H1 - 1 || Math.max(a[2], b[2]) < H1 - 1) continue;
    const k = `${a[0]},${a[1]}`; if (!m.has(k)) m.set(k, { x: a[0], y: a[1], ids: new Set() }); m.get(k).ids.add(c.id);
  }
  return [...m.values()];
}
/* середина помещения — куда ставить подписи свободных точек */
const centerOf = (fl, x, y) => fl === 1 ? [W1 / 2, L1 / 2] : x <= STORE_X ? [(RAIL_X + STORE_X) / 2, DEPTH2 / 2]
  : [(STORE_X + LEN2) / 2, y < STORE_Y ? STORE_Y / 2 : (STORE_Y + DEPTH2) / 2];
const dirTo = (fl, x, y) => { const c = centerOf(fl, x, y), dx = c[0] - x, dy = c[1] - y, l = Math.hypot(dx, dy); return l < 1 ? [1, 0] : [dx / l, dy / l]; };
/* стороны участка кабеля для его подписи: у стены — только в помещение; в середине помещения — сначала к середине, потом другая */
function sidesOf(fl, r){
  const L = lenR(r), d = [(r.b[0] - r.a[0]) / L, (r.b[1] - r.a[1]) / L], n = [-d[1], d[0]], m = [(r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2];
  const f = faceOf(fl, m[0], m[1], 15), wall = f && Math.abs(f.face.n[0] * n[0] + f.face.n[1] * n[1]) > .7;
  let ref = wall ? f.face.n : null;
  if (!ref) { const c = centerOf(fl, m[0], m[1]); ref = [c[0] - m[0], c[1] - m[1]]; }
  const a = n[0] * ref[0] + n[1] * ref[1] >= 0 ? n : [-n[0], -n[1]];
  return wall ? [a] : [a, [-a[0], -a[1]]];
}
/* Подписи участков кабелей: runs [{ a, b, text, sides }] (координаты чертежа). Длинные — первыми; подпись — вдоль участка,
   в 1,2 мм от линии, не на занятом месте (o.over — на сколько мм может выйти за концы); одинаковые подписи — не ближе
   o.rep мм (60) друг к другу. → { s, boxes, missed — участки, которым места не нашлось } */
function runLabels(runs, Tp, obst, o = {}){
  const size = o.size ?? Tp.sub, gap = Tp.u(1.2), rep = Tp.u(o.rep ?? 60), h = size * 1.15, placed = [], missed = [], ov = Tp.u(o.over ?? 0);
  let s = '';
  for (const r of [...runs].filter(r => r.text).sort((p, q) => lenR(q) - lenR(p))) {
    const L = lenR(r), w = txtW(r.text, size) + Tp.u(1);
    if (L < Tp.u(o.min ?? 8)) continue;
    if (L + 2 * ov < w) { missed.push(r); continue; }
    const d = [(r.b[0] - r.a[0]) / L, (r.b[1] - r.a[1]) / L], hor = Math.abs(d[0]) >= Math.abs(d[1]);
    const sides = r.sides || [[-d[1], d[0]]], k = L > rep * 1.5 ? Math.round(L / rep) : 1, step = L / k;
    for (let i = 0; i < k; i++) {
      const want = (i + .5) * step, cands = [];
      for (let t = w / 2 - ov; t <= L - w / 2 + ov + 1e-6; t += Tp.u(2)) if (Math.abs(t - want) <= step / 2 + ov + 1e-6) cands.push(t);
      if (!cands.length) cands.push(want);
      cands.sort((p, q) => Math.abs(p - want) - Math.abs(q - want));
      let done = false;
      for (const t of cands) {
        for (const n of sides) {
          const off = gap + h / 2, c = [r.a[0] + d[0] * t + n[0] * off, r.a[1] + d[1] * t + n[1] * off];
          const b = hor ? [c[0] - w / 2, c[1] - h / 2, c[0] + w / 2, c[1] + h / 2] : [c[0] - h / 2, c[1] - w / 2, c[0] + h / 2, c[1] + w / 2];
          if (obst.some(q => hitB(q, b)) || placed.some(p => hitB(p.b, b))) continue;
          if (placed.some(p => p.text === r.text && Math.hypot(p.c[0] - c[0], p.c[1] - c[1]) < rep)) continue;
          s += textS(c[0], c[1], r.text, o.cls || 'tgS', size, { rot: hor ? 0 : -90 });
          placed.push({ b, c, text: r.text }); done = true; break;
        }
        if (done) break;
      }
      if (!done && i === 0) missed.push(r);
    }
  }
  return { s, boxes: placed.map(p => p.b), missed };
}
/* засечка открытой прокладки (ГОСТ 21.210, табл. 3, п. 2.1) — одна на прямой участок от 12 мм, не на знаках и подписях */
function zMarks(runs, Tp, obst){
  const h = Tp.u(1); let s = '';
  for (const r of runs) {
    const L = lenR(r); if (L < Tp.u(12)) continue;
    const t = [(r.b[0] - r.a[0]) / L, (r.b[1] - r.a[1]) / L], n = [-t[1], t[0]];
    for (const f of [.5, .38, .62, .25, .75]) {
      const c = [r.a[0] + t[0] * L * f, r.a[1] + t[1] * L * f], b = [c[0] - h * 1.4, c[1] - h * 1.4, c[0] + h * 1.4, c[1] + h * 1.4];
      if (obst.some(q => hitB(q, b))) continue;
      s += plineS([[c[0] - t[0] * h + n[0] * h, c[1] - t[1] * h + n[1] * h], [c[0] + n[0] * h, c[1] + n[1] * h],
        [c[0] - n[0] * h, c[1] - n[1] * h], [c[0] + t[0] * h - n[0] * h, c[1] + t[1] * h - n[1] * h]], 'cabZ', 'fill="none"');
      break;
    }
  }
  return s;
}
/* подпись розетки на плане: «Р4·2» / «гр.4 · +1,100 · IP44» / где стоит, если не на стене */
function sockTag(s, Tp){
  const l2 = [s.group, hz(s.z), s.kind === 'power' ? '32 А' : s.ip44 ? 'IP44' : s.mount === 'outside' ? 'IP65' : ''].filter(Boolean).join(' · ');
  const l3 = MOUNT_TXT[s.mount];
  return [[sockId(s, s.usb ? '+USB' : ''), 'tg', Tp.tag], [l2, 'tgS', Tp.sub], ...(l3 ? [[l3, 'tgS', Tp.sub]] : [])];
}
const lightH = p => p.mount === 'soffit' ? 'по низу марша' : p.z ? hz(p.z) : 'потолок';
const inItem = (p, f) => { const a = -(f.rot || 0) * Math.PI / 180, dx = p.x - f.x, dy = p.y - f.y;
  return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= f.w / 2 && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= (f.d ?? f.w) / 2; };

/* Привязки светильников: ряд (|Δy| ≤ 5 см, одна зона) — цепочка вдоль ряда и размер до ближней поперечной грани;
   колонка (|Δx| ≤ 5 см) — цепочка поперёк и размер до ближней боковой грани; одиночный — два размера до ближайших граней. */
function tieLightsS(fl, pts, Tp){
  const zone = p => freeFaces(fl, p.x, p.y).n.join('|'), fs = Tp.dfs, opt = { gap: Tp.u(1), over: Tp.u(2) }, rest = [...pts];
  const take = (key, tol) => {
    const out = [];
    for (const p of [...rest].sort((a, b) => a[key] - b[key])) {
      const g = out.find(q => Math.abs(q.v - p[key]) <= tol && q.z === zone(p));
      if (g) g.pts.push(p); else out.push({ v: p[key], z: zone(p), pts: [p] });
    }
    const multi = out.filter(g => g.pts.length > 1);
    multi.forEach(g => g.pts.forEach(p => rest.splice(rest.indexOf(p), 1)));
    return multi;
  };
  let s = '';
  for (const g of take('y', 5)) {
    const yr = g.pts.reduce((a, p) => a + p.y, 0) / g.pts.length, F = freeFaces(fl, g.pts[0].x, yr);
    s += tieChainS([F.x0, yr], [F.x1, yr], [0, F.x1 - F.x0, ...g.pts.map(p => p.x - F.x0)], -Tp.u(4), Tp);
    const p0 = [...g.pts].sort((a, b) => a.x - b.x)[0], back = F.y1 - yr < yr - F.y0;
    s += dimS(p0.x, back ? F.y1 : F.y0, p0.x, yr, 0, dec(back ? F.y1 - yr : yr - F.y0), fs, false, opt);
  }
  for (const g of take('x', 5)) {
    const xc = g.pts.reduce((a, p) => a + p.x, 0) / g.pts.length, p0 = [...g.pts].sort((a, b) => a.y - b.y)[0], F = freeFaces(fl, xc, p0.y);
    const right = F.x1 - xc < xc - F.x0;
    s += tieChainS([xc, F.y0], [xc, F.y1], [0, F.y1 - F.y0, ...g.pts.map(p => p.y - F.y0)], right ? -Tp.u(4) : Tp.u(4), Tp);
    s += dimS(right ? F.x1 : F.x0, p0.y, xc, p0.y, 0, dec(right ? F.x1 - xc : xc - F.x0), fs, false, opt);
  }
  for (const p of rest) {
    const t = freeTies(fl, p.x, p.y);
    if (t.x.d > .5) s += dimS(t.x.at, p.y, p.x, p.y, 0, dec(t.x.d), fs, false, opt);
    if (t.y.d > .5) s += dimS(p.x, t.y.at, p.x, p.y, 0, dec(t.y.d), fs, false, opt);
  }
  return s;
}

/* План ЭО (mode 'eo': светильники, выключатели, сеть гр.10 и световые линии, щит) или ЭМ ('em': розетки и выводы,
   кабели групп, стояк, щит; серым — потребители розеток с номерами). o.scale — N из 1:N (по умолчанию 25 и 40). */
export function elecPlan(floor = 1, mode = 'em', o = {}){
  const fl = floor === 2 ? 2 : 1, eo = mode === 'eo', N = o.scale || (fl === 1 ? 25 : 40);
  const tbl = fl === 2 && SOCKETS.find(s => s.floor === 2 && s.mount === 'table');
  const big = tbl && FURNITURE.find(f => f.floor === 2 && f.type === 'table' && inItem(tbl, f));
  const ctx = eo ? (fl === 1 ? ['barLine', 'guest'] : ['tablesLit'])
    : fl === 1 ? ['consumers', 'guest'] : ['consumers', ...(big ? [{ ids: [big.id], label: true }] : [])];
  const B = baseLayer(fl, { scale: N, style: 'trade', rooms: true, ctx, id: `e${eo ? 'eo' : 'em'}${fl}` }), Tp = B.T, box = B.box, L = labelLayer(Tp, box);
  const obst = [...roomBoxes(fl, Tp), ...textBoxes(B.ctx)], symB = [], zones = [];
  let cab = '', sym = '', ties = '', runs = [], lines = [];
  // щит
  let pnl = null;
  if (PANEL.floor === fl) {
    const p = PANEL, d = Math.max(p.d || 15, Tp.u(3)), w = Math.max(p.w, Tp.u(6));
    sym += panelSym(p.x, p.y - w / 2, p.x + d, p.y + w / 2);
    pnl = { x: p.x + d / 2, y: p.y, r: Math.max(d, w) / 2 };
  }
  if (eo) {
    const segs = cableSegs(fl, c => c.group === 'гр.10');
    for (const [p, q, lid] of LIGHT_TREE[fl] || [])          // световые линии — по месту, условно двумя отрезками
      segs.push({ a: [p[0], p[1]], b: [q[0], p[1]], id: lid, z: -1 }, { a: [q[0], p[1]], b: [q[0], q[1]], id: lid, z: -1 });
    runs = overlayRuns(segs);
    for (const r of runs) cab += plineS([r.a, r.b], 'cabL', 'fill="none"');
    lines = mergeLines(runs);
    for (const r of lines) { r.text = eoLab(r.ids); r.sides = sidesOf(fl, r); }
    const r = Tp.u(2);
    for (const p of LIGHTS_ALL.filter(l => l.floor === fl)) {
      const lines = [[`${p.id} · ${lineOfLight(p.id)}`, 'tg', Tp.tag], [`${p.power} Вт · ${lightH(p)}`, 'tgS', Tp.sub]];
      if (p.kind === 'cove') {                               // лента по верху стены — линия в 1,5 мм от стены
        const yy = p.y < DEPTH2 / 2 ? p.y + Tp.u(1.5) : p.y - Tp.u(1.5);
        sym += lineS(p.x0, yy, p.x1, yy, 'cove');
        obst.push(segBox([p.x0, yy], [p.x1, yy], Tp.u(.6)));
        L.add({ x: p.x0 + (p.x1 - p.x0) * .3, y: yy, lines, dir: [0, p.y < DEPTH2 / 2 ? 1 : -1], symR: Tp.u(.6), id: p.id, offsets: [2, 5, 9, 14, 20] });
        continue;
      }
      sym += lightSym(p, r);
      if (p.len) {
        const hh = r * .45, c = centerOf(fl, p.x, p.y);
        symB.push([p.x - p.len / 2, p.y - hh, p.x + p.len / 2, p.y + hh]); obst.push(symB.at(-1));
        L.add({ x: p.x, y: p.y, lines, dir: [0, c[1] >= p.y ? 1 : -1], symR: hh, id: p.id, offsets: [2, 5, 9, 14, 20, 27] });
      } else {
        const rr = r * (p.kind === 'edison' ? 1.45 : 1.05);
        symB.push([p.x - rr, p.y - rr, p.x + rr, p.y + rr]);
        L.add({ x: p.x, y: p.y, lines, dir: dirTo(fl, p.x, p.y), symR: rr, id: p.id, offsets: [2, 5, 9, 14, 20, 27] });
      }
    }
    for (const sw of SWITCHES.filter(s => s.floor === fl)) {
      const rr = Tp.u(1.2) / .55, f = faceOf(fl, sw.x, sw.y, 10);
      sym += switchSym(sw.x, sw.y, rr, sw.keys);
      symB.push([sw.x - rr * 2.2, sw.y - rr * 2.2, sw.x + rr * 2.2, sw.y + rr * 2.2]);
      L.add({ x: sw.x, y: sw.y, lines: [[`${sw.id} · ${sw.keys} кл.`, 'tg', Tp.tag], [`${hz(sw.z)} · ${lineLab(LIGHT_LINES.filter(l => l.sw === sw.id).map(l => l.id))}`, 'tgS', Tp.sub]],
        dir: f ? f.face.n : dirTo(fl, sw.x, sw.y), symR: rr * 2.2, id: sw.id, offsets: [2, 5, 9, 14, 20] });
    }
    const pts = [];
    for (const p of LIGHTS_ALL.filter(l => l.floor === fl && l.kind !== 'cove'))
      if (p.len) pts.push({ x: p.x - p.len / 2, y: p.y, id: p.id }, { x: p.x + p.len / 2, y: p.y, id: p.id }); else pts.push({ x: p.x, y: p.y, id: p.id });
    ties += tieLightsS(fl, pts, Tp) + tieWallS(fl, SWITCHES.filter(s => s.floor === fl).map(s => ({ x: s.x, y: s.y, id: s.id })), Tp, { total: false });
    for (const p of LIGHTS_ALL.filter(l => l.floor === fl && l.kind === 'cove')) {      // начало и конец ленты — цепочкой вдоль стены
      const f = faceOf(fl, (p.x0 + p.x1) / 2, p.y, 10); if (!f) continue;
      const F = f.face, tt = x => (x - F.a[0]) * F.d[0] + (p.y - F.a[1]) * F.d[1];
      ties += tieChainS(F.a, F.b, [0, F.L, tt(p.x0), tt(p.x1)], F.inner ? Tp.ch1 : -(F.t + Tp.ch1), Tp);
    }
  } else {
    runs = overlayRuns(cableSegs(fl));
    const byZ = new Map(); for (const r of runs) byZ.set(r.z, (byZ.get(r.z) || 0) + lenR(r));
    const zMain = [...byZ].sort((p, q) => q[1] - p[1])[0]?.[0];
    for (const r of runs) cab += plineS([r.a, r.b], 'cab run', 'fill="none"');
    lines = mergeLines(runs);
    for (const r of lines) { r.text = grpLab(r.ids) + (r.z !== zMain ? ` · ${hz(r.z)}` : ''); r.sides = sidesOf(fl, r); }
    const r = Tp.u(2);
    for (const s of SOCKETS.filter(q => q.floor === fl)) {
      const wall = !s.mount || s.mount === 'wall', f = wall ? faceOf(fl, s.x, s.y, 8) : null, n = f ? f.face.n : null;
      const dir = n || (s.mount === 'outside' ? [0, -1] : dirTo(fl, s.x, s.y));
      sym += sockSym(s.x, s.y, n, r, s);
      symB.push([s.x - r * 1.8, s.y - r * 1.8, s.x + r * 1.8, s.y + r * 1.8]);
      const zc = [s.x + dir[0] * Tp.u(9), s.y + dir[1] * Tp.u(9)];
      zones.push([zc[0] - Tp.u(9), zc[1] - Tp.u(4), zc[0] + Tp.u(9), zc[1] + Tp.u(4)]);   // место под подпись розетки
      L.add({ x: s.x, y: s.y, lines: sockTag(s, Tp), dir, symR: r * 1.8, id: s.id, offsets: [2, 5, 9, 14, 20, 27] });
    }
    // привязки: розетки на стенах — цепочками; задняя стена бара 1 этажа — на развёртке (там тесно); в мебели — один размер до ближней стены
    const onWall = SOCKETS.filter(s => s.floor === fl && (!s.mount || s.mount === 'wall'))
      .filter(s => !(fl === 1 && faceOf(1, s.x, s.y, 8)?.face.name === 'задняя стена'));
    ties += tieWallS(fl, onWall.map(s => ({ x: s.x, y: s.y, id: s.id })), Tp);
    for (const s of SOCKETS.filter(q => q.floor === fl && q.mount && q.mount !== 'wall' && q.mount !== 'outside')) {
      const t = freeTies(fl, s.x, s.y), q = t.x.d <= t.y.d ? t.x : t.y, opt = { gap: Tp.u(1), over: Tp.u(2) };
      if (q.d > .5) ties += q === t.x ? dimS(q.at, s.y, s.x, s.y, 0, dec(q.d), Tp.dfs, false, opt) : dimS(s.x, q.at, s.x, s.y, 0, dec(q.d), Tp.dfs, false, opt);
    }
  }
  // щит — подпись раньше стояка: у левой стены тесно
  if (pnl) L.add({ x: pnl.x, y: pnl.y, lines: [[PANEL.id, 'tg', Tp.tag], [`низ ≈${hz(PANEL.z)}`, 'tgS', Tp.sub]], dir: [1, 0], symR: 0, id: PANEL.id, offsets: [3, 6, 9, 14, 20, 27, 35] });
  // стояк между этажами
  for (const rz of cableRisers(eo ? c => c.group === 'гр.10' : undefined)) {
    sym += dropS(rz.x, rz.y, Tp.u(2.5), fl === 1);
    L.add({ x: rz.x, y: rz.y, lines: [[fl === 1 ? 'подъём на 2 этаж' : 'кабели с 1 этажа', 'tgS', Tp.sub], [eo ? eoLab(rz.ids) : grpLab(rz.ids), 'tgS', Tp.sub]],
      dir: [1, 0], symR: Tp.u(2.5), id: 'стояк', offsets: [2, 5, 9, 14, 20, 27, 35, 44] });
  }
  const cabB = runs.map(r => segBox(r.a, r.b, Tp.u(.5)));
  obst.push(...textBoxes(ties), ...lineBoxes(ties, Tp.u(.3)), ...cabB);
  if (pnl) obst.push([pnl.x - pnl.r, pnl.y - pnl.r, pnl.x + pnl.r, pnl.y + pnl.r]);
  const rl = runLabels(lines, Tp, [...obst, ...symB, ...zones], { min: 10, over: 6 });
  for (const b of [...obst, ...rl.boxes]) L.obstacle(b);
  for (const r of rl.missed) if (lenR(r) >= Tp.u(15))        // длинной линии без места для подписи — подпись на выноске
    L.add({ x: (r.a[0] + r.b[0]) / 2, y: (r.a[1] + r.b[1]) / 2, lines: [[r.text, 'tgS', Tp.sub]], dir: r.sides[0], symR: Tp.u(.4), id: r.text, leader: true, offsets: [4, 8, 13, 19, 26, 34] });
  const tags = L.render();
  const zm = eo ? '' : zMarks(lines, Tp, [...symB, ...L.placed, ...rl.boxes]);
  return B.svg(cab + zm + sym + ties + rl.s + tags, `${eo ? 'Освещение' : 'Розетки и силовые сети'} ${fl} этажа`);
}

/* ---------- развёртки стен для листов ЭМ и ТХ (вид из помещения): u — вдоль стены, z — отметка ---------- */
/* розетка на развёртке — вид спереди: квадрат 3 мм с кружком Ø2 мм; влагозащищённая и силовая — тёмный квадрат */
function sockFrontS(u, z, s, Tp){
  const h = Tp.u(1.5);
  return rectS(u - h, z - h, u + h, z + h, s.kind === 'power' ? 'skP' : s.ip44 ? 'skW' : 'sk') + `<circle class="skC" cx="${r1(u)}" cy="${r1(-z)}" r="${r1(Tp.u(1))}"/>`;
}
/* кабели CABLES на развёртке: on(a, b) — участок на этой стене, Pf(p) — [u, z]; zLim(u) — [низ, верх] видимой стены
   (стояк обрезается). → { runs, rises: [{ u, ids }] } */
function elevCables(on, Pf, zLim){
  const segs = [], seen = new Set(), rises = new Map();
  for (const c of CABLES) for (const p of c.paths) for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i]; if (!on(a, b)) continue;
    let A = Pf(a), Bq = Pf(b);
    if (zLim) { const [lo, hi] = zLim(A[0]); A = [A[0], Math.min(hi, Math.max(lo, A[1]))]; Bq = [Bq[0], Math.min(hi, Math.max(lo, Bq[1]))]; }
    if (Math.hypot(Bq[0] - A[0], Bq[1] - A[1]) < .5) continue;
    const k = `${edgeKeyOf(a, b)}#${c.id}`; if (seen.has(k)) continue; seen.add(k);
    segs.push({ a: A, b: Bq, id: c.id, z: 0 });
    if (Math.min(a[2], b[2]) < H1 - 1 && Math.max(a[2], b[2]) >= H1 - 1) {
      const kk = Math.round(A[0]); if (!rises.has(kk)) rises.set(kk, { u: A[0], z0: Math.min(A[1], Bq[1]), z1: Math.max(A[1], Bq[1]), ids: new Set() });
      rises.get(kk).ids.add(c.id);
    }
  }
  return { runs: overlayRuns(segs), rises: [...rises.values()] };
}
/* отметки уровня справа (или слева) от развёртки: близкие разводятся вверх; marks — [[z, текст, оценка?, ext?]].
   Одинаковые отметки сливаются в одну подпись. → { s, top } */
function levelsExt(x, marks, Tp, side = 1){
  const by = new Map();
  for (const [z, t, q, ext] of marks) { const k = Math.round(z * 10) / 10; if (by.has(k)) { const m = by.get(k); m[1] += ' · ' + t.replace(/^\S+\s*/, ''); } else by.set(k, [z, t, q, ext]); }
  let s = '', prev = -Infinity, top = -Infinity;
  const gap = Tp.u(5) + Tp.dim * 1.3;
  for (const [z, text, q, ext] of [...by.values()].sort((p, r) => p[0] - r[0])) {
    const zz = Math.max(z, prev + gap);
    s += levelS(x, z, text, Tp, side, { zz, q, ...(ext !== undefined ? { ext } : {}) });
    prev = zz; top = Math.max(top, zz + Tp.u(5) + Tp.u(.6) + Tp.dim * 1.1);
  }
  const shelf = Math.max(0, ...[...by.values()].map(m => Math.max(Tp.u(12), String(m[1]).length * Tp.dim * PAPER.ch + Tp.u(2))));
  return { s, top, shelf };
}
/* общая сборка развёртки ЭМ: подоснова (серым), контекст (тонкий серый контур с номерами), кабели с номерами групп,
   розетки с подписями «Р22·2» / «гр.8 · +0,850», стояк, отметки уровня, цепочка привязок розеток под полом (8 и 15 мм). */
function elevEm(id, title, Tp, p){
  const { bg = '', ctx = '', socks = [], runs = [], rises = [], marks = [], xm, chain, xMin } = p;
  const zc = mainZ(runs);                                   // основная высота трассы — отметкой; другие — у подписи участка
  const lv = levelsExt(xm, [...marks, ...(zc !== undefined ? [[zc, `${hz(zc)} кабели`]] : [])], Tp, 1);
  let cab = '', sym = '', ties = '';
  const obst = [...textBoxes(ctx), ...textBoxes(lv.s)], symB = [], zones = [];
  for (const r of runs) { cab += plineS([r.a, r.b], 'cab run', 'fill="none"'); obst.push(segBox(r.a, r.b, Tp.u(.5))); }
  for (const { s, u } of socks) {
    sym += sockFrontS(u, s.z, s, Tp);
    symB.push([u - Tp.u(1.8), s.z - Tp.u(1.8), u + Tp.u(1.8), s.z + Tp.u(1.8)]);
    zones.push([u - Tp.u(8), s.z + Tp.u(1.8), u + Tp.u(8), s.z + Tp.u(9)]);
  }
  if (chain && chain.us.length) {
    const ts = [chain.u0, chain.u1, ...chain.us].map(v => v - chain.u0), opt = { gap: Tp.u(1), over: Tp.u(2) };
    ties += tieChainS([chain.u0, chain.z], [chain.u1, chain.z], ts, -Tp.ch1, Tp);
    ties += dimS(chain.u0, chain.z, chain.u1, chain.z, -Tp.ch2, dec(chain.u1 - chain.u0), Tp.dfs, false, opt);
  }
  obst.push(...textBoxes(ties), ...lineBoxes(ties, Tp.u(.3)));
  const lines = mergeLines(runs), hor = lines.filter(r => Math.abs(r.b[1] - r.a[1]) < .5).map(r => ({ ...r, text: grpLab(r.ids) + (zc !== undefined && Math.abs(r.a[1] - zc) > 1 ? ` · ${hz(r.a[1])}` : ''), sides: [[0, 1], [0, -1]] }));
  const rl = runLabels(hor, Tp, [...obst, ...symB, ...zones], { min: 10, over: 4 });
  const box = [xMin, xm + Tp.u(3) + lv.shelf, p.zMin, Math.max(p.zMax, lv.top + Tp.u(2))];
  const L = labelLayer(Tp, box);
  for (const b of [...obst, ...rl.boxes]) L.obstacle(b);
  for (const { s, u } of socks) L.add({ x: u, y: s.z, lines: [[sockId(s, s.usb ? '+USB' : ''), 'tg', Tp.tag], [`${s.group} · ${hz(s.z)}`, 'tgS', Tp.sub]], dir: [0, 1], symR: Tp.u(1.8), id: s.id, offsets: [1.5, 4, 8, 13, 19] });
  for (const r of rises) L.add({ x: r.u, y: (r.z0 + r.z1) / 2, lines: r.lines, dir: [1, 0], symR: Tp.u(1), id: 'стояк', offsets: [2, 5, 9, 14] });
  const tags = L.render();
  const zm = zMarks(lines, Tp, [...symB, ...L.placed, ...rl.boxes]);
  return svgDoc(id, ...box, Tp.dfs, `<g class="wT">${bg}</g><g class="ctx">${ctx}</g>` + cab + zm + sym + ties + lv.s + rl.s + tags, title);
}
const soffAt = x => x < SW ? LAND_Z - STAIR_T : U_LOW + (x - SW) / (W1 - SW) * (U_HIGH - U_LOW);   // низ площадки и верхнего марша над баром
/* подоснова задней стены бара: пол, торцы стен, низ площадки и марша (штрих) */
const barWallBg = Tp => lineS(-T, 0, BACK_W + T, 0, 'thin') + rectS(-T, -Tp.u(1), 0, soffAt(0), 'w') + rectS(BACK_W, -Tp.u(1), BACK_W + T, soffAt(BACK_W), 'w') +
  plineS([[0, soffAt(0)], [SW, soffAt(0)], [SW, U_LOW], [BACK_W, soffAt(BACK_W)]], 'dash', 'fill="none"');
const mainZ = runs => { const by = new Map(); for (const r of runs) if (Math.abs(r.b[1] - r.a[1]) < .5) by.set(r.a[1], (by.get(r.a[1]) || 0) + lenR(r)); return [...by].sort((p, q) => q[1] - p[1])[0]?.[0]; };

/* ЭМ: задняя стена бара 1 этажа, вид из зала — розетки, кабели, стояк на 2 этаж; оборудование — серым контуром с номером */
function barWallEm(o = {}){
  const Tp = paperFs(o.scale || 20), top = Math.max(soffAt(BACK_W), U_HIGH), xm = BACK_W + T + Tp.u(5);
  let ctx = '';
  for (const it of BAR_ITEMS) ctx += rectS(it.x0, 0, it.x1, it.h, 'ol') + textS((it.x0 + it.x1) / 2, it.h / 2, it.id, 'ctxT', Tp.sub);
  for (const c of TOP_ITEMS) if (c.z0 && BAR_ITEMS.some(i => i.id === c.on)) ctx += rectS(c.x0, c.z0, c.x1, c.z0 + (c.h || 30), 'ol') + textS((c.x0 + c.x1) / 2, c.z0 + (c.h || 30) / 2, c.id, 'ctxT', Tp.sub);
  for (const e of EQUIPMENT) if (e.kind === 'tv' && e.wall === 'flight') ctx += rectS(e.x - e.w / 2, e.z0, e.x + e.w / 2, e.z0 + e.h, 'ol') + textS(e.x, e.z0 + e.h * .85, e.id, 'ctxT', Tp.sub);
  const ns = FIXTURES.find(f => f.floor === 1 && f.type === 'pump' && f.h);
  if (ns) ctx += rectS(ns.x - ns.w / 2, ns.z0 || 0, ns.x + ns.w / 2, (ns.z0 || 0) + ns.h, 'ol') + textS(ns.x, (ns.z0 || 0) + ns.h / 2, ns.id, 'ctxT', Tp.sub);
  const socks = SOCKETS.filter(s => s.floor === 1 && (s.mount === 'flight' || ((!s.mount || s.mount === 'wall') && s.y >= back1(s.x) - 8))).map(s => ({ s, u: s.x }));
  const ec = elevCables((a, b) => Math.min(a[2], b[2]) < H1 - 1 && a[1] >= back1(a[0]) - 30 && b[1] >= back1(b[0]) - 30, q => [q[0], q[2]], u => [0, soffAt(u)]);
  const marks = [[0, '±0,000 пол', false, BACK_W], [U_LOW, `${hz(U_LOW)} низ марша`]];
  return elevEm('bwem', 'Развёртка задней стены бара: розетки', Tp, { bg: barWallBg(Tp), ctx, socks, runs: ec.runs, marks, xm,
    rises: ec.rises.map(r => ({ ...r, lines: [['подъём на 2 этаж', 'tgS', Tp.sub], [grpLab(r.ids), 'tgS', Tp.sub]] })),
    chain: { u0: 0, u1: BACK_W, z: 0, us: socks.filter(q => q.s.mount !== 'flight').map(q => q.u) },
    xMin: -T - Tp.u(6), zMin: -Tp.u(20), zMax: top + Tp.u(6) });
}
/* ТХ: задняя стена бара 1 этажа, вид из зала — оборудование и приборы с номерами позиций, рама телевизоров-меню,
   отметки (пол, столешницы, низ ТВ, низ марша), цепочка ширин оборудования. Без розеток, кабелей и труб. */
function barWallTx(o = {}){
  const Tp = paperFs(o.scale || 20), top = Math.max(soffAt(BACK_W), U_HIGH), xm = BACK_W + T + Tp.u(5);
  const tvs = EQUIPMENT.filter(e => e.kind === 'tv' && e.wall === 'flight');
  let b = '';
  const L0 = [];
  for (const it of BAR_ITEMS) b += rectS(it.x0, 0, it.x1, it.h, 'eq') + textS((it.x0 + it.x1) / 2, it.h / 2, it.id, 'tg', Tp.tag);
  for (const c of TOP_ITEMS) if (c.z0 && BAR_ITEMS.some(i => i.id === c.on)) {
    const h = c.h || 30, fits = c.x1 - c.x0 >= txtW(c.id, Tp.tag) + Tp.u(1) && h >= Tp.tag * 1.3;
    b += rectS(c.x0, c.z0, c.x1, c.z0 + h, 'teq') + (fits ? textS((c.x0 + c.x1) / 2, c.z0 + h / 2, c.id, 'tg', Tp.tag) : '');
    if (!fits) L0.push({ x: (c.x0 + c.x1) / 2, y: c.z0 + h, lines: [[c.id, 'tg', Tp.tag]], dir: [0, 1], symR: 0, id: c.id });
  }
  for (const e of tvs) b += rectS(e.x - e.w / 2, e.z0, e.x + e.w / 2, e.z0 + e.h, 'tvR') + textS(e.x, e.z0 + e.h / 2, e.id, 'tg', Tp.tag);
  // отметки: пол, столешницы (самая частая высота — «столешницы», остальные — с номером), телевизоры, низ марша и площадки
  const hs = new Map(); for (const it of BAR_ITEMS) { if (!hs.has(it.h)) hs.set(it.h, []); hs.get(it.h).push(it); }
  const hMain = [...hs].sort((p, q) => q[1].length - p[1].length)[0]?.[0];
  const marks = [[0, '±0,000 пол', false, BACK_W], ...[...hs].map(([h, its]) => [h, h === hMain ? `${hz(h)} столешницы` : `${hz(h)} ${its.map(i => i.id).join(', ')}`, false, h === hMain ? BACK_W : undefined]),
    ...(tvs.length ? [[tvs[0].z0, `${hz(tvs[0].z0)} низ ТВ`], [tvs[0].z0 + tvs[0].h, `${hz(tvs[0].z0 + tvs[0].h)} верх ТВ`]] : []),
    [U_LOW, `${hz(U_LOW)} низ марша`], [soffAt(0), `≈${hz(soffAt(0))} низ площадки`, true]];
  const lv = levelsExt(xm, marks, Tp, 1);
  const opt = { gap: Tp.u(1), over: Tp.u(2) };
  let ties = tieChainS([0, 0], [BACK_W, 0], [0, BACK_W, ...BAR_ITEMS.flatMap(i => [i.x0, i.x1])], -Tp.ch1, Tp) + dimS(0, 0, BACK_W, 0, -Tp.ch2, dec(BACK_W), Tp.dfs, false, opt);
  if (tvs.length) {                                         // рама телевизоров: от правой стены, под рамой
    const a = Math.min(...tvs.map(e => e.x - e.w / 2)), c = Math.max(...tvs.map(e => e.x + e.w / 2)), z = Math.min(...tvs.map(e => e.z0));
    ties += tieChainS([0, z], [BACK_W, z], [0, a, c, BACK_W], -Tp.u(6), Tp);
  }
  const box = [-T - Tp.u(6), xm + Tp.u(3) + lv.shelf, -Tp.u(20), Math.max(top + Tp.u(6), lv.top + Tp.u(2))];
  const L = labelLayer(Tp, box);
  for (const q of [...textBoxes(b), ...textBoxes(ties), ...lineBoxes(ties, Tp.u(.3))]) L.obstacle(q);
  for (const it of L0) L.add(it);
  return svgDoc('bwtx', ...box, Tp.dfs, `<g class="wT">${barWallBg(Tp)}</g>` + b + ties + lv.s + L.render(), 'Развёртка задней стены бара: оборудование');
}
/* ЭМ: правая стена 1 этажа, вид из зала — слева задняя стена и линия бара, справа фасад */
function wallRight1Em(o = {}){
  const Tp = paperFs(o.scale || 25), g = GUEST, v = g.vit, RW = back1(W1), U = y => RW - y, ceil = H1 - SLAB;
  const top = Math.max(ceil, U_HIGH), xm = RW + T + Tp.u(5);
  const bg = lineS(-T, 0, RW + T, 0, 'thin') + rectS(-T, -Tp.u(1), 0, U_HIGH, 'w') + rectS(RW, -Tp.u(1), RW + T, ceil, 'w') +
    plineS([[0, U_HIGH], [U(FLIGHT_Y), U_HIGH], [U(FLIGHT_Y), ceil], [RW, ceil]], 'thin', 'fill="none"');
  let ctx = '';
  const last = BAR_ITEMS.at(-1);
  ctx += rectS(U(last.y1), 0, U(last.y0), last.h, 'ol') + textS(U((last.y0 + last.y1) / 2), last.h / 2, last.id, 'ctxT', Tp.sub);
  for (const c of TOP_ITEMS) if (c.on === last.id && c.z0 && c.x1 > W1 - 45) ctx += rectS(U(c.y1), c.z0, U(c.y0), c.z0 + (c.h || 30), 'ol') + textS(U((c.y0 + c.y1) / 2), c.z0 + (c.h || 30) / 2, c.id, 'ctxT', Tp.sub);
  const zVt = v.legs + v.h;
  ctx += rectS(U(g.yBack), 0, U(g.yTop), g.height, 'ol') + rectS(U(v.y1), 0, U(v.y0), zVt, 'ol') + textS(U((v.y0 + v.y1) / 2), (v.legs + v.baseH) / 2, v.id || 'витрина', 'ctxT', Tp.sub);
  const ks = EQUIPMENT.filter(e => e.kind === 'kiosk' && e.floor === 1), kY = e => (e.rot || 0) % 180 ? e.w : e.d;
  for (const k of ks) ctx += rectS(U(k.y + kY(k) / 2), 0, U(k.y - kY(k) / 2), k.h, 'ol') + textS(U(k.y), k.h / 2, k.id, 'ctxT', Tp.sub);
  const tvF = EQUIPMENT.filter(e => e.kind === 'tv' && e.wall === 'flight'), tvQ = EQUIPMENT.find(e => e.kind === 'tv' && e.floor === 1 && e.wall === 'right');
  if (tvF.length) {                                         // телевизоры-меню на раме у края марша — видны с торца
    const e = tvF[0], ids = tvF.length > 1 ? `${tvF[0].id}–${tvF.at(-1).id}` : e.id;
    ctx += rectS(U(e.y), e.z0, U(e.y - 5), e.z0 + e.h, 'ol') + textS(U(e.y) - Tp.u(2), e.z0 + e.h / 2, ids, 'ctxT', Tp.sub, { rot: -90 });
  }
  if (tvQ) ctx += rectS(U(tvQ.y + tvQ.w / 2), tvQ.z0, U(tvQ.y - tvQ.w / 2), tvQ.z0 + tvQ.h, 'ol') + textS(U(tvQ.y), tvQ.z0 + tvQ.h * .85, tvQ.id, 'ctxT', Tp.sub);
  const socks = SOCKETS.filter(s => s.floor === 1 && s.x >= W1 - 6 && (!s.mount || s.mount === 'wall')).map(s => ({ s, u: U(s.y) }));
  const ec = elevCables((a, b) => flOf(a, b) === 1 && a[0] >= W1 - 8 && b[0] >= W1 - 8, q => [U(q[1]), q[2]]);
  const marks = [[0, '±0,000 пол', false, RW],
    ...(tvQ ? [[tvQ.z0, `${hz(tvQ.z0)} низ ТВ ${tvQ.id}`]] : []), [ceil, `≈${hz(ceil)} низ перекрытия`, true]];
  return elevEm('wr1em', 'Развёртка правой стены 1 этажа: розетки', Tp, { bg, ctx, socks, runs: ec.runs, marks, xm,
    chain: { u0: 0, u1: RW, z: 0, us: socks.map(q => q.u) }, xMin: -T - Tp.u(6), zMin: -Tp.u(20), zMax: top + Tp.u(6) });
}
/* ЭМ: стена фасада 2 этажа, вид из зала — слева склад, справа второй свет и лестница */
function wall2FrontEm(o = {}){
  const Tp = paperFs(o.scale || 40), U = x => LEN2 - x, wx = winXabs(), xm = LEN2 + T + Tp.u(5);
  let bg = lineS(-T, 0, U(RAIL_X), 0, 'thin') + lineS(U(RAIL_X), 0, LEN2, 0, 'dash') + lineS(0, W2, LEN2, W2, 'thin') +
    rectS(-T, -Tp.u(1), 0, W2, 'w') + rectS(LEN2, -Tp.u(1), LEN2 + T, W2, 'w') + rectS(U(STORE_X + STORE_T), 0, U(STORE_X), W2, 'w');
  bg += `<circle class="thin" cx="${r1(U(wx))}" cy="${r1(-P.winC)}" r="${r1(P.winD / 2)}" fill="none"/>`;
  let ctx = '';
  for (const f of FURNITURE) if (f.floor === 2 && f.type !== 'shelf' && f.y - ((f.rot || 0) % 180 ? f.w : f.d) / 2 < 25) {
    const w = (f.rot || 0) % 180 ? f.d : f.w; ctx += rectS(U(f.x + w / 2), 0, U(f.x - w / 2), f.h || 72, 'ol');
  }
  for (const e of EQUIPMENT) if (e.floor === 2 && e.d && e.h && e.y - e.d / 2 < 12) ctx += rectS(U(e.x + e.w / 2), 0, U(e.x - e.w / 2), e.h, 'ol') + textS(U(e.x), e.h / 2, e.id, 'ctxT', Tp.sub);
  const tv = EQUIPMENT.find(e => e.floor === 2 && e.kind === 'tv' && e.wall === 'front');
  if (tv) ctx += rectS(U(tv.x + tv.w / 2), tv.z0, U(tv.x - tv.w / 2), tv.z0 + tv.h, 'ol') + textS(U(tv.x), tv.z0 + tv.h * .82, tv.id, 'ctxT', Tp.sub);
  const socks = SOCKETS.filter(s => s.floor === 2 && s.y <= 6 && (!s.mount || s.mount === 'wall')).map(s => ({ s, u: U(s.x) }));
  const ec = elevCables((a, b) => flOf(a, b) === 2 && a[1] <= 12 && b[1] <= 12, q => [U(q[0]), q[2] - H1]);
  const marks = [[0, '±0,000 пол 2 этажа', false, LEN2]];
  return elevEm('w2fem', 'Развёртка стены фасада 2 этажа: розетки', Tp, { bg, ctx, socks, runs: ec.runs, marks, xm,
    chain: { u0: 0, u1: LEN2, z: 0, us: [...socks.map(q => q.u), U(STORE_X), U(STORE_X + STORE_T)] }, xMin: -T - Tp.u(6), zMin: -Tp.u(20), zMax: W2 + Tp.u(3) });
}
/* ЭМ: задняя стена 2 этажа, вид из зала — слева лестница, справа санузел; кабели с 1 этажа поднимаются в левом углу */
function wall2BackEm(o = {}){
  const Tp = paperFs(o.scale || 40), zL = LAND_Z - H1, xm = LEN2 + T + Tp.u(5);
  const steps = [[0, zL], [SW, zL]];
  for (let k = 1; k <= UP_N; k++) { const x0 = SW + (k - 1) * D2, z = (LOW_N + k) * RISE - H1; steps.push([x0, z], [x0 + D2, z]); }
  let bg = plineS([...steps, [LEN2, 0]], 'thin', 'fill="none"') + lineS(0, W2, LEN2, W2, 'thin') + rectS(-T, zL - Tp.u(1), 0, W2, 'w') + rectS(LEN2, -Tp.u(1), LEN2 + T, W2, 'w');
  const parts = PARTITIONS.filter(p => p.floor === 2);
  for (const p of parts) bg += rectS(p.x, 0, p.x + p.t, W2, 'w');
  let ctx = '';
  for (const f of FURNITURE) if (f.floor === 2 && f.type !== 'shelf' && f.y > DEPTH2 - 80) { const w = (f.rot || 0) % 180 ? f.d : f.w; ctx += rectS(f.x - w / 2, 0, f.x + w / 2, f.h || 72, 'ol'); }
  const socks = SOCKETS.filter(s => s.floor === 2 && s.y >= DEPTH2 - 6 && (!s.mount || s.mount === 'wall')).map(s => ({ s, u: s.x }));
  const ec = elevCables((a, b) => Math.max(a[2], b[2]) >= H1 - 1 && a[1] >= DEPTH2 - 30 && b[1] >= DEPTH2 - 30, q => [q[0], q[2] - H1], () => [zL, W2]);
  const marks = [[zL, `≈${hz(zL)} площадка`, true], [0, '±0,000 пол 2 этажа', false, LEN2]];
  return elevEm('w2bem', 'Развёртка задней стены 2 этажа: розетки', Tp, { bg, ctx, socks, runs: ec.runs, marks, xm,
    rises: ec.rises.map(r => ({ ...r, lines: [['кабели с 1 этажа', 'tgS', Tp.sub], [grpLab(r.ids), 'tgS', Tp.sub]] })),
    chain: { u0: 0, u1: LEN2, z: zL, us: [...socks.map(q => q.u), ...parts.flatMap(p => [p.x, p.x + p.t])] }, xMin: -T - Tp.u(6), zMin: zL - Tp.u(20), zMax: W2 + Tp.u(3) });
}

/* ---------- однолинейная схема ЩР-1 по форме схемы распределительной сети (ГОСТ 21.613) ----------
   Лист ЭМ-8 (04.12.2026): ввод сверху вниз — аппарат отключения перед счётчиком (вопрос арендодателю, ПУЭ 1.5.36),
   счётчик PI1 (где стоит — из data/elektrika.js), граница щита штрихпунктиром, QF1, шины L1–L3, УЗИП FV1;
   под шинами — дифавтоматы групп и таблица. Весь текст схемы — 12 единиц (≈2,7 мм на листе); примечания — на листе
   (NOTES_SL в docs/tekst.js), не внутри рисунка. */
export function singleLine(){
  const gs = GROUPS, hw = 300, cw = 100, W = hw + cw * gs.length + 20, fs = 12;
  const yBus = 270, yDev = 340, yTab = 456;
  const qf1 = PANEL.input.find(i => i.code === 'QF1') || {}, pi1 = PANEL.input.find(i => i.code === 'PI1'), fv1 = PANEL.input.find(i => i.code === 'FV1');
  const meterOut = /вне/.test(PANEL.build?.meter || '');
  const rows = [
    ['Обозначение аппарата', g => g.code],
    ['Тип, полюсы', g => /диф/.test(g.rcd) ? 'АВДТ 1P+N' : 'автомат 1P'],
    ['Iн, А / характеристика', g => `${g.rating || '—'} / ${(g.breaker || '').replace(/\d/g, '') || '—'}`],
    ['IΔn, мА; тип', g => /диф/.test(g.rcd) ? `${PANEL.build?.rcd?.idn ?? 30}; ${PANEL.build?.rcd?.type ?? 'A'}` : '—'],
    ['Кабель, марка', g => g.spare ? '—' : (g.cable.match(/нг\S*/) || [g.cable])[0]],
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
  const rh = 22, lastH = 60, nameH = 104, tabH = (rows.length - 1) * rh + lastH, H = yTab + tabH + nameH + 8;   // последняя строка — высокая, с переносом
  const t = (x, y, str, cls, f = fs, a = 'middle', rot = 0) => `<text class="${cls}" x="${r1(x)}" y="${r1(y)}" font-size="${f}" text-anchor="${a}" dominant-baseline="central"${rot ? ` transform="rotate(${rot} ${r1(x)} ${r1(y)})"` : ''}>${str}</text>`;
  const ln = (x1, y1, x2, y2, c = 'slL') => `<line class="${c}" x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}"/>`;
  const box = (x, y, w, h, c = 'slB') => `<rect class="${c}" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"/>`;
  /* выключатель автоматический (ГОСТ 2.755): разрыв с наклонным контактом и крестиком на неподвижном */
  const brk = (x, y, rcd) => {
    let o = ln(x, y, x, y + 18) + ln(x, y + 46, x, y + 64) + ln(x, y + 46, x - 12, y + 22);
    o += ln(x - 4, y + 14, x + 4, y + 22) + ln(x + 4, y + 14, x - 4, y + 22);
    if (rcd) o += `<ellipse class="slL" cx="${r1(x - 3)}" cy="${r1(y + 34)}" rx="16" ry="7"/>` + t(x + 20, y + 34, 'IΔ', 'slN', fs, 'start');
    return o;
  };
  /* выключатель-разъединитель (ГОСТ 2.755): разрыв с наклонным контактом и чертой на неподвижном */
  const sw = (x, y) => ln(x, y, x, y + 8) + ln(x - 5, y + 8, x + 5, y + 8) + ln(x, y + 26, x, y + 34) + ln(x, y + 26, x - 10, y + 10);
  let s = `<svg class="plan sl" viewBox="0 0 ${W} ${H}" role="img" aria-label="Однолинейная схема щита ${PANEL.id}">`;
  const x0 = 70;
  s += t(x0 - 40, 16, `Ввод от ВРУ здания: 3 фазы × ${supply.kwPerPhase} кВт = ${TOTAL.limit} кВт, ~${supply.voltage}/400 В, ${PANEL.system}`, 'slT', 14, 'start');
  // аппарат отключения перед счётчиком — вопрос арендодателю (штрихом: на схеме его пока нет)
  s += ln(x0, 28, x0, 38) + box(x0 - 20, 38, 40, 42, 'slDash') + sw(x0, 42) + ln(x0, 76, x0, 80);
  s += t(x0 + 30, 52, 'аппарат отключения перед счётчиком (ПУЭ 1.5.36) —', 'slS', fs, 'start') + t(x0 + 30, 68, 'есть ли он, уточнить у арендодателя', 'slS', fs, 'start');
  // счётчик
  s += ln(x0, 80, x0, 96) + box(x0 - 24, 96, 48, 30) + t(x0, 111, 'Wh', 'slS', fs);
  if (pi1) {
    s += t(x0 + 32, 104, `${pi1.code} ${pi1.name.toLowerCase()}, ${pi1.spec}${meterOut ? ` — вне щита ${PANEL.id}` : ''}`, 'slC', fs, 'start');
    s += t(x0 + 32, 120, pi1.note, 'slS', fs, 'start');
  }
  // граница щита (штрихпунктир) — вокруг QF1, шин, УЗИП и групповых аппаратов; счётчик вне щита — граница ниже блоков
  // «Щит …» и «Обозначения» (y 28…178), чтобы не перечёркивать их строки, и выше QF1 (y 190)
  const yPan = meterOut ? 184 : 32, yPanB = yDev + 100;
  s += ln(x0, 126, x0, 190);
  s += `<rect class="slPan" x="22" y="${yPan}" width="${W - 28}" height="${yPanB - yPan}" fill="none"/>` + t(W - 14, yPan + 14, `${PANEL.id} — граница щита`, 'slT', 13, 'end');
  // главный автомат
  s += brk(x0, 190, false) + t(x0 + 22, 212, `QF1 ${qf1.spec || ''} — главный автомат`, 'slC', fs, 'start');
  s += ln(x0, 254, x0, yBus + 32);
  const bus = { L1: yBus, L2: yBus + 16, L3: yBus + 32 };
  for (const [ph, y] of Object.entries(bus)) { s += ln(x0, y, W - 10, y, 'slBus'); s += t(x0 - 8, y, ph, 'slS', fs, 'end'); }
  s += `<circle class="slDot" cx="${x0}" cy="${yBus}" r="3"/>`;
  // УЗИП
  const xf = 440;
  s += `<circle class="slDot" cx="${xf}" cy="${yBus}" r="3"/>` + ln(xf, yBus - 62, xf, yBus) + box(xf - 9, yBus - 62, 18, 30) + ln(xf, yBus - 62, xf, yBus - 74) + ln(xf - 10, yBus - 74, xf + 10, yBus - 74);
  if (fv1) s += t(xf + 16, yBus - 50, `${fv1.code} УЗИП ${fv1.spec}`, 'slC', fs, 'start');
  // итоговая нагрузка щита
  const bx = 640, bw = 520;
  s += box(bx, 28, bw, 150, 'slBox');
  s += t(bx + 12, 44, `Щит ${PANEL.id}: щит распределительный, ${PANEL.system}`, 'slT', 13, 'start');
  [`Установленная мощность Руст = ${n2(TOTAL.kw)} кВт`, `Коэффициент спроса Кс = ${n2(TOTAL.kc)} (оценка)`,
   `Расчётная мощность Рр = ${n2(TOTAL.demand)} кВт при разрешённой ${TOTAL.limit} кВт`,
   ...PHASES.map(p => `${p.phase}: Руст ${n2(p.kw)} кВт, Рр ${n2(p.demand)} кВт, Iр ${dec(p.amps)} А; всё сразу — ${dec(p.ampsMax)} А`)]
    .forEach((str, i) => { s += t(bx + 12, 64 + i * 17, str, 'slS', fs, 'start'); });
  const dx = bx + bw + 16;
  s += box(dx, 28, W - 10 - dx, 150, 'slBox');
  s += t(dx + 12, 44, 'Обозначения (ГОСТ 2.710-81)', 'slT', 13, 'start');
  [['QF', 'выключатель автоматический'], ['QFD', 'выключатель автоматический дифференциального тока'], ['', '(дифавтомат), многобуквенный код — ГОСТ 2.710-81, п. 2.2.12'],
   ['FV', 'устройство защиты от импульсных перенапряжений'], ['PI', 'счётчик активной энергии'], ['KT', 'реле времени: отключает линию гр.12']]
    .forEach(([c, d], i) => { s += (c ? t(dx + 12, 64 + i * 17, c, 'slC', fs, 'start') : '') + t(dx + 52, 64 + i * 17, d, 'slS', fs, 'start'); });
  // отходящие группы
  gs.forEach((g, i) => {
    const x = hw + cw * i + cw / 2, yp = bus[g.phase];
    s += `<circle class="slDot" cx="${x}" cy="${yp}" r="3"/>` + ln(x, yp, x, yDev);
    s += brk(x, yDev, /диф/.test(g.rcd));
    s += ln(x, yDev + 64, x, yTab);
    s += t(x + 14, yDev + 56, g.code, 'slC', fs, 'start');
    if (g.relay) s += box(x - 9, yDev + 70, 18, 22, 'slBox') + ln(x - 5, yDev + 76, x + 5, yDev + 86) + t(x + 14, yDev + 81, g.relay, 'slC', fs, 'start');   // реле времени в линии группы
  });
  // таблица
  const tw = hw + cw * gs.length;
  s += box(10, yTab, tw - 10, tabH + nameH, 'slTab');
  rows.forEach(([h, f], j) => {
    const y = yTab + j * rh, last = j === rows.length - 1, hh = last ? lastH : rh;
    if (j) s += ln(10, y, tw, y, 'slGrid');
    s += t(18, y + hh / 2, h, 'slH', fs, 'start');
    gs.forEach((g, i) => {
      const x = hw + cw * i + cw / 2, v = String(f(g));
      if (last) { const ls = wrapWords(v, 13).slice(0, 3); ls.forEach((l, k) => { s += t(x, y + hh / 2 + (k - (ls.length - 1) / 2) * 16, l, g.spare ? 'slV spare' : 'slV', fs); }); }
      else s += t(x, y + rh / 2, v, g.spare ? 'slV spare' : 'slV', fs);
    });
  });
  const yN = yTab + tabH;
  s += ln(10, yN, tw, yN, 'slGrid') + t(18, yN + nameH / 2, 'Наименование потребителя', 'slH', fs, 'start');
  gs.forEach((g, i) => {
    const x = hw + cw * i, lns = wrapWords(g.spare ? 'Резерв' : g.name, 13).slice(0, 6);
    lns.forEach((l, k) => { s += t(x + cw / 2, yN + 12 + k * 16, l, 'slV', fs); });
  });
  for (let i = 0; i <= gs.length; i++) s += ln(hw + cw * i, yTab, hw + cw * i, yN + nameH, 'slGrid');
  return s + '</svg>';
}

/* ---------- вода и канализация: планы ВК-1, ВК-2 и развёртка ВК-5 (схемы ВК-3, ВК-4 — js/vk-schemes.js) ----------
   Знаки — ГОСТ 21.205-2016 и 21.206-2012 (код системы в разрыве линии); марки стояков, отметки и уклоны — ГОСТ 21.601-2011,
   пп. 4.7, 4.13, 4.14. Отметки — от ±0,000 = чистый пол 1 этажа: у В1 и К1Н — осей труб, у К1 — лотков. Всё — из data/. */
const PIPE_CLS = { 'В1': 'pB', 'К1': 'pK', 'К1Н': 'pKn' };
/* Трубы вдоль задней стены идут в 3–13 см друг от друга — на плане 1:40 это 1–3 мм бумаги. В полосе у стены (band, см)
   они рисуются разнесёнными условно с шагом 3 мм бумаги: на 2 этаже ближе к стене К1Н, дальше В1, затем К1; на 1 этаже
   у стены К1 и К1Н, перед ними В1. На листах об этом примечание; привязки и отметки — по данным. */
const VK_LANE = { 1: { band: 10, rank: { 'К1': 0, 'К1Н': 0, 'В1': 1 } }, 2: { band: 15, rank: { 'К1Н': 0, 'В1': 1, 'К1': 2 } } };
const vkBack = (floor, x) => floor === 2 ? back2(x) : back1(x);
function vkLane(floor, sys, q, Tp){
  const bk = vkBack(floor, q[0]), L = VK_LANE[floor];
  return q[1] < bk - L.band ? [q[0], q[1]] : [q[0], bk - 4 - (L.rank[sys] ?? 0) * Tp.u(3)];
}
const vkBox = (a, b, m) => [Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m];
const vkWho = (own, p) => own ? `${own.id} ${vkOwnerName(own)}` : vkWhat(p);
/* линия обрыва (ГОСТ 2.303) поперёк чертежа на высоте y — с изломом посередине */
const vkBreakS = (x0, x1, y, Tp) => { const c = (x0 + x1) / 2, a = Tp.u(2), h = Tp.u(2.5);
  return plineS([[x0, y], [c - a, y], [c - a / 2, y + h], [c + a / 2, y - h], [c + a, y], [x1, y]], 'thin', 'fill="none"'); };
/* стояк между этажами на плане — залитый кружок Ø2,2 мм бумаги; марка — на полке выноски */
const riserS = (x, y, sys, Tp) => `<circle class="${PIPE_CLS[sys]}St" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(Tp.u(1.1))}"/>`;
/* Трубы этажа на плане: линии с кодом системы в разрывах, стояки, точки подключения (В1 — точка у отвода вверх к прибору,
   К1 — кружок у начала слива), уклоны К1 и подписи на полках (lab — vkTags). Занятые места — в obst. Возвращает SVG. */
function pipesS(floor, Tp, lab, obst){
  const mm = Tp.u, X1 = floor === 2 ? LEN2 : W1;
  const dirAt = x => x > X1 - 60 ? [-.7, -1] : floor === 1 && x < 60 ? [-1, -.4] : [0, -1];   // у торцевых стен — подпись в сторону зала
  let s = '', top = '';
  for (const p of PIPES) if (p.floor === floor) {
    const P = p.points.map(q => vkLane(floor, p.sys, q, Tp));
    if (vkFlat(p)) {                                                     // отвод вверх к прибору — точка подключения
      if (p.sys !== 'В1') continue;
      const e = p.points.at(-1), [x, y] = P[0], own = vkOwner(floor, e[0], e[1]);
      top += `<circle class="outB" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(mm(.8))}"/>`;
      obst.push([x - mm(1), y - mm(1), x + mm(1), y + mm(1)]);
      lab.add({ x, y, dir: dirAt(x), id: `В1 · ${vkWho(own, p)}`, lines: [[`В1 Ø${p.d} · ${hz(vkZ(p, e))}`, 'tg'], [vkWho(own, p), 'tgS', Tp.sub]] });
      continue;
    }
    const pts = P.filter((q, i) => i === 0 || Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) > .05);
    s += pipeCodeS(pts, p.sys, PIPE_CLS[p.sys], Tp, obst, p.sys === 'К1Н' ? .25 : p.sys === 'К1' ? -.2 : 0);
    for (let i = 1; i < pts.length; i++) obst.push(vkBox(pts[i - 1], pts[i], mm(.6)));
    let k = 0, L = 0;                                                    // самый длинный участок на плане
    for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d > L) { L = d; k = i; } }
    if (p.sys === 'К1') {                                                // слив прибора: кружок и подпись у начала, уклон
      const a = p.points[0], [x, y] = P[0], own = vkOwner(floor, a[0], a[1]), gap = floor === 1 && own?.drain === true;
      top += `<circle class="outK" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(mm(1.2))}"/>`;
      obst.push([x - mm(1.4), y - mm(1.4), x + mm(1.4), y + mm(1.4)]);
      lab.add({ x, y, dir: dirAt(x), id: `К1 · ${vkWho(own, p)}`, lines: [[`К1 Ø${p.d} · ${hz(vkZ(p, a))}`, 'tg'], [vkWho(own, p), 'tgS', Tp.sub],
        ...(gap ? [['воронка, разрыв струи ≥ 20 мм', 'tgS', Tp.sub]] : [])] });
      if (k && L > mm(14)) {
        const A = p.points[k - 1], B = p.points[k], h = Math.hypot(B[0] - A[0], B[1] - A[1]), dz = Math.abs(B[2] - A[2]);
        if (dz > .1 && dz / h <= .15) s += slopeMarkS(P[k - 1], P[k], B[2] < A[2], vkSlope(p, A, B), Tp, obst).s;
      }
      continue;
    }
    if (k && L > mm(40)) lab.add({ x: (P[k - 1][0] + P[k][0]) / 2, y: (P[k - 1][1] + P[k][1]) / 2, dir: [0, -1], id: `${p.sys} Ø${p.d}`,
      lines: [[`${p.sys} Ø${p.d} · ${hz(vkZ(p, p.points[k - 1]))}`, 'tg'], ...(p.sys === 'К1Н' ? [['напорная от НС под мойкой бара', 'tgS', Tp.sub]] : [])] });
  }
  for (const r of vkRisers()) {                                         // стояки между этажами (ГОСТ 21.601-2011, п. 4.7)
    const [x, y] = vkLane(floor, r.sys, [r.x, r.y], Tp);
    top += riserS(x, y, r.sys, Tp);
    obst.push([x - mm(1.3), y - mm(1.3), x + mm(1.3), y + mm(1.3)]);
    lab.add({ x, y, dir: floor === 1 ? [-1, -.2] : [1, -1], id: r.id, lines: [[`${r.id} Ø${r.d}`, 'tg'],
      [floor === 2 ? (r.down ? 'опуск на 1 этаж' : 'подъём с 1 этажа') : (r.down ? 'опуск с 2 этажа' : 'подъём на 2 этаж'), 'tgS', Tp.sub]] });
  }
  return s + top;
}
/* санприборы этажа (унитаз, раковина) — тонкий контур, номер позиции внутри у края, дальнего от стены */
function vkFixS(floor, Tp, obst){
  let s = '';
  for (const f of FIXTURES) if (f.floor === floor && f.w && (f.type === 'wc' || f.type === 'washbasin')) {
    const x0 = f.x - f.w / 2, y0 = f.y - f.d / 2, y1 = f.y + f.d / 2;
    s += rectS(x0, y0, f.x + f.w / 2, y1, 'fx');
    const [tx, ty] = vkBack(floor, f.x) - y1 <= 5 ? [f.x, y0 + Tp.tag * .65] : [x0 + Tp.tag * .9, f.y];
    s += textS(tx, ty, f.id, 'tg', Tp.tag);
    obst.push([tx - Tp.tag * .9, ty - Tp.tag * .6, tx + Tp.tag * .9, ty + Tp.tag * .6]);
  }
  return s;
}
/* стены этажа (по граням facesOf) и поле за задней стеной, на 2 этаже — и за дальней (там цепочки привязок): препятствия для подписей */
function vkWallObst(floor, box, obst){
  for (const F of facesOf(floor)) {
    const q = [F.a, F.b, [F.b[0] - F.n[0] * F.t, F.b[1] - F.n[1] * F.t], [F.a[0] - F.n[0] * F.t, F.a[1] - F.n[1] * F.t]];
    obst.push([Math.min(...q.map(p => p[0])), Math.min(...q.map(p => p[1])), Math.max(...q.map(p => p[0])), Math.max(...q.map(p => p[1]))]);
  }
  obst.push([box[0], floor === 2 ? Math.min(back2(0), back2(LEN2)) : Math.min(back1(0), back1(W1)), box[1], box[3]]);
  if (floor === 2) obst.push([LEN2, box[2], box[1], box[3]]);
}
/* Точки привязки ВК к стенам (для tieWallS): стояки, отводы В1 и начала сливов К1 у задней стены; на 2 этаже — ещё приборы
   и ввод у дальней стены (ввод — по фото, со знаком ≈). Точка ставится на грань стены, чтобы faceOf выбрал нужную стену. */
function vkTiePts(floor){
  const pts = [];
  const put = (x, y, id, q = false) => { if (!pts.some(p => Math.hypot(p.x - x, p.y - y) < .5)) pts.push({ x, y, id, q }); };
  const at = (x, y, id, q) => {
    if (vkBack(floor, x) - y <= 15) put(x, vkBack(floor, x) - 1, id, q);
    else if (floor === 2 && LEN2 - x <= 15) put(LEN2 - 1, y, id, q);
  };
  for (const r of vkRisers()) at(r.x, r.y, r.id);
  for (const p of PIPES) if (p.floor === floor && (p.sys === 'К1' || (p.sys === 'В1' && vkFlat(p)))) at(p.points[0][0], p.points[0][1], p.sys);
  for (const f of FIXTURES) if (f.floor === floor && f.w && (f.type === 'wc' || f.type === 'washbasin')) {
    if (vkBack(floor, f.x) - (f.y + f.d / 2) <= 5) put(f.x, vkBack(floor, f.x) - 1, f.id);
    else if (floor === 2 && LEN2 - (f.x + f.w / 2) <= 5) put(LEN2 - 1, f.y, f.id);
  }
  const inl = vkInlet();
  if (inl && inl.f.floor === floor) at(inl.f.x, inl.f.y, inl.f.id, true);
  return pts;
}
/* ВК-1. План водопровода и канализации 2 этажа (М 1:40): трассы по задней стене, санузел, стояки в углу, ввод.
   Подоснова — baseLayer: серые стены, верхний марш, номера помещений, контуры мебели у задней стены (за ней — трубы).
   Сторона фасада обрезана линией обрыва (o.y0, см; по умолчанию за 40 мм бумаги до ближней к фасаду точки ВК) — там труб нет.
   o.scale — N (40), o.margin — поле за стенами, мм бумаги (19). Без аргументов — вид для листа альбома. */
export function vkPlan2(o = {}){
  const N = o.scale || 40, Tp = paperFs(N), m = T + Tp.u(o.margin ?? 19);
  const ys = [...PIPES.filter(p => p.floor === 2).flatMap(p => p.points.map(q => q[1])), ...FIXTURES.filter(f => f.floor === 2).map(f => f.y - (f.d || 0) / 2)];
  const y0 = o.y0 ?? Math.min(...ys) - Tp.u(40);
  const roomAt = {};
  for (const r of ROOMS) if (r.floor === 2 && r.at[1] < y0 + Tp.u(8))       // обрезанное помещение — номер у линии обрыва, у правого края
    roomAt[r.n] = [Math.max(...r.poly.map(q => q[0])) - Tp.u(8), y0 + Tp.u(14)];
  for (const r of ROOMS) if (r.floor === 2) {                          // номер санузла — в углу у входа: середина занята подписями приборов
    const xs = r.poly.map(q => q[0]), yy = r.poly.map(q => q[1]);
    if (FIXTURES.some(f => f.floor === 2 && f.type === 'wc' && f.x > Math.min(...xs) && f.x < Math.max(...xs) && f.y > Math.min(...yy) && f.y < Math.max(...yy)))
      roomAt[r.n] = [Math.min(...xs) + Tp.u(5), Math.min(...yy) + Tp.u(9)];
  }
  const backIds = FURNITURE.filter(f => f.floor === 2 && f.type !== 'shelf' && f.y + ((f.rot || 0) % 180 ? f.w : f.d) / 2 > back2(f.x) - 25).map(f => f.id);
  const B = baseLayer(2, { scale: N, style: 'trade', stair: 'upper', rooms: true, roomAt, id: 'vk2', box: [-m, LEN2 + m, y0, DEPTH2 + m],
    ctx: [{ ids: backIds, label: false }] });
  const lab = vkTags(Tp, B.box, [3, 6, 10, 15, 21, 28, 36, 45, 55]), obst = [];
  vkWallObst(2, B.box, obst);
  for (const r of ROOMS) if (r.floor === 2) {
    const [x, y] = roomAt[r.n] || r.at, rr = Tp.u(3.5), w = Math.max(rr, r.short.length * Tp.sub * .3);
    obst.push([x - w, y - rr - Tp.sub * 1.4, x + w, y + rr]);
  }
  let s = vkFixS(2, Tp, obst);
  s += pipesS(2, Tp, lab, obst) + vkBreakS(-m, LEN2 + m, y0 + Tp.u(1.5), Tp);
  const inl = vkInlet();
  if (inl && inl.f.floor === 2) {                                       // существующие стояки здания — тонкой линией (подпись — после приборов)
    const f = inl.f, r = Tp.u(1.6);
    s += `<circle class="thin" cx="${r1(f.x)}" cy="${r1(-f.y)}" r="${r1(r)}"/>`;
    obst.push([f.x - r, f.y - r, f.x + r, f.y + r]);
    lab.add({ x: f.x - r, y: f.y, dir: [-1, -.5], id: f.id, lines: [[`${f.id} — стояки здания (сущ.)`, 'tg q'],
      [`ввод В1, канализация; ${(f.note || '').replace(/^существующие,?\s*/, '').replace(/^положение\s*/, '') || 'место — уточнить'}`, 'tgS q', Tp.sub]] });
  }
  const dims = tieWallS(2, vkTiePts(2), Tp, { total: false });
  for (const b of obst) lab.obstacle(b);
  return B.svg(dims + s + lab.render(), 'Вода и канализация 2 этажа');
}
/* ВК-2. Вода и канализация бара 1 этажа (М 1:20): фильтр Ф и сололифт НС под мойкой, отводы к приборам, сливы, стояки в углу.
   Подоснова — baseLayer 1 этажа, обрезанная по зоне бара (o.front — мм бумаги перед линией бара, 45); контекст — линия бара
   и приборы с водой и сливом (номера серым). o.scale — N (20). Без аргументов — вид для листа альбома. */
export function vkPlan1(o = {}){
  const N = o.scale || 20, Tp = paperFs(N), m = T + Tp.u(o.margin ?? 19), mL = T + Tp.u(o.left ?? 45);   // слева — место под подписи угла
  const y0 = Math.min(...BAR_ITEMS.map(i => i.y0)) - Tp.u(o.front ?? 45);
  const wet = [...BAR_ITEMS, ...TOP_ITEMS].filter(i => i.water || i.drain || i.sink);
  const B = baseLayer(1, { scale: N, style: 'trade', stair: 'lower', id: 'vk1', box: [-mL, W1 + m, y0, L1 + m], ctx: ['barLine', { ids: wet.map(i => i.id), label: true }] });
  const lab = vkTags(Tp, B.box, [3, 6, 10, 15, 21, 28, 36, 45]), obst = [];
  vkWallObst(1, B.box, obst);
  for (const i of wet) {                                                // серые номера приборов (ctxS) — препятствия для подписей
    const at = BAR_ITEMS.includes(i) ? [(i.x0 + i.x1) / 2, i.y0 + Tp.sub * .8] : [(i.x0 + i.x1) / 2, (i.y0 + i.y1) / 2], w = Tp.sub * 1.2;
    obst.push([at[0] - w, at[1] - Tp.sub * .7, at[0] + w, at[1] + Tp.sub * .7]);
  }
  let s = '';
  for (const f of FIXTURES) if (f.floor === 1 && f.w && (f.type === 'pump' || f.type === 'filter')) {
    s += rectS(f.x - f.w / 2, f.y - f.d / 2, f.x + f.w / 2, f.y + f.d / 2, f.type === 'pump' ? 'pumpR' : 'filtR');
    const own = vkOwner(1, f.x, f.y), under = own ? `${own.sink ? 'под мойкой' : 'под'} ${own.id}` : 'по месту', model = vkModel(f);
    lab.add({ x: f.x - f.w / 2, y: f.y, dir: [-.3, -1], id: f.id, lines: f.type === 'pump'
      ? [[`${f.id} — насосная установка (сололифт)`, 'tg'], [`${model || 'модель — по выбору'}${model ? ' или аналог' : ''}${f.power ? `, ${n2(f.power)} кВт` : ''}`, 'tgS', Tp.sub], [`${under}; обратный клапан встроен`, 'tgS', Tp.sub]]
      : [[`${f.id} — ${f.name.toLowerCase()}`, 'tg'], [`на полу ${under}`, 'tgS', Tp.sub]] });
  }
  s += pipesS(1, Tp, lab, obst) + vkBreakS(-mL, W1 + m, y0 + Tp.u(1.5), Tp);
  const dims = tieWallS(1, vkTiePts(1), Tp, { total: false });
  for (const b of obst) lab.obstacle(b);
  return B.svg(dims + s + lab.render(), 'Вода и канализация бара 1 этажа');
}
/* ВК-5. Развёртка задней стены 2 этажа, вид из зала (слева площадка и верхний марш, справа санузел): трассы В1, К1Н, К1,
   стояки в углу, гильзы в площадке и в стене П1, точки подключения санузла, контуры мебели у стены. Отметки — от ±0,000 =
   пол 1 этажа; площадка и ступени — расчёт по geometry.js (≈). Стена выше o.top см от пола 2 этажа (150) не показана —
   линия обрыва. Трубы — в истинном положении по высоте (без разнесения). o.scale — N (40). */
function wall2BackVK(o = {}){
  const N = o.scale || 40, Tp = paperFs(N), mm = Tp.u;
  const zLb = LAND_Z - STAIR_T, zTop = H1 + (o.top ?? 150), zCut = zLb - mm(5);
  const box = [-T - mm(30), LEN2 + T + mm(30), zLb - mm(24), zTop + mm(4)];
  const lab = vkTags(Tp, box), obst = [[-T, zCut, 0, zTop], [LEN2, H1 - SLAB, box[1], zTop + mm(4)], [box[0], LAND_Z - mm(2), -T, LAND_Z + mm(10)]];   // стены, отметки
  const prof = [[0, LAND_Z], [SW, LAND_Z]];
  for (let k = 1; k <= UP_N; k++) { const x0 = SW + (k - 1) * D2, z = (LOW_N + k) * RISE; prof.push([x0, z], [x0 + D2, z]); }
  prof.push([LEN2, H1]);
  let w = rectS(-T, zCut, 0, zTop, 'w') + rectS(LEN2, H1 - SLAB, LEN2 + T, zTop, 'w');
  w += plineS(prof, 'thin', 'fill="none"') + plineS([[0, zLb], [SW, zLb], [SW, LAND_Z]], 'thin', 'fill="none"') + lineS(-T, zTop, LEN2 + T, zTop, 'thin');
  const p1 = PARTITIONS.find(p => p.floor === 2);
  let ctx = '', s = '', top = '';
  if (p1) { s += rectS(p1.x, H1, p1.x + p1.t, zTop, 'wn'); obst.push([p1.x, H1, p1.x + p1.t, zTop]); }
  for (const f of FURNITURE) if (f.floor === 2 && f.type !== 'shelf' && f.y + ((f.rot || 0) % 180 ? f.w : f.d) / 2 > back2(f.x) - 25) {
    const h = f.h ?? MODELS[f.type]?.h, wd = (f.rot || 0) % 180 ? f.d : f.w;
    if (!h) continue;
    ctx += rectS(f.x - wd / 2, H1, f.x + wd / 2, H1 + h, 'ol') + textS(f.x, H1 + h - Tp.sub, f.id, 'ctxT', Tp.sub);
  }
  /* трубы 2 этажа — проекция на стену; стояки с 1 этажа — до обрыва под площадкой */
  const seg = (a, b, cls) => { obst.push([Math.min(a[0], b[0]) - mm(.6), Math.min(a[1], b[1]) - mm(.6), Math.max(a[0], b[0]) + mm(.6), Math.max(a[1], b[1]) + mm(.6)]); return lineS(a[0], a[1], b[0], b[1], cls); };
  for (const p of PIPES) if (p.floor === 2) {
    const P = p.points.map(q => [q[0], q[2] + H1]);
    for (let i = 1; i < P.length; i++) s += seg(P[i - 1], P[i], PIPE_CLS[p.sys]);
    if (vkFlat(p) && p.sys === 'В1') {
      const e = P.at(-1), own = vkOwner(2, p.points[0][0], p.points[0][1]);
      top += `<circle class="outB" cx="${r1(e[0])}" cy="${r1(-e[1])}" r="${r1(mm(.8))}"/>`;
      lab.add({ x: e[0], y: e[1], dir: [-.4, 1], id: `В1 · ${vkWho(own, p)}`, lines: [[`В1 Ø${p.d} · ${hz(vkZ(p, p.points.at(-1)))}`, 'tg'], [vkWho(own, p), 'tgS', Tp.sub]] });
    } else if (p.sys === 'К1') {
      const a = P[0], own = vkOwner(2, p.points[0][0], p.points[0][1]);
      top += `<circle class="outK" cx="${r1(a[0])}" cy="${r1(-a[1])}" r="${r1(mm(1.2))}"/>`;
      obst.push([a[0] - mm(1.4), a[1] - mm(1.4), a[0] + mm(1.4), a[1] + mm(1.4)]);
      lab.add({ x: a[0], y: a[1], dir: [-.4, 1], id: `К1 · ${vkWho(own, p)}`, lines: [[`К1 Ø${p.d} · ${hz(vkZ(p, p.points[0]))}`, 'tg'], [vkWho(own, p), 'tgS', Tp.sub]] });
      let k = 0, L = 0;
      for (let i = 1; i < P.length; i++) { const d = Math.abs(P[i][0] - P[i - 1][0]); if (d > L) { L = d; k = i; } }
      if (k && L > mm(14)) s += slopeMarkS(P[k - 1], P[k], P[k][1] < P[k - 1][1], vkSlope(p, p.points[k - 1], p.points[k]), Tp, obst).s;
    } else if (!vkFlat(p)) {
      let k = 0, L = 0;
      for (let i = 1; i < P.length; i++) { const d = Math.abs(P[i][0] - P[i - 1][0]); if (d > L) { L = d; k = i; } }
      const x = p1 ? (W1 + p1.x) / 2 + (p.sys === 'К1Н' ? mm(40) : 0) : (P[k - 1][0] + P[k][0]) / 2;
      if (k) lab.add({ x, y: P[k][1], dir: p.sys === 'К1Н' ? [0, -1] : [0, 1], id: `${p.sys} Ø${p.d}`,
        lines: [[`${p.sys} Ø${p.d} · ${hz(vkZ(p, p.points[k]))}`, 'tg'], [p.sys === 'К1Н' ? 'напорная от НС под мойкой бара' : 'от ввода к опуску в углу', 'tgS', Tp.sub]] });
    }
  }
  const risers = vkRisers();
  for (const r of risers) {
    s += seg([r.x, Math.max(zCut, r.zBot)], [r.x, r.zTop], PIPE_CLS[r.sys]) + lineS(r.x - mm(1.2), zCut - mm(.6), r.x + mm(1.2), zCut + mm(.6), 'thin');
    const g = r.d / 20 + 1;
    s += rectS(r.x - g, zLb - 1, r.x + g, LAND_Z + 1, 'thin');           // гильза в площадке
    lab.add({ x: r.x, y: (LAND_Z + H1) / 2 + (r.down ? mm(6) : 0), dir: [1, .2], id: r.id, lines: [[`${r.id} Ø${r.d}`, 'tg'], [r.down ? 'опуск на 1 этаж' : 'подъём с 1 этажа', 'tgS', Tp.sub]] });
  }
  if (risers.length) lab.add({ x: risers.at(-1).x + 2, y: zLb + STAIR_T / 2, dir: [1, -.6], id: 'гильзы площадки',
    lines: [['гильзы в площадке, заделка', 'tgS', Tp.sub], ['СП 30.13330.2020, пп. 11.5, 18.10', 'tgS', Tp.sub]] });
  if (p1) {
    const zs = PIPES.filter(p => p.floor === 2 && p.points.some((q, i) => i && Math.min(q[0], p.points[i - 1][0]) < p1.x && Math.max(q[0], p.points[i - 1][0]) > p1.x + p1.t))
      .map(p => [p.points.find(q => q[1] > back2(q[0]) - 15)?.[2] ?? p.points[0][2], p.d]);
    for (const [z, d] of zs) s += rectS(p1.x - 2, z + H1 - d / 20 - 1, p1.x + p1.t + 2, z + H1 + d / 20 + 1, 'thin');
    if (zs.length) lab.add({ x: p1.x + p1.t / 2, y: Math.max(...zs.map(q => q[0])) + H1 + 2, dir: [.3, 1], id: 'гильзы П1', lines: [[`гильзы в стене ${p1.id}`, 'tgS', Tp.sub]] });
  }
  const inl = vkInlet();
  if (inl && inl.f.floor === 2) {
    s += lineS(inl.f.x, H1 - SLAB, inl.f.x, zTop, 'thin');
    lab.add({ x: inl.f.x, y: zTop - mm(6), dir: [-1, -.2], id: inl.f.id, lines: [[`${inl.f.id} — стояки здания (сущ.)`, 'tg q'], ['место — по фото, уточнить', 'tgS q', Tp.sub]] });
  }
  /* отметки: площадка — слева, пол 2 этажа и оси трасс — справа */
  const b1 = PIPES.filter(p => p.floor === 2 && p.sys === 'В1' && !vkFlat(p)).map(p => vkZ(p, p.points.at(-1)));
  const kn = PIPES.filter(p => p.floor === 2 && p.sys === 'К1Н').map(p => vkZ(p, p.points[0]));
  let lv = levelS(-T - mm(4), LAND_Z, `≈${hz(LAND_Z)}`, Tp, -1, { ext: -T, q: true });
  lv += levelsS(LEN2 + T + mm(4), [[H1, `${hz(H1)} пол 2 эт.`], ...[...new Set(kn)].map(z => [z, `${hz(z)} К1Н`]), ...[...new Set(b1)].map(z => [z, `${hz(z)} В1`])], Tp, 1, { ext: LEN2 + T });
  /* привязки вдоль стены — от левой стены: стояки, площадка, марш, П1, отводы и сливы санузла */
  const ts = [0, LEN2, SW, W1, ...risers.map(r => r.x), ...(p1 ? [p1.x, p1.x + p1.t] : []),
    ...PIPES.filter(p => p.floor === 2 && (p.sys === 'К1' || (p.sys === 'В1' && vkFlat(p)))).map(p => p.points[0][0])];
  const dims = tieChainS([0, zLb], [LEN2, zLb], ts, -mm(10), Tp) + dimS(0, zLb, LEN2, zLb, -mm(17), dec(LEN2), Tp.dfs, false, { gap: mm(1), over: mm(2) });
  for (const b of obst) lab.obstacle(b);
  return svgDoc('vkw2', ...box, Tp.dfs, `<g class="wT">${w}</g><g class="ctx">${ctx}</g>${dims}${s}${top}${lv}${lab.render()}`, 'Развёртка задней стены 2 этажа: трассы В1, К1Н');
}

/* ---------- развёртка задней стены бара (вид из зала): X — вдоль стены, вверх — высота ---------- */
const TV_Z0 = EQUIPMENT.find(e => e.kind === 'tv' && e.wall === 'flight')?.z0 ?? 0;
/* mode 'em' — лист ЭМ-5 (розетки и кабели), 'tx' — лист ТХ-2 (оборудование); o.scale — N из 1:N (20). 'all' — как раньше. */
export function barWall(mode = 'all', o = {}){
  if (mode === 'tx') return barWallTx(o);
  if (mode === 'em') return barWallEm(o);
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
    b += s.kind === 'box' ? boxSym(s.x, s.z, 3.5) : rectS(s.x - 3.5, s.z - 3.5, s.x + 3.5, s.z + 3.5, s.kind === 'power' ? 'skP' : s.ip44 ? 'skW' : 'sk');
    b += textS(s.x, s.z + (s.z > 150 ? 9 : -9), sockId(s, s.mount === 'flight' ? ' на раме ТВ' : ''), 'skT', fs * .55);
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
  const box = [g.x0 - 40, Math.max(g.x1, v.x1) + 44, g.yTop - 50, v.y1 + 40];      // поле с запасом: подписи в мм длиннее, чем в см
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
/* Виды мебели для мебельщиков: part 'seats' — мебель 2 этажа (лист АИ-2, по умолчанию 1:25), 'work' — стеллаж склада
   и рабочие столы 1 этажа (АИ-3, 1:20). Размеры на бумаге — от масштаба (o.scale); ширина ряда — o.width мм (372:
   чертёж помещается в поле листа 385 × 218). В заголовке модели — позиции по data/mebel.js и их число. */
export function furnSheet(part = 'seats', o = {}){
  const seats = part === 'seats', Tp = paperFs(o.scale || (seats ? 25 : 20)), fs = Tp.dfs, u = Tp.u;
  const F2 = FURNITURE.filter(f => f.floor === 2);
  const pos = list => list.length ? ` — поз. ${list.map(f => f.id).join(', ')} (${list.length} шт.)` : '';
  const groups = new Map();
  for (const f of F2.filter(f => f.type === 'table' && f.w < 150)) { const k = `${f.w}×${f.d}×${f.h}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(f); }
  const arm = F2.filter(f => f.type === 'armchair'), em = arm.filter(f => f.color).length;
  const racks = FURNITURE.filter(f => f.type === 'shelf'), rack = racks[0];
  const items = seats ? [
    ['Диван' + pos(F2.filter(f => f.type === 'sofa')), MODELS.sofa, seatViews(MODELS.sofa, 'sofa')],
    ['Кресло' + pos(arm), { name: `${MODELS.armchair.name.replace(', коричневый велюр', ', велюр')}: коричневый — ${arm.length - em} шт., изумрудный — ${em} шт. (у перил)` }, seatViews(MODELS.armchair, 'arm')],
    ['Стул' + pos(F2.filter(f => f.type === 'chair')), MODELS.chair, seatViews(MODELS.chair, 'chair')],
    ['Большой стол' + pos(F2.filter(f => f.type === 'table' && f.w >= 150)), MODELS.bigTable, tableViews(MODELS.bigTable)],
    ...[...groups.values()].map(list => { const f = list[0];
      return [`Столик ${Lc(f.w, 0)} × ${Lc(f.d, 0)}` + pos(list), { name: f.name === 'Столик' ? 'модель не выбрана; высота — оценка' : `${f.name}; высота — оценка`, hEst: f.hEst }, tableViews(f)]; }),
  ] : [
    ...(rack ? [[`Стеллаж склада, секция ${Lc(rackViews(rack).w, 0)} — поз. ${racks.map(f => f.id).join(', ')}`, { name: `глубина ${Lc(rack.w, 0)}, высота ${Lc(rack.h || 200, 0)} — оценка; число секций — по длине стены`, hEst: true }, rackViews(rack)]] : []),
    ...FURNITURE.filter(f => f.floor === 1 && f.kind === 'work').map(f => [`Рабочий стол — поз. ${f.id}`, { name: 'металлокаркас, столешница — нержавеющая сталь' }, workViews(f)]),
  ];
  const gap = u(8), itemGap = u(14), W = u(o.width || 372), lh = Tp.sub * 1.25, below = u(13);
  // раскладка по рядам: сначала места и высоты, потом шаг рядов (низ подписей ряда не налезает на верх следующего)
  const lay = []; let cx = 0, row = 0;
  for (const [name, m, v] of items) {
    const need = 2 * v.w + v.d + 2 * gap + itemGap;
    if (cx > 0 && cx + need - itemGap > W) { cx = 0; row++; }
    const sub = wrapWords(String(m.model || m.name || ''), Math.max(12, Math.floor((need - itemGap) / (Tp.sub * PAPER.ch)))).slice(0, 3);
    const yS = v.h + u(3.5), yT = yS + sub.length * lh + u(1.5);
    lay.push({ name, m, v, ox: cx, row, sub, yS, yT, hTop: Math.max(v.d, yT + Tp.tag * .6) });
    cx += need;
  }
  const tops = [], rows = Math.max(0, ...lay.map(q => q.row)) + 1;
  for (let r = 0; r < rows; r++) tops.push(Math.max(...lay.filter(q => q.row === r).map(q => q.hTop)));
  const floorY = [0]; for (let r = 1; r < rows; r++) floorY.push(floorY[r - 1] - below - u(4) - tops[r]);
  const top = tops[0] + u(2), y = floorY.at(-1);
  let b = '';
  for (const { name, m, v, ox, row: rw, sub, yS, yT } of lay) {
    const h = v.h, xs = ox + v.w + gap, xt = xs + v.d + gap;
    b += `<g transform="translate(0 ${r1(-floorY[rw])})">`;            // ряд: пол на высоте floorY
    b += v.front(ox) + v.side(xs) + v.top(xt, 0);
    b += dimS(ox, 0, ox + v.w, 0, -u(4), v.w, fs) + dimS(ox, 0, ox, h, u(4), h, fs, !!m.hEst);
    b += dimS(xs, 0, xs + v.d, 0, -u(4), v.d, fs);
    if (v.sh) b += dimS(xs + v.d, 0, xs + v.d, v.sh, -u(4), v.sh, fs);
    b += textS(ox, yT, name, 'lbl', Tp.tag, { anchor: 'start' });
    sub.forEach((t, i) => { b += textS(ox, yS + (sub.length - 1 - i) * lh, t, 'sub', Tp.sub, { anchor: 'start' }); });
    b += textS(ox + v.w / 2, -u(10), 'спереди', 'sub', Tp.sub) + textS(xs + v.d / 2, -u(10), 'сбоку', 'sub', Tp.sub) + textS(xt + v.w / 2, -u(10), 'сверху', 'sub', Tp.sub);
    b += '</g>';
  }
  return svgDoc('fv' + part, -u(9), W + u(3), y - below, top, fs, b, seats ? 'Мебель — виды' : 'Стеллаж и рабочие столы — виды');
}

/* ---------- вход и вывеска на фасаде: дверь, узкое окно справа, фрамуга с LED-дисплеем, буквы над входом ---------- */
/* o.scale — лист АР-5 в масштабе 1:N: шрифт от бумаги (подписи не мельче 2,6 мм), поле по размерам,
   пояснения «фасад условно» и «размер согласован» — в примечаниях листа, а не на чертеже (не налезают на размер). */
export function facadeSign(o = {}){
  const al = !!o.scale, fs = al ? paperFs(o.scale).u(3.8) : 10, sg = EQUIPMENT.find(e => e.kind === 'sign'), tr = EQUIPMENT.find(e => e.kind === 'transom');
  const x0 = VEST_X0 + DOOR_U0, x1 = VEST_X0 + DOOR_U1, xd = x0 + D.vestibule.doorWidth, fr = FRAME;
  const top = sg ? sg.z0 + sg.h + 40 : H1, box = al ? [-60, W1 + 90, -38, Math.max(H1 + 10, top)] : [-60, W1 + 90, -40, Math.max(H1, top) + 30];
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
  if (!al) b += textS(box[0] + 4, box[3] - 14, 'Фасад у входа условно; размеры блока входа и низ вывески — оценка по фото владельца, замерить', 'sub', fs * .7, { anchor: 'start' });
  if (sg?.sizeNote && !al) b += textS(box[0] + 4, box[3] - 25, `Вывеска ${sg.w} × ${sg.h} см — размер ${sg.sizeNote}`, 'sub', fs * .7, { anchor: 'start' });
  return svgDoc('fs', ...box, fs, b, 'Вход и вывеска на фасаде');
}
/* узел 1: разрез по фрамуге — стекло в раме, за ним короб дисплея на распорной штанге; улица слева */
/* o.scale — лист АР-5, узел в масштабе 1:N: шрифт от бумаги, правое поле — по длине подписей справа от короба */
export function transomNode(o = {}){
  const al = !!o.scale, fs = al ? paperFs(o.scale).u(3.2) : 4, tr = EQUIPMENT.find(e => e.kind === 'transom');
  const yOut = FACADE_Y, yIn = -VEST_D, yg = -VEST_D - T / 2, fr = FRAME;
  const z0 = TRANSOM.z0 - (al ? 20 : 25), z1 = ENTRY_H + (al ? 20 : 25);
  const txR = tr ? yg + 1 + (tr.gap || 2) + tr.box + 6 + Math.max(...['распорная штанга между откосами', 'короб: модули, контроллер, БП'].map(t => t.length)) * fs * .8 * PAPER.ch + 4 : yIn + 30;
  const box = al ? [yOut - 30, Math.max(yIn + 30, txR), z0 - 6, z1 + 4] : [yOut - 30, yIn + 30, z0 - 10, z1 + 12];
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
const sockE = (u, s, fs, side = 1, tail = '') => (s.kind === 'box' ? boxSym(u, s.z, 3.5) : rectS(u - 3.5, s.z - 3.5, u + 3.5, s.z + 3.5, s.kind === 'power' ? 'skP' : s.ip44 ? 'skW' : 'sk')) +
  textS(u, s.z + side * (5 + fs * .45), sockId(s, tail), 'skT', fs * .55);
/* цепочка размеров по горизонтали: us — отметки вдоль стены, z — уровень, off — отступ размерной линии */
function chainS(us, z, off, fs){
  const a = [...new Set(us.map(v => Math.round(v * 10) / 10))].sort((p, q) => p - q);
  let o = '';
  for (let i = 1; i < a.length; i++) if (a[i] - a[i - 1] >= 4) o += dimS(a[i - 1], z, a[i], z, off, dec(a[i] - a[i - 1]), fs);
  return o;
}

/* правая стена 1 этажа, вид из зала: слева — задняя стена, справа — фасад */
/* mode 'em' — лист ЭМ-6 (розетки и кабели на правой стене; o.scale — N из 1:N, 25). 'all' — как раньше. */
export function wallRight1(mode = 'all', o = {}){
  if (mode === 'em') return wallRight1Em(o);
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
  // киоски у входа: стоят вплотную к правой стене, экраном в зал (габарит вдоль стены — с учётом поворота)
  const ks = EQUIPMENT.filter(e => e.kind === 'kiosk' && e.floor === 1).sort((a, c) => a.y - c.y);
  const kY = e => (e.rot || 0) % 180 ? e.w : e.d;
  for (const k of ks) b += rectS(U(k.y + kY(k) / 2), 0, U(k.y - kY(k) / 2), k.h, 'eq') + textS(U(k.y), k.h / 2, k.id, 'lbl in', fs * .75);
  if (ks.length) b += textS(U((ks[0].y + ks.at(-1).y) / 2), ks[0].h + 8, 'киоски самообслуживания', 'sub', fs * .65);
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
  // отметки
  const marks = [[0, '±0,000 пол'], [30, '+0,300 розетки'], [200, '+2,000 кабели'], ...(tvQ ? [[tvQ.z0, `${hz(tvQ.z0)} низ ТВ`], [tvQ.z0 + tvQ.h, `${hz(tvQ.z0 + tvQ.h)} верх ТВ`]] : []),
    ...socks.filter(s => s.z > 250).map(s => [s.z, `${hz(s.z)} ${s.id}`]), [ceil, `≈${hz(ceil)} низ перекрытия`]].sort((p, q) => p[0] - q[0]);
  let prev = -99; for (const [z, lab] of marks) { const zz = Math.max(z, prev + 9); b += lineS(xm, z, xm + 12, zz, 'dl') + textS(xm + 15, zz, lab, 'dt', fs * .7, { anchor: 'start' }); prev = zz; }
  // привязки от фасада (справа налево): киоски, розетки, витрина, край марша
  b += chainS([0, RW, U(FLIGHT_Y), U(v.y1), U(v.y0), ...socks.filter(s => s.z < 100).map(s => U(s.y)), ...ks.flatMap(k => [U(k.y - kY(k) / 2), U(k.y + kY(k) / 2)])], 0, -16, fs * .72);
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
/* mode 'em' — лист ЭМ-7, верх (розетки и кабели; o.scale — N из 1:N, 40). 'all' — как раньше. */
export function wall2Front(mode = 'all', o = {}){
  if (mode === 'em') return wall2FrontEm(o);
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
export function wall2Back(mode, o = {}){
  if (mode === 'vk') return wall2BackVK(o);           // лист ВК-5: трассы В1, К1Н, К1 (функция — в разделе «вода и канализация»)
  if (mode === 'em') return wall2BackEm(o);           // лист ЭМ-7, низ: розетки и кабели (функция — в разделе ЭО и ЭМ)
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
/* mode 'ai' — лист АИ-5 «Неоновая надпись»: неон, его размеры, лестница, перила, отметки; розетка — тонким знаком
   с номером и группой; без кабелей и труб (они на листах ЭМ и ВК). 'all' (по умолчанию) — как раньше. */
export function wall2Left(mode = 'all', o = {}){
  const ai = mode === 'ai';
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
  if (!ai) for (const l of ELEC_LINES) for (let i = 1; i < l.points.length; i++) {
    const a = l.points[i - 1], c = l.points[i], dz = l.floor === 2 ? 0 : -H1;
    if (a[0] <= 8 && c[0] <= 8 && Math.max(a[2], c[2]) + dz > zB) b += lineS(a[1], Math.max(a[2] + dz, zB), c[1], Math.max(c[2] + dz, zB), 'cab');
  }
  if (!ai) for (const p of PIPES) if (p.floor === 1 && p.points.some(q => q[2] > H1)) { const q = p.points.find(t => t[2] > H1); b += lineS(q[1], q[2] - H1, q[1], LAND_Z - H1, PIPE_CLS[p.sys]); }
  const socks = SOCKETS.filter(s => s.floor === 2 && s.x <= 6 && (!s.mount || s.mount === 'wall'));
  for (const s of socks) b += ai ? polyS([[s.y - 3.5, s.z - 3.5], [s.y + 3.5, s.z - 3.5], [s.y + 3.5, s.z + 3.5], [s.y - 3.5, s.z + 3.5]], 'ol', 'fill="none"')
    + textS(s.y, s.z - (5 + fs * .45), `${s.id} (${s.group})`, 'sub', fs * .55) : sockE(s.y, s, fs, -1);
  const rt = ELEC_LINES.find(l => /стояк/.test(l.group));
  if (rt && !ai) b += textS(rt.points[0][1] - fs * .7, -55, 'кабели с 1 этажа', 'sub', fs * .5, { rot: -90 });
  b += marksS(xm, [[LAND_Z - H1, `≈${hz(LAND_Z - H1)} площадка`], [0, '±0,000 пол 2 этажа'], [RAIL_H, `≈${hz(RAIL_H)} верх перил`], ...(ne ? [[ne.z0, `${hz(ne.z0)} низ надписи`], [ne.z0 + ne.h, `${hz(ne.z0 + ne.h)} верх надписи`]] : []),
    ...socks.map(s => [s.z, `${hz(s.z)} ${s.id}`]), ...(ai ? [] : [[210, '+2,100 кабели']]), [W2, `${hz(W2)} верх стены`]], fs);
  b += chainS([0, DEPTH2, ...(ne ? [ne.y - ne.w / 2, ne.y + ne.w / 2] : []), ...socks.map(s => s.y), FLIGHT_Y], zB, -fs * 1.4, fs * .7);
  return svgDoc('w2l', ...box, fs, b, 'Развёртка левой стены 2 этажа над лестницей');
}

/* ---------- 2 этаж: план расстановки мебели с позициями и привязками ---------- */
/* Лист АИ-1 (масштаб o.scale, по умолчанию 1:40): мебель — предмет листа (контур 0,5, номер позиции М… внутри, 3,2 мм),
   оборудование и сантехника — серым контуром с номером, стены — как на АР; привязки — цепочками в мм на бумажных отступах.
   Мебель не двигается: всё — из data/mebel.js. Трубы, свет, ТВ и неон — на своих листах. */
export function furnPlan2(o = {}){
  const bp = baseLayer(2, { scale: o.scale || 40, style: 'ar', stair: 'upper' }), Tp = bp.T, fs = Tp.dfs, sp = buildSpec();
  let b = hall2S(fs, sp.wx, { pipes: false, lights: false, tv: false, neon: false, notes: false, labels: false, fixtures: 'ctx', equipment: 'ctx', itemText: false });
  const ext = f => { const r = f.rot || 0, w = r % 180 ? f.d : f.w, d = r % 180 ? f.w : f.d; return { x0: f.x - w / 2, x1: f.x + w / 2, y0: f.y - d / 2, y1: f.y + d / 2 }; };
  const furn = FURNITURE.filter(f => f.floor === 2), equip = EQUIPMENT.filter(e => e.floor === 2 && e.d), fix = FIXTURES.filter(f => f.floor === 2 && f.w);
  for (const f of furn) { const e = ext(f), sz = Math.min(Tp.tag, (Math.min(e.x1 - e.x0, e.y1 - e.y0) - Tp.u(1)) / 1.1); b += textS(f.x, f.y, f.id, 'tg', Math.max(sz, Tp.sub)); }
  for (const f of [...equip, ...fix]) b += textS(f.x, f.y, f.id, 'ctxT', Tp.sub);
  const items = [...furn, ...equip];
  const F = id => { const f = items.find(i => i.id === id); return f ? ext(f) : null; };
  const hall = items.filter(f => f.x < STORE_X).map(ext);
  // вдоль задней стены и вдоль фасада: цепочки по X снаружи стен (8 мм)
  const backRow = hall.filter(e => e.y1 > DEPTH2 - Tp.u(20)), frontRow = hall.filter(e => e.y0 < Tp.u(10) && e.x0 < STORE_X - Tp.u(70));
  b += chainS([W1, STORE_X, ...backRow.flatMap(e => [e.x0, e.x1])], DEPTH2, T + Tp.ch1, fs);
  b += chainS([RAIL_X, STORE_X, ...frontRow.flatMap(e => [e.x0, e.x1]), ...(F('М12') ? [F('М12').x0, F('М12').x1] : [])], 0, -(T + Tp.ch1), fs);
  // от стен по Y: кресла со столиком у перил, большой стол, диван, киоск
  const vch = (x, ys, off) => { const a = [...new Set(ys.map(v => Math.round(v * 10) / 10))].sort((p, q) => p - q); let s = ''; for (let i = 1; i < a.length; i++) if (a[i] - a[i - 1] >= 4) s += dimS(x, a[i - 1], x, a[i], off, dec(a[i] - a[i - 1]), fs); return s; };
  const g6 = Tp.u(6);
  if (F('М1') && F('М2') && F('М3')) b += vch(F('М1').x1, [0, F('М1').y1, F('М2').y0, F('М2').y1, F('М3').y0, F('М3').y1], -g6);
  if (F('М12')) b += vch(F('М12').x0, [0, F('М12').y0, F('М12').y1], g6);
  if (F('М5')) b += vch(F('М5').x0, [F('М5').y1, back2(F('М5').x0)], g6) + (F('М6') ? vch(F('М6').x0, [F('М6').y1, F('М5').y0], g6) : '');
  if (F('О6')) b += vch(F('О6').x1, [F('О6').y0, F('О6').y1], -g6) + dimS(RAIL_X, F('О6').y0, F('О6').x1, F('О6').y0, -Tp.u(4), dec(F('О6').x1 - RAIL_X), fs);
  for (const dr of NEW_DOORS) if (dr.floor === 2) b += vch(STORE_X + STORE_T, [0, dr.from, dr.from + dr.width, STORE_Y + STORE_T, back2(STORE_X)], -Tp.ch1);
  return bp.svg(b, 'План расстановки мебели 2 этажа');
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

/* ---------- привязки на планах разделов (цепочки размеров в мм), 04.12.2026 ----------
   Грани стен этажа со стороны помещений — из geometry.js и data/otdelka.js, ничего не вписано вручную.
   Грань: a → b (внутренняя сторона помещения — слева, n — нормаль внутрь), t — толщина стены на чертеже,
   inner — перегородка (цепочка ставится внутри помещения), refs — края проёмов на этой грани, name — «от чего». */
const FACES = {};
function facesOf(floor){
  if (FACES[floor]) return FACES[floor];
  const f = [];
  const add = (a, b, n, t, name, inner = false, refs = []) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) return;
    let d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    if (-d[1] * n[0] + d[0] * n[1] < 0) { [a, b] = [b, a]; d = [-d[0], -d[1]]; }
    f.push({ a, b, L, d, n: [-d[1], d[0]], t, name, inner, refs });
  };
  const TW = GEO.T;
  if (floor === 1) {
    const P = GEO.F1, names = ['стена фасада', 'левый откос тамбура', 'дверь тамбура', 'правый откос тамбура', 'стена фасада', 'правая стена', 'задняя стена', 'левая стена'];
    P.forEach((p, i) => { const q = P[(i + 1) % P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); add(p, q, [-(q[1] - p[1]) / L, (q[0] - p[0]) / L], TW, names[i] || 'стена'); });
    add([GEO.CLOSET_X + GEO.CLOSET_T, GEO.WIND_Y], [GEO.CLOSET_X + GEO.CLOSET_T, GEO.Y_CUT], [1, 0], GEO.CLOSET_T, 'стенка кладовки', true);
  } else {
    const { LEN2: LX, STORE_X: SX, STORE_T: ST, STORE_Y: SY, back2: b2, DEPTH2: D2X } = GEO;
    const p1 = PARTITIONS.find(p => p.floor === 2 && Math.abs(p.x - SX) < 1);           // новая стена на линии стенки склада
    const doors = NEW_DOORS.filter(d => d.floor === 2 && d.wall === 'склад-зал').flatMap(d => [[SX, d.from], [SX, d.from + d.width]]);
    add([0, 0], [SX, 0], [0, 1], TW, 'стена фасада');
    add([SX + ST, 0], [LX, 0], [0, 1], TW, 'стена фасада');
    add([LX, 0], [LX, SY - ST], [-1, 0], TW, 'дальняя стена');
    add([LX, SY], [LX, b2(LX)], [-1, 0], TW, 'дальняя стена');
    add([0, b2(0)], [p1 ? p1.x : LX, b2(p1 ? p1.x : LX)], [0, -1], TW, 'задняя стена');
    if (p1) add([p1.x + p1.t, b2(p1.x + p1.t)], [LX, b2(LX)], [0, -1], TW, 'задняя стена');
    add([0, 0], [0, D2X], [1, 0], TW, 'левая стена');
    add([SX, 0], [SX, p1 ? b2(SX) : SY], [-1, 0], ST, p1 ? 'стена склада и П1' : 'стена склада', true, doors);
    add([SX + ST, 0], [SX + ST, SY - ST], [1, 0], ST, 'стенка склада', true);
    add([SX + ST, SY - ST], [LX, SY - ST], [0, -1], ST, 'стена санузла', true);
    if (p1) { add([p1.x + p1.t, SY], [LX, SY], [0, 1], ST, 'стена склада', true); add([p1.x + p1.t, SY], [p1.x + p1.t, b2(p1.x + p1.t)], [1, 0], p1.t, 'стена П1', true); }
  }
  return (FACES[floor] = f);
}
/* грань стены, у которой стоит точка (не дальше tol см): { face, t — расстояние вдоль грани от a, dist — от грани } */
export function faceOf(floor, x, y, tol = 10){
  let best = null;
  for (const F of facesOf(floor)) {
    const px = x - F.a[0], py = y - F.a[1], t = px * F.d[0] + py * F.d[1], dist = px * F.n[0] + py * F.n[1];
    if (t < -tol || t > F.L + tol || Math.abs(dist) > tol) continue;
    if (!best || Math.abs(dist) < Math.abs(best.dist)) best = { face: F, t: Math.max(0, Math.min(F.L, t)), dist };
  }
  return best;
}
/* Цепочка размеров вдоль линии a → b через точки ts (см от a). off — отступ размерной линии (+ — влево от a → b).
   Подписи — числа в см (на листах альбома сами станут мм); узкий промежуток получает число на выноске,
   попеременно выше и ниже размерной линии. o.q — набор индексов ts, примыкающие к которым размеры — оценка (≈). */
export function tieChainS(a, b, ts, off, Tp, o = {}){
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const pts = [...new Set(ts.map(t => Math.round(t * 10) / 10))].sort((p, q) => p - q);
  const P = t => [a[0] + d[0] * t, a[1] + d[1] * t], fs = Tp.dfs, opt = { gap: Tp.u(1), over: Tp.u(2) };
  let s = '', k = 0;
  for (let i = 1; i < pts.length; i++) {
    const len = pts[i] - pts[i - 1]; if (len < .5) continue;
    const lab = dec(len), q = o.q && (o.q.has(pts[i]) || o.q.has(pts[i - 1]));
    const chars = (PAPER.units === 'mm' ? String(Math.round(len * 10)) : lab).length + (q ? 1 : 0);
    const narrow = len * 10 / Tp.N < chars * 2.8 * PAPER.ch + 1;
    const A = P(pts[i - 1]), B = P(pts[i]);
    s += dimS(A[0], A[1], B[0], B[1], off, lab, fs, !!q, narrow ? { ...opt, lead: true, tOff: [0, k++ % 2 ? -fs * 1.3 : fs * 1.05] } : opt);
  }
  return s;
}
/* Привязки точек на стенах: одна цепочка на стену — от угла через центры всех точек до другого угла,
   снаружи стены на 8 мм бумаги (у перегородок — внутри помещения), и общий размер на 15 мм.
   pts — [{ x, y, id, q }] (q — место оценочное: размер со знаком ≈). Возвращает SVG.
   o.total — общий размер стены (по умолчанию да, если промежутков больше одного); o.refs — края проёмов (по умолчанию да);
   o.tol — допуск «у стены», см (10); o.side — 'out' | 'in' — принудительно снаружи или внутри. */
export function tieWallS(floor, pts, Tp, o = {}){
  const groups = new Map();
  for (const p of pts) {
    const f = faceOf(floor, p.x, p.y, o.tol ?? 10);
    if (!f) { console.warn(`привязка: точка ${p.id || `${p.x},${p.y}`} не у стены`); continue; }
    if (!groups.has(f.face)) groups.set(f.face, []);
    groups.get(f.face).push({ ...p, t: f.t });
  }
  let s = '';
  for (const [F, arr] of groups) {
    const refs = o.refs === false ? [] : F.refs.map(r => (r[0] - F.a[0]) * F.d[0] + (r[1] - F.a[1]) * F.d[1]).filter(t => t > 0 && t < F.L);
    const ts = [0, F.L, ...refs, ...arr.map(p => p.t)];
    const q = new Set(arr.filter(p => p.q).map(p => Math.round(p.t * 10) / 10));
    const inside = o.side ? o.side === 'in' : F.inner;
    const off1 = inside ? Tp.ch1 : -(F.t + Tp.ch1), off2 = inside ? Tp.ch2 : -(F.t + Tp.ch2);
    s += tieChainS(F.a, F.b, ts, off1, Tp, { q });
    const segs = new Set(ts.map(t => Math.round(t * 10) / 10)).size - 1;
    if (o.total ?? segs > 1) s += dimS(F.a[0], F.a[1], F.b[0], F.b[1], off2, dec(F.L), Tp.dfs, false, { gap: Tp.u(1), over: Tp.u(2) });
  }
  return s;
}
/* Грани для привязки потолочных и свободно стоящих точек: x0/x1 — левая/правая, y0/y1 — ближняя к фасаду/дальняя,
   с названиями («от левой стены»…). 2 этаж: в зале слева — перила второго света (до края марша) или левая стена. */
export function freeFaces(floor, x, y){
  const G = GEO;
  if (floor === 1) {
    if (y < 0) return { x0: G.VEST_X0, x1: G.VEST_X1, y0: -G.VEST_D, y1: 0, n: ['левого откоса', 'правого откоса', 'двери', 'проёма в зал'] };
    return { x0: 0, x1: G.W1 + (G.BACK_W - G.W1) * Math.max(0, y) / G.R1, y0: 0, y1: G.back1(x), n: ['левой стены', 'правой стены', 'стены фасада', 'задней стены'] };
  }
  const p1 = PARTITIONS.find(p => p.floor === 2 && Math.abs(p.x - G.STORE_X) < 1);
  if (x <= G.STORE_X) {
    const rail = y < G.FLIGHT_Y && x >= G.RAIL_X;
    return { x0: rail ? G.RAIL_X : 0, x1: G.STORE_X, y0: 0, y1: G.back2(x), n: [rail ? 'перил второго света' : 'левой стены', p1 ? 'стены склада и П1' : 'стены склада', 'стены фасада', 'задней стены'] };
  }
  if (y < G.STORE_Y) return { x0: G.STORE_X + G.STORE_T, x1: G.LEN2, y0: 0, y1: G.STORE_Y - G.STORE_T, n: ['стенки склада', 'дальней стены', 'стены фасада', 'стены санузла'] };
  return { x0: p1 ? p1.x + p1.t : G.STORE_X + G.STORE_T, x1: G.LEN2, y0: G.STORE_Y, y1: G.back2(x), n: [p1 ? 'стены П1' : 'стенки склада', 'дальней стены', 'стены склада', 'задней стены'] };
}
/* Привязка свободной точки к двум ближайшим граням: { x: { face, d }, y: { face, d } }, d — см (для таблиц: «от левой стены 1250»). */
export function freeTies(floor, x, y){
  const F = freeFaces(floor, x, y), dx0 = x - F.x0, dx1 = F.x1 - x, dy0 = y - F.y0, dy1 = F.y1 - y;
  return { x: dx0 <= dx1 ? { face: F.n[0], d: dx0, at: F.x0 } : { face: F.n[1], d: dx1, at: F.x1 },
           y: dy0 <= dy1 ? { face: F.n[2], d: dy0, at: F.y0 } : { face: F.n[3], d: dy1, at: F.y1 } };
}
/* Привязки потолочных и свободных точек. Точки на одной линии (|Δy| ≤ 5 см, в одном помещении) — ряд: цепочка вдоль ряда
   от левой грани до правой (на 4 мм бумаги ближе к фасаду) и один размер от ближней к фасаду грани до ряда.
   Одиночная точка — два размера до ближайших граней по X и по Y. pts — [{ x, y, id, q }].
   o.rowTol — допуск ряда, см (5); o.rowOff — сдвиг цепочки ряда, мм бумаги (−4: к фасаду; + — вглубь). */
export function tieFreeS(floor, pts, Tp, o = {}){
  const zone = p => { const F = freeFaces(floor, p.x, p.y); return `${F.x0}|${F.x1}|${F.y0}`; };
  const rows = [];
  for (const p of [...pts].sort((a, b) => a.y - b.y)) {
    const r = rows.find(r => Math.abs(r.y - p.y) <= (o.rowTol ?? 5) && r.z === zone(p));
    if (r) r.pts.push(p); else rows.push({ y: p.y, z: zone(p), pts: [p] });
  }
  const fs = Tp.dfs, opt = { gap: Tp.u(1), over: Tp.u(2) };
  let s = '';
  for (const r of rows) {
    if (r.pts.length === 1) {
      const p = r.pts[0], t = freeTies(floor, p.x, p.y);
      if (t.x.d > .5) s += dimS(t.x.at, p.y, p.x, p.y, 0, dec(t.x.d), fs, !!p.q, opt);
      if (t.y.d > .5) s += dimS(p.x, t.y.at, p.x, p.y, 0, dec(t.y.d), fs, !!p.q, opt);
      continue;
    }
    const yr = r.pts.reduce((a, p) => a + p.y, 0) / r.pts.length, F = freeFaces(floor, r.pts[0].x, yr);
    const q = new Set(r.pts.filter(p => p.q).map(p => Math.round(p.x * 10) / 10));
    s += tieChainS([F.x0, yr], [F.x1, yr], [0, F.x1 - F.x0, ...r.pts.map(p => p.x - F.x0)], Tp.u(o.rowOff ?? -4), Tp, { q: new Set([...q].map(v => Math.round((v - F.x0) * 10) / 10)) });
    const p0 = [...r.pts].sort((a, b) => a.x - b.x)[0];
    s += dimS(p0.x, F.y0, p0.x, yr, 0, dec(yr - F.y0), fs, r.pts.some(p => p.q), opt);
  }
  return s;
}

/* ---------- легенда: знаки условных обозначений (у каждого листа своя легенда — legend() в docs/docs.js) ---------- */
const LT = paperFs(37.5);           // знак легенды: окно 60 × 30 единиц вписано в клетку 18 × 8 мм → 1 мм ≈ 3,75 единицы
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
    /* трубы ВК — линия 0,5 с кодом системы в разрыве (ГОСТ 21.206-2012); стояк — кружок Ø2,2 мм, как на планах ВК */
    case 'pB': case 'pK': case 'pKn': { const c = { pB: 'В1', pK: 'К1', pKn: 'К1Н' }[kind], g = c.length * LT.sub * PAPER.ch / 2 + LT.u(.8);
      return s(lineS(-28, 0, -g, 0, kind) + textS(0, 0, c, `tg ${kind}T`, LT.sub) + lineS(g, 0, 28, 0, kind)); }
    case 'vkExist': return s(`<circle class="thin" cx="-14" cy="0" r="${r1(LT.u(1.6))}"/>` + lineS(-2, 0, 26, 0, 'thin'));
    case 'vkFrag': return s(rectS(-24, -9, 24, 9, 'vkFrag'));
    case 'pump': return s(rectS(-12, -8, 12, 8, 'pumpR'));
    case 'filt': return s(rectS(-12, -6, 12, 6, 'filtR'));
    case 'riser': return s(`<circle class="pBSt" cx="-8" cy="0" r="${r1(LT.u(1.1))}"/><circle class="pKnSt" cx="8" cy="0" r="${r1(LT.u(1.1))}"/>`);
    case 'dashed': return s(rectS(-22, -6, 22, 6, 'dash'));
    case 'curt': return s(plineS(Array.from({ length: 23 }, (_, i) => [-22 + i * 2, 2.5 * Math.sin(i / 8 * Math.PI * 2)]), 'curt'));
    case 'sec': return s(lineS(-24, 0, 24, 0, 'sec'));
    case 'est': return s(`<text class="dt q" x="0" y="0" font-size="11" text-anchor="middle" dominant-baseline="central">≈135</text>`);
    case 'sockOut': return s(sockSym(0, 0, null, 9, {}) + `<text class="skH" x="12" y="0" font-size="7" dominant-baseline="central">IP65</text>`);
    /* W1: розетка на развёртке (вид спереди) — квадрат 3 мм с кружком гнезда; кабель одной линией с номерами групп */
    case 'sockE': return s(rectS(-LT.u(1.5), -LT.u(1.5), LT.u(1.5), LT.u(1.5), 'sk') + `<circle class="skC" cx="0" cy="0" r="${r1(LT.u(1))}"/>`);
    case 'sockEW': return s(rectS(-LT.u(1.5), -LT.u(1.5), LT.u(1.5), LT.u(1.5), 'skW') + `<circle class="skC" cx="0" cy="0" r="${r1(LT.u(1))}"/>`);
    /* коробка подключения (клеммная), не розетка: на плане (boxP) и на развёртке (boxE) — квадрат с крестом */
    case 'boxP': return s(boxSym(0, 0, 9 * .75));
    case 'boxE': return s(boxSym(0, 0, LT.u(1.5)));
    case 'cableG': { const h = LT.u(1); return s(plineS([[-26, 0], [26, 0]], 'cab run', 'fill="none"') + plineS([[-h, h], [0, h], [0, -h], [h, -h]], 'cabZ', 'fill="none"') + textS(0, -LT.u(2.6), 'гр.1, 2, 4', 'tgS', LT.sub)); }
    /* знаки легенд на листах (04.12.2026): клетка легенды 18 × 8 мм, 1 мм бумаги ≈ LT.u(1) единиц */
    case 'cam': return s(camSym(-4, 0, 0, LT.sym));
    case 'camSector': return s(polyS([[-22, 0], [22, -12], [22, 12]], 'camSec') + camSym(-22, 0, 0, LT.sym));
    case 'det': return s(detSym(0, 0, LT.sym));
    case 'beam': return s(rectS(-22, -5, 22, 5, 'dash'));
    case 'room': return s(roomTagS({ n: 1, at: [0, 0], short: '' }, LT, { name: false }));
    case 'ctx': return s(`<g class="ctx">${rectS(-20, -7, 20, 7, 'ol')}</g>`);
    case 'wallBg': return s(`<g class="wT">${rectS(-22, -5, 22, 5, 'w')}</g>`);
    case 'wallAr': return s(rectS(-22, -5, 22, 5, 'w'));
    case 'outletB': return s(lineS(-20, 0, 0, 0, 'pB') + `<circle class="outB" cx="0" cy="0" r="${r1(LT.u(.8))}"/>`);
    case 'outletK': return s(lineS(-20, 0, -LT.u(1.2), 0, 'pK') + `<circle class="outK" cx="0" cy="0" r="${r1(LT.u(1.2))}"/>`);
    case 'lvl': return s(levelS(-14, -12, '+1,100', paperFs(30), 1, { ext: -27 }));   // знак выше клетки — показан в 0,8 натуральной величины
    case 'slope': return s(lineS(-24, 6, 24, -2, 'pK') + textS(0, 8, 'i=0,030 →', 'dt', LT.dim));
    case 'dem': return s(rectS(-22, -5, 22, 5, 'dash') + hatchS([[-22, -5], [22, -5], [22, 5], [-22, 5]], LT));
    case 'wallNew': return s(rectS(-22, -4, 22, 4, 'wn') + hatchS([[-22, -4], [22, -4], [22, 4], [-22, 4]], LT));
    case 'above': return s(lineS(-26, 0, 26, 0, 'above'));
    case 'bundle': return s(plineS([[-26, -3], [26, -3]], 'cab') + textS(0, 4, 'гр.1, 2, 4', 'cabT', LT.sub));
    case 'pePlan': return s(rectS(-14, -8, 14, 8, 'peR') + textS(0, 0, 'ПЭ', 'tg', LT.sub));
    case 'ext': return s(rectS(-LT.u(1.25), -LT.u(1.25), LT.u(1.25), LT.u(1.25), 'extS'));
    case 'aid': { const h = LT.u(1.25); return s(rectS(-h, -h, h, h, 'aidS') + lineS(-h * .6, 0, h * .6, 0, 'aidX') + lineS(0, -h * .6, 0, h * .6, 'aidX')); }
    /* ОВ (js/ov-sheets.js): воздуховод в масштабе, на схеме — одной толстой линией, стояк, решётки, вентилятор, клапан,
       отверстие в фасаде с наружной решёткой, существующее отверстие на развёртке (оценка), движение воздуха, зона 1 м у извещателя */
    case 'ovDuct': { const b = ovBandS([[-24, 0], [24, 0]], 100, LT.u(.5)); return s(b.k + b.w); }
    case 'ovDuctS': return s(plineS([[-26, 0], [26, 0]], 'ovS', 'fill="none"'));
    case 'ovRiser': { const b = ovBandS([[-26, 0], [2, 0]], 100, LT.u(.5)); return s(b.k + b.w + ovRiserS(2, 0, LT.u(1.8))); }
    case 'ovGrille': return s(ovGrilleS(0, 0, [1, 0], LT.u(5), LT.u(2.2)));
    case 'ovGrilleS': { const y = LT.u(2.4), W = LT.u(1.2); return s(lineS(-26, y, 26, y, 'ovS') + ovGrilleS(0, y - W / 2 - LT.u(.45), [1, 0], LT.u(3.2), W, { arrow: [0, -1], al: LT.u(3) })); }
    case 'ovFan': return s(lineS(-26, 0, 26, 0, 'ovS') + ovFanS(0, 0, LT.u(2.4), 0));
    case 'ovValve': return s(lineS(-26, 0, 26, 0, 'ovS') + ovValveS(0, 0, [1, 0], LT.u(3), LT.u(1.4)));
    case 'ovOut': return s(`<g class="wT">${rectS(-22, -2.5, 22, 6.5, 'w')}</g>` + ovSleeveS(0, 6.5, -2.5, LT.u(1.1), LT));
    case 'ovHole': return s(ovHoleS(0, 0, LT.u(1.8)));
    case 'ovFlow': { const b = ovBandS([[-24, 0], [24, 0]], 100, LT.u(.5)); return s(b.k + b.w + ovArrowS(0, 0, [1, 0], LT.u(2), LT.u(1.2))); }
    case 'ovZone': return s(ovZoneS(0, 0, 13, LT));
    /* знак «Выход» на ключевых планах ПЭ-3 (js/safety-sheets.js): прямоугольник 4 × 2,2 мм со стрелкой к выходу */
    case 'exitSign': { const w = LT.u(2), h = LT.u(1.1); return s(rectS(-w, -h, w, h, 'peR') + polyS([[-w * .5, -h * .55], [w * .55, 0], [-w * .5, h * .55]], 'ink')); }
    default: return '';
  }
}
