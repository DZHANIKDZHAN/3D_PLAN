/* Листы комплекта ОВ альбома docs/ (этап 8, владелец 04.12.2026): одна общая вытяжная система «ОВ В1»
   (не путать с водопроводом В1 — data/santehnika.js).
   - ovPlan(этаж, o) — план вентиляции 1 или 2 этажа (М 1:50): воздуховоды в масштабе двумя линиями, решётки ВР с расходом,
     вентилятор ВВ1, обратные клапаны КО1, КО2, отверстия в фасаде Отв1, Отв2 с наружными решётками НР, стояк, стрелки движения
     воздуха, отметки осей (от чистого пола своего этажа), привязки в мм к стенам, перилам и круглому окну.
   - ovAxo(o) — схема системы ОВ В1 одной толстой линией (М 1:50): фронтальная изометрия без искажения по осям; плоскость
     чертежа — фасад, X — вдоль фасада слева направо (как на планах), Y (вглубь от фасада) — под 45° вверх-влево:
     u = x − y·cos45°, v = Z + y·sin45°. Так ветка бара (у задней стены) уходит влево-вверх и не ложится на трассу у фасада.
     Отметки осей — от ±0,000 = чистый пол 1 этажа (как на схемах ВК).
   - ovWall(o) — развёртка стены фасада 2 этажа у отверстий (М 1:25), вид из зала: слева — к складу, справа — перила второго
     света (как развёртки стены фасада в js/sheets.js). По ней владелец ищет отверстия изнутри: привязки от края круглого окна
     и от перил, высота от пола 2 этажа.
   Оформление — ГОСТ 21.602-2016; на листы — только пункты, сверенные в references/normy.md (docs.js срезает остальные:
   NO_CLAUSE, VERIFIED_CL). Марка системы на всех подписях — MARK («ОВ В1»), не голое «В1»: В1 — водопровод на листах ВК.
   Всё — из data/ventilyaciya.js и js/geometry.js; координат помещения здесь нет. Текст и знаки — в мм бумаги через paperFs(N).
   Всё в данных — оценка (est): места отверстий — по фото фасада, размеры к ним — со знаком ≈ (на экране оранжевым).
   Знаки ОВ — функции ov…S ниже; ими же рисует легенду legendSymbol() в js/sheets.js (этот модуль sheets.js не импортирует).
   Без аргументов функции строят чертёж для листа альбома (ovPlan() — 1 этаж). Сайт эти чертежи не показывает. */
import { H1, T, W1, L1, LEN2, RAIL_X, STORE_X, STORE_Y, FLIGHT_Y, W2, BEAMS, BEAM_Z, P, winXabs, SLAB, RAIL_H, back1, back2 } from './geometry.js';
import { r1, polyS, plineS, lineS, rectS, textS, dimS, svgDoc, dec, PAPER, paperFs, levelS, levelsS, baseLayer, outlineOf, ROOMS } from './plans.js';
import { vkTags } from './vk-schemes.js';
import { TOP_ITEMS } from './bar.js';
import { equipment as EQUIPMENT } from '../data/oborudovanie.js';
import { furniture as FURNITURE, models as MODELS } from '../data/mebel.js';
import { points as ELEC_POINTS } from '../data/elektrika.js';
import { partitions as PARTITIONS } from '../data/otdelka.js';
import { detectors as DETECTORS } from '../data/bezopasnost.js';
import { outlets as OUTLETS, systems as SYSTEMS, ducts as DUCTS, grilles as GRILLES, fans as FANS, valves as VALVES,
  outsideGrilles as OUT_GRILLES } from '../data/ventilyaciya.js';

const hz = z => Math.abs(z) < .05 ? '±0,000' : `${z >= 0 ? '+' : '−'}${(Math.abs(z) / 100).toFixed(3).replace('.', ',')}`;
const SYS = SYSTEMS[0] || { id: 'В1', mark: 'ОВ В1' };
const MARK = SYS.mark || `ОВ ${SYS.id}`;
const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const segBox = (a, b, m) => [Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m];
const unit = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
const gSize = g => String(g.size || '150×100').split(/[×x]/).map(Number);       // решётка, мм: [длина, ширина]
const fl2 = (d, q) => q[2] + (d.floor === 2 ? H1 : 0);                           // отметка точки от ±0,000
const outletOf = id => OUTLETS.find(o => o.id === id);
const WIN_L = winXabs() - P.winD / 2, WIN_R = winXabs() + P.winD / 2;              // края круглого окна (x)

/* ===================== знаки ===================== */
/* полоса вдоль ломаной pts (2D) с полушириной h и продлением концов ext — контур для воздуховода «в две линии» */
function bandPts(pts, h, ext = 0){
  const n = pts.length; if (n < 2) return null;
  const dir = i => unit(pts[i], pts[i + 1]);
  const Lt = [], Rt = [];
  for (let i = 0; i < n; i++) {
    let p = pts[i], nr, k = 1;
    if (i === 0) { const d = dir(0); nr = [-d[1], d[0]]; p = [p[0] - d[0] * ext, p[1] - d[1] * ext]; }
    else if (i === n - 1) { const d = dir(n - 2); nr = [-d[1], d[0]]; p = [p[0] + d[0] * ext, p[1] + d[1] * ext]; }
    else {
      const d1 = dir(i - 1), d2 = dir(i), n1 = [-d1[1], d1[0]], n2 = [-d2[1], d2[0]];
      const m = [n1[0] + n2[0], n1[1] + n2[1]], ml = Math.hypot(m[0], m[1]) || 1;
      nr = [m[0] / ml, m[1] / ml]; k = 1 / Math.max(.35, nr[0] * n1[0] + nr[1] * n1[1]);
    }
    Lt.push([p[0] + nr[0] * h * k, p[1] + nr[1] * h * k]); Rt.push([p[0] - nr[0] * h * k, p[1] - nr[1] * h * k]);
  }
  return [...Lt, ...Rt.reverse()];
}
/* Воздуховод круглый на плане и развёртке — в масштабе двумя линиями. pts — ось [[x, y], …] без повторов, d — Ø, мм,
   lw — толщина линии в единицах чертежа. Возвращает { k, w }: чёрный контур и белая середина. Лист рисует сначала все k,
   потом все w — стыки и тройники нескольких воздуховодов сливаются в один контур. */
export function ovBandS(pts, d, lw){
  const k = bandPts(pts, d / 20 + lw, lw), w = bandPts(pts, d / 20, 0);
  return k ? { k: polyS(k, 'ovDk'), w: polyS(w, 'ovDw') } : { k: '', w: '' };
}
/* Вертикальный участок воздуховода (стояк, подъём, опуск) на плане: сечение — круг с диагональю. r — радиус. */
export function ovRiserS(x, y, r){
  const c = r * Math.SQRT1_2;
  return `<circle class="ovRis" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(r)}"/>` + lineS(x - c, y - c, x + c, y + c, 'ovGrL');
}
/* Решётка вентиляционная: прямоугольник len × wid вдоль dir с двумя рейками жалюзи. o.arrow — [nx, ny]: стрелка движения
   воздуха к решётке с этой стороны (вытяжка — воздух входит в решётку), o.al — её длина. */
export function ovGrilleS(x, y, dir, len, wid, o = {}){
  const d = dir, n = [-d[1], d[0]], a = len / 2, b = wid / 2;
  const Pt = (s, t) => [x + d[0] * s + n[0] * t, y + d[1] * s + n[1] * t];
  let s = polyS([Pt(-a, -b), Pt(a, -b), Pt(a, b), Pt(-a, b)], 'ovGr');
  for (const t of [-b / 3, b / 3]) { const p = Pt(-a * .78, t), q = Pt(a * .78, t); s += lineS(p[0], p[1], q[0], q[1], 'ovGrL'); }
  if (o.arrow) {
    const u = o.arrow, L = o.al || len * .8, tip = [x + u[0] * (b + L * .08), y + u[1] * (b + L * .08)], tail = [tip[0] + u[0] * L, tip[1] + u[1] * L];
    s += lineS(tail[0], tail[1], tip[0] + u[0] * L * .3, tip[1] + u[1] * L * .3, 'ovGrL') + ovArrowS(tip[0] + u[0] * L * .18, tip[1] + u[1] * L * .18, [-u[0], -u[1]], L * .38, L * .26);
  }
  return s;
}
/* Вентилятор (канальный): круг корпуса r и две лопасти — залитые треугольники от центра. ang — поворот лопастей, градусы. */
export function ovFanS(x, y, r, ang = 0){
  const a = ang * Math.PI / 180, u = [Math.cos(a), Math.sin(a)], n = [-u[1], u[0]], L = r * .82, W = r * .42;
  const tri = sg => polyS([[x, y], [x + sg * u[0] * L + n[0] * W, y + sg * u[1] * L + n[1] * W], [x + sg * u[0] * L - n[0] * W, y + sg * u[1] * L - n[1] * W]], 'ovFanB');
  return `<circle class="ovFan" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(r)}"/>` + tri(1) + tri(-1);
}
/* Клапан обратный: поперёк воздуховода прямоугольник wid × len (len — вдоль dir), заслонка — диагональ, ось — точка. */
export function ovValveS(x, y, dir, wid, len){
  const d = dir, n = [-d[1], d[0]], a = len / 2, b = wid / 2;
  const Pt = (s, t) => [x + d[0] * s + n[0] * t, y + d[1] * s + n[1] * t];
  const p = Pt(-a * .7, b * .85), q = Pt(a * .7, -b * .85);
  return polyS([Pt(-a, -b), Pt(a, -b), Pt(a, b), Pt(-a, b)], 'ovVal') + lineS(p[0], p[1], q[0], q[1], 'ovFlap') +
    `<circle class="ink" cx="${r1(p[0])}" cy="${r1(-p[1])}" r="${r1(Math.max(wid, len) * .09)}"/>`;
}
/* Стрелка движения воздуха: залитый треугольник длиной L и шириной W, центр в (x, y), остриём по dir. */
export function ovArrowS(x, y, dir, L, W){
  const d = dir, n = [-d[1], d[0]], tip = [x + d[0] * L / 2, y + d[1] * L / 2], bs = [x - d[0] * L / 2, y - d[1] * L / 2];
  return polyS([tip, [bs[0] + n[0] * W / 2, bs[1] + n[1] * W / 2], [bs[0] - n[0] * W / 2, bs[1] - n[1] * W / 2]], 'ovArr');
}
/* Существующее отверстие, место по фото (оценка): штриховой круг (на экране оранжевый) и осевые линии. */
export function ovHoleS(x, y, r){
  const e = r * 1.45;
  return `<circle class="ovHole" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(r)}"/>` + lineS(x - e, y, x + e, y, 'ovCl') + lineS(x, y - e, x, y + e, 'ovCl');
}
/* Отверстие в стене на плане: гильза поперёк стены (y0 → y1) шириной 2·half — штриховой контур (оценка);
   на наружной грани y1 — наружная решётка (толстая черта с рейками) и стрелка выброса наружу. */
export function ovSleeveS(x, y0, y1, half, Tp){
  const mm = Tp.u, sg = Math.sign(y1 - y0) || -1, g = half + mm(.6);
  let s = polyS([[x - half, y0], [x + half, y0], [x + half, y1], [x - half, y1]], 'ovHole');
  s += lineS(x - g, y1, x + g, y1, 'ovOg');
  return s + ovArrowS(x, y1 + sg * mm(2.2), [0, sg], mm(1.8), mm(1.3));
}
/* Наружная решётка на схеме и развёртке: квадрат a × a с рейками. */
export function ovOutS(x, y, a){
  const h = a / 2;
  return rectS(x - h, y - h, x + h, y + h, 'ovGr') + [-h / 3, h / 3].map(t => lineS(x - h * .78, y + t, x + h * .78, y + t, 'ovGrL')).join('');
}
/* Автономный извещатель (подоснова, лист ПС) и зона 1 м вокруг него, где не ставят решётки (СП 484.1311500.2020, п. 6.6.32). */
export function ovZoneS(x, y, R, Tp, id = ''){
  const h = Tp.u(1.25);
  return `<circle class="ovZone" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(R)}"/><g class="ctx">${rectS(x - h, y - h, x + h, y + h, 'ol')}</g>` +
    (id ? textS(x + h + Tp.u(.4), y - h - Tp.sub * .5, id, 'ctxT', Tp.sub, { anchor: 'start' }) : '');
}

/* ===================== общее для листов ===================== */
/* Цепочка размеров вдоль a → b через точки ts (см от a); off — отступ размерной линии (+ — влево от a → b);
   q — отметки ts (округлённые до 0,1), примыкающие к которым размеры — оценка (≈). Как tieChainS в js/sheets.js. */
function chainS(a, b, ts, off, Tp, q = new Set()){
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const pts = [...new Set(ts.map(t => Math.round(t * 10) / 10))].sort((p, r) => p - r);
  const Pt = t => [a[0] + d[0] * t, a[1] + d[1] * t], fs = Tp.dfs, opt = { gap: Tp.u(1), over: Tp.u(2) };
  let s = '', k = 0;
  for (let i = 1; i < pts.length; i++) {
    const len = pts[i] - pts[i - 1]; if (len < .5) continue;
    const qq = q.has(pts[i]) || q.has(pts[i - 1]);
    const chars = (PAPER.units === 'mm' ? String(Math.round(len * 10)) : dec(len)).length + (qq ? 1 : 0);
    const narrow = len * 10 / Tp.N < chars * 2.8 * PAPER.ch + 1;
    const A = Pt(pts[i - 1]), B = Pt(pts[i]);
    s += dimS(A[0], A[1], B[0], B[1], off, dec(len), fs, qq, narrow ? { ...opt, lead: true, tOff: [0, k++ % 2 ? -fs * 1.3 : fs * 1.05] } : opt);
  }
  return s;
}
const qSet = (...vs) => new Set(vs.map(v => Math.round(v * 10) / 10));
/* ось воздуховода на плане без повторов (вертикальные участки схлопываются) */
const plan2 = pts => pts.map(q => [q[0], q[1]]).filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > .5);
/* вертикальные участки: { x, y, d, lo, hi, up, duct } — по координатам 1 этажа для ducts 1 этажа */
function verticals(){
  const out = [];
  for (const d of DUCTS) for (let i = 1; i < d.points.length; i++) {
    const a = d.points[i - 1], b = d.points[i];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > .5 || Math.abs(b[2] - a[2]) < 1) continue;
    out.push({ x: a[0], y: a[1], d: d.d, lo: fl2(d, [0, 0, Math.min(a[2], b[2])]), hi: fl2(d, [0, 0, Math.max(a[2], b[2])]), up: b[2] > a[2], duct: d });
  }
  return out;
}
/* направление воздуховода на плане у точки (x, y) этажа fl — для поворота решётки и клапана */
function planDirAt(fl, x, y){
  let best = null;
  for (const d of DUCTS) {
    const p = plan2(d.points);
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], ab = [b[0] - a[0], b[1] - a[1]], L2 = ab[0] ** 2 + ab[1] ** 2;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * ab[0] + (y - a[1]) * ab[1]) / L2));
      const dist = Math.hypot(a[0] + ab[0] * t - x, a[1] + ab[1] * t - y) + (d.floor === fl ? 0 : 5);
      if (!best || dist < best.dist) best = { dist, dir: unit(a, b) };
    }
  }
  return best ? best.dir : [1, 0];
}
/* позиция бара под решёткой (О…): ближайший по X прибор на столешнице — серый номер на плане 1 этажа */
const ownerOf = g => TOP_ITEMS.reduce((b, i) => { const dx = Math.max(i.x0 - g.x, 0, g.x - i.x1); return !b || dx < b.dx ? { i, dx } : b; }, null)?.i;
const fmtFlow = v => `${v} м³/ч`;
const levText = (a, b) => Math.abs(a - b) < .5 ? hz(a) : `${hz(Math.max(a, b))}…${hz(Math.min(a, b))}`;

/* ===================== план вентиляции этажа ===================== */
/* ОВ, план 1 или 2 этажа (М 1:50). Подоснова — baseLayer: серые стены, лестница, номера помещений, серые контуры мебели
   и оборудования (на 1 этаже — линия бара, приборы на столешницах; номера тех, над которыми решётки), автономные извещатели
   с зоной 1 м. Предмет листа — чёрным: воздуховоды в масштабе, решётки, вентилятор, клапан, стояк, отверстия; подписи —
   на полках (vkTags), отметки осей — от чистого пола этажа; привязки — цепочками в мм (≈ — оценка).
   o.scale — N (50); o.margin — поле за стенами, мм бумаги (1 этаж 11,5, 2 этаж 14 — как планы СВН); o.roomAt — места
   номеров помещений { n: [x, y] }; o.box — своё поле [minX, maxX, minY, maxY]. */
export function ovPlan(floor = 1, o = {}){
  const fl = floor === 2 ? 2 : 1, N = o.scale || 50, Tp = paperFs(N), mm = Tp.u, lw = mm(.5);
  const gr = GRILLES.filter(g => g.floor === fl);
  const own1 = fl === 1 ? [...new Set(gr.map(ownerOf).filter(Boolean).map(i => i.id))] : [];
  const tv = EQUIPMENT.filter(e => e.kind === 'tv' && e.floor === fl && (fl === 1 ? e.wall === 'flight' : true)).map(e => e.id);
  const ctx = fl === 1
    ? ['barLine', { ids: TOP_ITEMS.map(i => i.id).filter(id => !own1.includes(id)), label: false }, { ids: own1, label: true }, { ids: tv, label: false }]
    : ['furniture', 'equipment', 'fixtures', { ids: tv, label: false }];
  const roomAt = { ...(fl === 1 ? { 2: [W1 - mm(5), FLIGHT_Y + mm(4.6)] } : {}), ...(o.roomAt || {}) };   // бар: номер у края марша, справа — середина занята воздуховодом
  const B = baseLayer(fl, { scale: N, style: 'trade', stair: fl === 1 ? 'lower' : 'upper', rooms: true, roomAt, beams: fl === 2, above: fl === 1,
    margin: o.margin ?? (fl === 1 ? 11.5 : 14), id: `ov${fl}`, ctx, box: o.box });
  /* 2 этаж: под фасадом две цепочки привязок (8 и 15 мм за стеной) и подписи узких размеров — поле снизу 23 мм */
  const box = fl === 2 && !o.box ? [B.box[0], B.box[1], Math.min(B.box[2], -T - mm(23)), B.box[3]] : B.box, lab = vkTags(Tp, box, [3, 6, 10, 15, 21, 28, 36, 45]), obst = [];
  /* занятые места: номера помещений, серые номера приборов, стены и поля с цепочками привязок */
  for (const r of ROOMS) if (r.floor === fl) {
    const [x, y] = roomAt[r.n] || r.at, rr = mm(3.5), w = Math.max(rr, r.short.length * Tp.sub * .3);
    obst.push([x - w, y - rr - Tp.sub * 1.4, x + w, y + rr]);
  }
  for (const id of own1) { const c = outlineOf(id, 1)?.c; if (c) obst.push([c[0] - Tp.sub * 1.3, c[1] - Tp.sub * .7, c[0] + Tp.sub * 1.3, c[1] + Tp.sub * .7]); }
  if (fl === 2) obst.push([box[0], box[2], box[1], 0], [box[0], Math.min(back2(0), back2(LEN2)), box[1], box[3]], [LEN2, box[2], box[1], box[3]], [box[0], box[2], 0, box[3]]);
  else obst.push([box[0], Math.min(back1(0), back1(W1)), box[1], box[3]], [-T, box[2], 0, box[3]], [W1, 0, W1 + T, box[3]]);

  /* автономные извещатели (лист ПС) и зона 1 м — серым */
  let zone = '';
  for (const d of DETECTORS.filter(q => q.floor === fl)) {
    zone += ovZoneS(d.x, d.y, 100, Tp, d.id);
    obst.push([d.x - mm(1.4), d.y - mm(1.4), d.x + mm(1.4) + d.id.length * Tp.sub * PAPER.ch + mm(.4), d.y + mm(1.4)]);
  }

  /* воздуховоды этажа: сначала все чёрные контуры, потом белые середины */
  const mine = DUCTS.filter(d => d.floor === fl);
  let dk = '', dw = '', sym = '';
  const P2 = new Map();
  for (const d of mine) {
    const p = plan2(d.points); P2.set(d, p);
    if (p.length < 2) continue;
    const b = ovBandS(p, d.d, lw); dk += b.k; dw += b.w;
    for (let i = 1; i < p.length; i++) obst.push(segBox(p[i - 1], p[i], d.d / 20 + lw));
  }
  /* вертикальные участки этого этажа: стояк между этажами, подъём под маршем, спуск к вентилятору */
  const fanHere = (x, y) => FANS.some(f => f.floor === fl && Math.hypot(f.x - x, f.y - y) < 2);
  for (const v of verticals()) {
    const onF1 = v.lo < H1 - .5, onF2 = v.hi > H1 + .5;
    if (!(fl === 1 ? onF1 && v.duct.floor === 1 : onF2)) continue;
    if (fanHere(v.x, v.y)) continue;
    const r = Math.max(v.d / 20, mm(1.4));
    sym += ovRiserS(v.x, v.y, r); obst.push([v.x - r, v.y - r, v.x + r, v.y + r]);
    const cross = v.lo < H1 - .5 && v.hi > H1 + .5;
    if (cross) {
      const top = v.hi - H1, bot = v.lo;
      lab.add({ x: v.x - r * .7, y: v.y + r * .7, dir: fl === 1 ? [-1, .5] : [-.4, 1], id: `стояк ${fl}`,
        // 1 этаж — узкий лист (≈105 мм): строки короткие, чтобы подпись встала между лестницей и воздуховодом
        lines: fl === 1 ? [[`${MARK} Ø${v.d} · стояк`, 'tg'], ['на 2 этаж, в углу у фасада', 'tgS', Tp.sub], [`ось ${hz(bot)} → 2 эт. ${hz(top)}`, 'tgS', Tp.sub]]
          : [[`${MARK} Ø${v.d} · стояк с 1 этажа`, 'tg'], [`ветка бара; в проёме второго света, до ${hz(top)}`, 'tgS', Tp.sub]] });
    }
  }
  /* решётки */
  for (const g of gr) {
    const [gl, gw] = gSize(g), L = Math.max(gl / 10, mm(3)), W = Math.max(gw / 10, mm(2)), dir = planDirAt(fl, g.x, g.y);
    sym += ovGrilleS(g.x, g.y, dir, L, W); obst.push([g.x - L / 2, g.y - L / 2, g.x + L / 2, g.y + L / 2]);
    const where = g.face === 'up' ? 'верх' : 'низ';
    lab.add({ x: g.x, y: g.y, dir: fl === 1 ? [-.3, -1] : g.y < 60 ? [.2, 1] : [-1, -.3], id: g.id,
      lines: [[`${g.id} · ${fmtFlow(g.flow)}`, 'tg'], [`${g.size} · ${where} ${hz(g.z)}`, 'tgS', Tp.sub]] });
  }
  /* вентилятор и обратные клапаны */
  for (const f of FANS.filter(q => q.floor === fl)) {
    const r = Math.max(mm(2.4), f.d / 20 + 5);
    sym += ovFanS(f.x, f.y, r, 0); obst.push([f.x - r, f.y - r, f.x + r, f.y + r]);
    const kv = VALVES.find(v => v.floor === fl && v.axis === 'z' && Math.hypot(v.x - f.x, v.y - f.y) < 2);
    const half = (f.len || 30) / 2;
    lab.add({ x: f.x + r * .7, y: f.y + r * .7, dir: [.5, 1], id: f.id,
      lines: [[`${f.id} · ${fmtFlow(f.flow)}`, 'tg'], [`вентилятор канальный Ø${f.d}, ≈${String(f.power).replace('.', ',')} кВт`, 'tgS', Tp.sub],
        [`${hz(f.z - half)}…${hz(f.z + half)}${kv ? `; под ним ${kv.id}` : ''}; питание ${f.socket} · ${f.group}`, 'tgS', Tp.sub]] });
  }
  for (const v of VALVES.filter(q => q.floor === fl && q.axis !== 'z')) {
    const dir = v.axis === 'y' ? [0, 1] : [1, 0], W = v.d / 10 + mm(1.2), L = mm(1.6);
    sym += ovValveS(v.x, v.y, dir, W, L); obst.push([v.x - W / 2, v.y - W / 2, v.x + W / 2, v.y + W / 2]);
    lab.add({ x: v.x, y: v.y, dir: [0, -1], id: v.id, lines: [[`${v.id} · Ø${v.d}`, 'tg'], ['клапан обратный', 'tgS', Tp.sub]] });
  }
  /* отверстия в фасаде и наружные решётки */
  const outF = OUTLETS.filter(q => q.floor === fl);
  for (const ot of outF) {
    const half = Math.max(ot.d / 20, mm(.9)), ng = OUT_GRILLES.find(q => q.outlet === ot.id);
    sym += ovSleeveS(ot.x, ot.y, -T, half, Tp);
    obst.push([ot.x - half - mm(.6), -T - mm(3.4), ot.x + half + mm(.6), 0]);
    // второе отверстие с тем же Ø и высотой — коротко «то же» (у отверстий тесно: вентилятор, стояк, цепочки привязок)
    const same = ot !== outF[0] && ot.d === outF[0].d && Math.abs(ot.z - outF[0].z) < .5;
    lab.add({ x: ot.x, y: ot.y + mm(.6), dir: ot.x < (OUTLETS[0].x + OUTLETS.at(-1).x) / 2 ? [-.6, 1] : [.6, 1], id: ot.id,
      lines: same ? [[`${ot.id} · то же`, 'tg q'], ...(ng ? [[`снаружи ${ng.id}`, 'tgS', Tp.sub]] : [])]
        : [[`${ot.id} · Ø≈${ot.d} · ≈${hz(ot.z)}`, 'tg q'], ['существующее; найти и замерить', 'tgS q', Tp.sub], ...(ng ? [[`снаружи ${ng.id}`, 'tgS', Tp.sub]] : [])] });
  }
  /* стрелки движения воздуха — на участках длиннее 12 мм бумаги, мимо решёток и клапанов */
  const busy = [...gr, ...FANS.filter(f => f.floor === fl), ...VALVES.filter(v => v.floor === fl)].map(q => [q.x, q.y]);
  for (const d of mine) {
    const p = P2.get(d);
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < mm(12)) continue;
      const u = unit(a, b);
      const t = [.5, .32, .68, .2, .8].find(t => !busy.some(q => Math.hypot(a[0] + (b[0] - a[0]) * t - q[0], a[1] + (b[1] - a[1]) * t - q[1]) < mm(4.5)));
      if (t === undefined) continue;
      sym += ovArrowS(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, u, mm(2), Math.min(mm(1.2), d.d / 10 * .7));
    }
  }
  /* подписи участков: Ø, отметка оси, расход — у самого длинного отрезка; другие длинные отрезки с другой отметкой — только отметка */
  for (const d of mine) {
    if (d.role === 'outlet') continue;                             // ноги тройника к отверстиям — подписаны у отверстий
    const p = d.points, segs = [];
    for (let i = 1; i < p.length; i++) { const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (L > .5) segs.push({ a: p[i - 1], b: p[i], L }); }
    if (!segs.length) continue;
    const main = segs.reduce((m, s) => s.L > m.L ? s : m);
    const mid = s => [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
    const nrm = s => { const u = unit(s.a, s.b); let n = [-u[1], u[0]]; if (s.a[1] < 60 && s.b[1] < 60) n = [n[0] * Math.sign(n[1] || 1), Math.abs(n[1])]; return n; };
    for (const s of segs) {
      if (s !== main && (s.L < mm(20) || Math.abs(Math.min(s.a[2], s.b[2]) - Math.min(main.a[2], main.b[2])) < .5)) continue;
      const [x, y] = mid(s);
      // 1 этаж — узкий лист: подпись столбиком (Ø, отметка, расход — по строке), чтобы встала между стенами
      // 1 этаж, второй отрезок (коллектор под маршем): между ним и ходом над ТВ-меню стоят подписи решёток — подпись вниз-вправо
      lab.add({ x, y, dir: fl === 1 && s !== main ? [-.3, -1] : nrm(s), id: `${d.id} ${segs.indexOf(s)}`, lines: fl === 1
        ? (s === main ? [[`${MARK} Ø${d.d}`, 'tg'], [`ось ${levText(s.a[2], s.b[2])}`, 'tgS', Tp.sub], [fmtFlow(d.flow), 'tgS', Tp.sub]]
          : [[`Ø${d.d} · ось`, 'tgS', Tp.sub], [levText(s.a[2], s.b[2]), 'tgS', Tp.sub]])
        : s === main
        ? [[`${MARK} Ø${d.d} · ${levText(s.a[2], s.b[2])}`, 'tg'], [`${fmtFlow(d.flow)}${d.role === 'branch' && /санузел/.test(d.note || '') ? ' · из санузла' : ''}`, 'tgS', Tp.sub]]
        : [[`Ø${d.d} · ${levText(s.a[2], s.b[2])}`, 'tgS', Tp.sub]] });
    }
  }

  /* привязки, мм */
  let dims = '';
  const dimOpt = { gap: mm(1), over: mm(2) };
  if (fl === 2) {
    /* вдоль фасада: стояк, перила, отверстия, края окна, решётки, спуск ветки санузла, стена склада */
    const vf = verticals().find(v => v.lo < H1 - .5 && v.hi > H1 + .5);
    const g2 = gr.filter(g => g.y < 60), ts = [0, STORE_X, RAIL_X, WIN_L, WIN_R, ...OUTLETS.map(q => q.x), ...g2.map(g => g.x), ...(vf ? [vf.x] : [])];
    const b1 = DUCTS.find(d => d.floor === 2 && d.role === 'branch' && d.points[0][0] > STORE_X);
    const xb = b1 ? b1.points.find(q => q[0] < STORE_X)?.[0] : null;
    if (xb) ts.push(xb);
    dims += chainS([0, 0], [STORE_X, 0], ts, -(T + Tp.ch1), Tp, qSet(...OUTLETS.map(q => q.x), ...g2.map(g => g.x), ...(vf ? [vf.x] : []), ...(xb ? [xb] : [])));
    dims += chainS([0, 0], [STORE_X, 0], [0, RAIL_X, WIN_L, WIN_R, STORE_X], -(T + Tp.ch2), Tp);
    /* оси трасс от стены фасада — у концов участков, мимо самих воздуховодов: у стояка (слева от него) и у поворота
       магистрали вглубь (справа от него) */
    const br = DUCTS.find(d => d.floor === 2 && d.role === 'branch' && d.points[0][0] < STORE_X);
    const tr = DUCTS.find(d => d.floor === 2 && d.role === 'trunk');
    const y1 = br?.points[0][1], y2 = tr?.points[0][1];
    if (y1) { const x = Math.min(...br.points.map(q => q[0])) - mm(4); dims += dimS(x, 0, x, y1, 0, dec(y1), Tp.dfs, true, { ...dimOpt, lead: true, tOff: [-mm(2.5), mm(1)] }); obst.push([x - mm(6), 0, x + mm(.5), y1 + mm(2)]); }
    if (y2) { const x = Math.max(...tr.points.filter(q => q[1] < 60).map(q => q[0])) + mm(5); dims += dimS(x, 0, x, y2, 0, dec(y2), Tp.dfs, true, { ...dimOpt, lead: true, tOff: [mm(2.5), mm(1)] }); obst.push([x - mm(.5), 0, x + mm(6), y2 + mm(2)]); }
    /* ветка санузла: от стены склада до оси, по санузлу — от стены П1 и дальней стены, от стены склада до оси */
    if (b1 && xb) {
      const yb = b1.points[0][1], p1 = PARTITIONS.find(p => p.floor === 2 && p.room), x0 = p1 ? p1.x + p1.t : STORE_X;
      dims += dimS(xb, STORE_Y * .55, STORE_X, STORE_Y * .55, 0, dec(STORE_X - xb), Tp.dfs, true, { ...dimOpt, lead: true, tOff: [mm(5), mm(3)] });
      const tsW = [0, LEN2 - x0, ...gr.filter(g => g.x > x0).map(g => g.x - x0), ...VALVES.filter(v => v.floor === 2 && v.x > x0).map(v => v.x - x0)];
      dims += chainS([x0, yb], [LEN2, yb], tsW, -mm(6), Tp, qSet(...tsW.slice(2)));
      const gW = gr.find(g => g.x > x0);
      if (gW) dims += dimS(gW.x + mm(6), STORE_Y, gW.x + mm(6), yb, 0, dec(yb - STORE_Y), Tp.dfs, true, { ...dimOpt, lead: true, tOff: [mm(1), mm(4)] });
    }
  } else {
    /* бар: решётки и выход из-под марша — цепочкой вдоль задней стены, от задней стены до оси коллектора */
    const bar = mine[0], ts = [0, W1, ...gr.map(g => g.x)];
    const yb = bar ? bar.points[0][1] : null;
    if (bar) for (let i = 1; i < bar.points.length; i++) { const a = bar.points[i - 1], b = bar.points[i]; if (Math.abs(a[1] - yb) < 1 && Math.abs(b[1] - yb) > 1) ts.push(a[0]); }
    dims += chainS([0, back1(0)], [W1, back1(W1)], ts, T + Tp.ch1, Tp, qSet(...ts.slice(2)));
    if (yb) dims += dimS(W1 - mm(9), yb, W1 - mm(9), back1(W1 - mm(9)), 0, dec(back1(W1 - mm(9)) - yb), Tp.dfs, true, { ...dimOpt, lead: true, tOff: [mm(1), -mm(4)] });
    /* ход над телевизорами-меню: от края марша; стояк — от стены фасада и от края перекрытия (перил 2 этажа) */
    const run = bar && bar.points.find((q, i) => i && Math.abs(q[1] - bar.points[i - 1][1]) < .5 && Math.abs(q[0] - bar.points[i - 1][0]) > 30 && q[1] < yb - 30);
    if (run) dims += dimS(run[0] - mm(16), run[1], run[0] - mm(16), FLIGHT_Y, 0, dec(FLIGHT_Y - run[1]), Tp.dfs, true, { ...dimOpt, lead: true, tOff: [-mm(1), mm(4)] });
    const vr = verticals().find(v => v.lo < H1 - .5 && v.hi > H1 + .5);
    if (vr) {
      dims += dimS(vr.x, 0, vr.x, vr.y, 0, dec(vr.y), Tp.dfs, true, { ...dimOpt, lead: true, tOff: [-mm(1), -mm(4)] });
      dims += dimS(vr.x, vr.y + mm(16), RAIL_X, vr.y + mm(16), 0, dec(RAIL_X - vr.x), Tp.dfs, true, { ...dimOpt, lead: true, tOff: [mm(3), mm(3)] });
    }
  }
  for (const b of obst) lab.obstacle(b);
  return B.svg(`<g class="ctx">${zone}</g>${dk}${dw}${dims}${sym}${lab.render()}`, `Вентиляция ${fl} этажа: ${MARK}`, box);
}

/* ===================== схема системы ===================== */
/* ОВ, схема системы ОВ В1 одной линией (М 1:50): воздуховоды — толстая основная линия, Ø и расход у каждого участка,
   решётки ВР с расходом и стрелкой входа воздуха, вентилятор ВВ1, обратные клапаны КО1, КО2, отверстия Отв1, Отв2
   в стене фасада и наружные решётки НР, стрелки движения воздуха, отметки осей от ±0,000 = чистый пол 1 этажа,
   линия чистого пола 2 этажа, оси проекции. o.scale — N (50); o.margin — поле для подписей, мм бумаги
   [слева, справа, снизу, сверху]. */
export function ovAxo(o = {}){
  const N = o.scale || 50, Tp = paperFs(N), mm = Tp.u, K = Math.SQRT1_2;
  const prj = q => [q[0] - q[1] * K, q[2] + q[1] * K];                // q — [x, y, Z от ±0,000]
  const A = (d, q) => [q[0], q[1], fl2(d, q)];
  const U = [], V = [], obst = [];
  const ext = q => { U.push(q[0]); V.push(q[1]); return q; };
  let geo = '', sym = '', ctx = '';
  /* воздуховоды */
  const its = DUCTS.map(d => ({ d, P: d.points.map(q => A(d, q)) }));
  const segs = [];
  for (const it of its) {
    const uv = it.P.map(q => ext(prj(q)));
    geo += plineS(uv, 'ovS', 'fill="none"');
    for (let i = 1; i < uv.length; i++) { obst.push(segBox(uv[i - 1], uv[i], mm(.8))); segs.push({ a: uv[i - 1], b: uv[i], A: it.P[i - 1], B: it.P[i], it }); }
  }
  /* где на линии стоит точка (x, y, Z): ближайшая точка воздуховода (3D) — для решёток, клапанов, вентилятора */
  const onDuct = q => {
    let best = null;
    for (const s of segs) {
      const ab = [s.B[0] - s.A[0], s.B[1] - s.A[1], s.B[2] - s.A[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1;
      const t = Math.max(0, Math.min(1, ((q[0] - s.A[0]) * ab[0] + (q[1] - s.A[1]) * ab[1] + (q[2] - s.A[2]) * ab[2]) / L2));
      const c = [s.A[0] + ab[0] * t, s.A[1] + ab[1] * t, s.A[2] + ab[2] * t], dist = Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]);
      if (!best || dist < best.dist) best = { dist, c, s };
    }
    return best;
  };
  const busy = [];
  /* решётки: прямоугольник у линии со стороны лица (низ — под линией, верх — над) и стрелка входа воздуха */
  for (const g of GRILLES) {
    const on = onDuct([g.x, g.y, g.z + (g.floor === 2 ? H1 : 0)]), c = prj(on.c), up = g.face === 'up' ? 1 : -1;
    const u = unit(on.s.a, on.s.b), dir = Math.abs(u[1]) > .9 ? [1, 0] : u;
    const L = mm(3.2), W = mm(1.2), at = [c[0], c[1] + up * (W / 2 + mm(.45))];
    sym += ovGrilleS(at[0], at[1], dir[0] < 0 ? [-dir[0], -dir[1]] : dir, L, W, { arrow: [0, up], al: mm(3) });
    const bb = [at[0] - L / 2, Math.min(at[1], at[1] + up * mm(4.3)) - W / 2, at[0] + L / 2, Math.max(at[1], at[1] + up * mm(4.3)) + W / 2];
    obst.push(bb); ext([bb[0], bb[1]]); ext([bb[2], bb[3]]); busy.push(c);
    g._t = { x: at[0], y: at[1] + up * mm(2.2) };
  }
  /* вентилятор и клапаны */
  for (const f of FANS) {
    const c = prj(onDuct([f.x, f.y, f.z + (f.floor === 2 ? H1 : 0)]).c), r = mm(2.4);
    sym += ovFanS(c[0], c[1], r, 0); obst.push([c[0] - r, c[1] - r, c[0] + r, c[1] + r]); busy.push(c); f._c = c;
  }
  for (const v of VALVES) {
    const on = onDuct([v.x, v.y, v.z + (v.floor === 2 ? H1 : 0)]), c = prj(on.c), u = unit(on.s.a, on.s.b);
    sym += ovValveS(c[0], c[1], u, mm(3), mm(1.4)); obst.push([c[0] - mm(1.8), c[1] - mm(1.8), c[0] + mm(1.8), c[1] + mm(1.8)]); busy.push(c); v._c = c;
  }
  /* отверстия: участок сквозь стену фасада (штрихом — существующее отверстие), стена — серый контур, наружные решётки */
  const zs = OUTLETS.map(q => q.z + (q.floor === 2 ? H1 : 0)), xs = OUTLETS.map(q => q.x);
  if (OUTLETS.length) {
    const x0 = Math.min(...xs) - mm(5), x1 = Math.max(...xs) + mm(5), z0 = Math.min(...zs) - mm(4), z1 = Math.max(...zs) + mm(4);
    const fr = [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]].map(prj), bk = [[x0, -T, z0], [x1, -T, z0], [x1, -T, z1], [x0, -T, z1]].map(prj);
    ctx += polyS(fr, 'ol', 'fill="none"') + polyS(bk, 'ol', 'fill="none"') + [0, 1, 2, 3].map(i => lineS(fr[i][0], fr[i][1], bk[i][0], bk[i][1], 'ol')).join('');
    [...fr, ...bk].forEach(ext);
  }
  for (const ot of OUTLETS) {
    const Z = ot.z + (ot.floor === 2 ? H1 : 0), a = prj([ot.x, 0, Z]), b = prj([ot.x, -T, Z]), ng = OUT_GRILLES.find(q => q.outlet === ot.id);
    geo += lineS(a[0], a[1], b[0], b[1], 'ovHoleS');
    const u = unit(a, b), tip = [b[0] + u[0] * mm(3.4), b[1] + u[1] * mm(3.4)];
    sym += ovOutS(b[0], b[1], mm(2.2)) + ovArrowS(tip[0], tip[1], u, mm(2), mm(1.3));
    obst.push(segBox(a, tip, mm(1.6))); ext(tip); ot._c = b; ot._a = a;
  }
  /* стрелки движения воздуха */
  for (const s of segs) {
    const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); if (L < mm(10)) continue;
    const t = [.5, .3, .7].find(t => !busy.some(q => Math.hypot(s.a[0] + (s.b[0] - s.a[0]) * t - q[0], s.a[1] + (s.b[1] - s.a[1]) * t - q[1]) < mm(4.5)));
    if (t === undefined) continue;
    sym += ovArrowS(s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t, unit(s.a, s.b), mm(2.2), mm(1.4));
  }

  const Lbox = () => [Math.min(...U), Math.max(...U), Math.min(...V), Math.max(...V)];
  const g0 = Lbox(), mg = o.margin || [30, 44, 16, 20];
  const box = [g0[0] - mm(mg[0]), g0[1] + mm(mg[1]), g0[2] - mm(mg[2]), g0[3] + mm(mg[3])];

  /* отметки осей: свободные концы, изломы по высоте, тройники; одинаковые ближе 30 мм бумаги не повторяются */
  const marks = [];
  const addMark = (q, text, qq = false) => {
    const [u, v] = prj(q);
    if (marks.some(m => Math.abs(m.Z - q[2]) < .5 && Math.hypot(m.u - u, m.v - v) < mm(30))) return;
    marks.push({ u, v, Z: q[2], text: text ?? hz(q[2]), q: qq });
  };
  const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1.2;
  for (const it of its) it.P.forEach((q, i) => {
    const P = it.P, end = i === 0 || i === P.length - 1;
    const bend = !end && (Math.abs(P[i - 1][2] - q[2]) > .5) !== (Math.abs(P[i + 1][2] - q[2]) > .5);
    const joint = end && its.some(o => o !== it && o.P.some(p => near(p, q)));
    if (end && !joint && i === P.length - 1 && it.d.role === 'outlet') return;    // конец у отверстия — отметкой отверстия ниже
    if (end || bend || joint) addMark(q);
  });
  for (const ot of OUTLETS) addMark([ot.x, ot.y, ot.z + (ot.floor === 2 ? H1 : 0)], `≈${hz(ot.z + (ot.floor === 2 ? H1 : 0))}`, true);
  let lv = '';
  for (const m of marks) {
    const w = Math.max(mm(12), m.text.length * Tp.dim * PAPER.ch + mm(2)), a = mm(3) / Math.SQRT2, hh = mm(5.6) + Tp.dim * 1.1;
    let best = null;
    for (const lift of [0, mm(3), mm(6), mm(10), -mm(9)]) {
      for (const dx of [4, 8, 13, 19, 26]) for (const side of [1, -1]) {
        const x = m.u + side * mm(dx), zz = m.v + lift;
        const b = side > 0 ? [x - a, zz + mm(1), x + w, zz + hh] : [x - w, zz + mm(1), x + a, zz + hh];
        const bad = obst.filter(q => hit(q, b)).length + (b[0] < box[0] || b[2] > box[1] || b[3] > box[3] || b[1] < box[2] ? 50 : 0);
        if (!best || bad < best.bad) best = { x, zz, b, side, bad };
        if (!bad) break;
      }
      if (best && !best.bad) break;
    }
    lv += levelS(best.x, m.v, m.text, Tp, best.side, { ext: m.u, zz: best.zz, q: m.q });
    obst.push(best.b, segBox([m.u, m.v], [best.x, best.zz], mm(.3)));
    ext([best.b[0], best.b[1]]); ext([best.b[2], best.b[3]]);
  }

  /* подписи на полках */
  const Tg = vkTags(Tp, box, [3, 6, 10, 15, 21, 28, 36]);
  for (const b of obst) Tg.obstacle(b);
  for (const it of its) {                                             // участок: Ø и расход у самого длинного отрезка
    const ss = segs.filter(s => s.it === it);
    if (!ss.length) continue;
    const s = ss.reduce((m, q) => Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) > Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) ? q : m);
    const vert = Math.abs(s.A[0] - s.B[0]) < .5 && Math.abs(s.A[1] - s.B[1]) < .5;
    const first = it === its.find(q => q.d.role === 'trunk');
    const what = it.d.role === 'riser' ? 'стояк в углу второго света' : it.d.role === 'outlet' ? `в ${(it.d.note || '').match(/Отв\d/)?.[0] || 'отверстие'}` : '';
    Tg.add({ x: (s.a[0] + s.b[0]) / 2, y: (s.a[1] + s.b[1]) / 2, dir: vert ? [-1, .2] : [0, 1], id: it.d.id,
      lines: [[`${first ? `${MARK} ` : ''}Ø${it.d.d} · ${fmtFlow(it.d.flow)}`, 'tg'], ...(what ? [[what, 'tgS', Tp.sub]] : [])] });
  }
  for (const g of GRILLES) Tg.add({ x: g._t.x, y: g._t.y, dir: g.face === 'up' ? [0, 1] : [0, -1], id: g.id,
    lines: [[`${g.id} · ${fmtFlow(g.flow)}`, 'tg'], [`${g.size} · ${g.place.split(/,|\s[—–]\s/)[0]}`, 'tgS', Tp.sub]] });
  for (const f of FANS) Tg.add({ x: f._c[0], y: f._c[1], dir: [1, .15], id: f.id,
    lines: [[`${f.id} · ${fmtFlow(f.flow)}`, 'tg'], [`вентилятор канальный Ø${f.d}`, 'tgS', Tp.sub], [`≈${String(f.power).replace('.', ',')} кВт · ${f.socket} · ${f.group}`, 'tgS', Tp.sub]] });
  for (const v of VALVES) Tg.add({ x: v._c[0], y: v._c[1], dir: v.axis === 'z' ? [1, -.2] : [0, 1], id: v.id,
    lines: [[`${v.id} · Ø${v.d}`, 'tg'], ['клапан обратный', 'tgS', Tp.sub]] });
  for (const ot of OUTLETS) {
    const ng = OUT_GRILLES.find(q => q.outlet === ot.id);
    Tg.add({ x: ot._c[0], y: ot._c[1], dir: ot.x <= Math.min(...xs) ? [-.5, -1] : [.6, -1], id: ot.id,
      lines: [[`${ot.id} · Ø≈${ot.d}${ng ? ` · ${ng.id}` : ''}`, 'tg q'], ['в стене фасада; найти и замерить', 'tgS q', Tp.sub]] });
  }
  const tags = Tg.render();
  for (const it of Tg.items) if (it.bbox) { ext([it.bbox[0], it.bbox[1]]); ext([it.bbox[2], it.bbox[3]]); }

  /* оси проекции — знак в свободном углу: x — вдоль фасада, y — вглубь от фасада (под 45°), z — вверх */
  {
    const L = mm(8), d45 = [-K, K], ly = L * .7;
    const rel = [-ly * K - mm(3), -mm(1), L + mm(3.5), L + mm(3.5)];
    const taken = [...obst, ...Tg.items.filter(i => i.bbox).map(i => i.bbox)];
    const [a0, a1, b0, b1] = Lbox();
    const cands = [[a0 - rel[0], b0 - rel[1]], [a0 - rel[0], b1 - rel[3]], [a1 - rel[2], b0 - rel[1]], [a1 - rel[2], b1 - rel[3]]];
    let o0 = cands.find(c => !taken.some(q => hit(q, [c[0] + rel[0], c[1] + rel[1], c[0] + rel[2], c[1] + rel[3]])));
    if (!o0) o0 = [a0 - rel[0] - mm(1) - (rel[2] - rel[0]), b0 - rel[1]];   // всё занято — левее схемы
    const arr = (p, u, t, anchor, dy = 0) => lineS(o0[0], o0[1], p[0], p[1], 'ovGrL') + ovArrowS(p[0] - u[0] * mm(.8), p[1] - u[1] * mm(.8), u, mm(1.6), mm(1)) +
      textS(p[0] + u[0] * mm(1.8), p[1] + u[1] * mm(1.8) + dy, t, 'tgS', Tp.sub, { anchor });
    const px = [o0[0] + L, o0[1]], pz = [o0[0], o0[1] + L], py = [o0[0] + d45[0] * ly, o0[1] + d45[1] * ly];
    ctx += arr(px, [1, 0], 'x', 'start') + arr(pz, [0, 1], 'z', 'middle', mm(.4)) + arr(py, d45, 'y', 'end');
    ext([o0[0] + rel[0], o0[1] + rel[1]]); ext([o0[0] + rel[2], o0[1] + rel[3]]);
  }

  /* линия чистого пола 2 этажа — штрихпунктир через всю схему, подпись на свободном месте */
  const [x0, x1, y0, y1] = Lbox();
  let ref = '';
  if (H1 > y0 - mm(5) && H1 < y1 + mm(5)) {
    ref += lineS(x0, H1, x1, H1, 'vkRef');
    const t = `${hz(H1)} — чистый пол 2 этажа (у фасада)`, w = t.length * Tp.sub * PAPER.ch;
    const placed = [...obst, ...Tg.items.filter(i => i.bbox).map(i => i.bbox)];
    let at = null;
    for (let x = x1 - w - mm(1); x >= x0; x -= mm(4)) { const b = [x, H1 + mm(.4), x + w, H1 + mm(.4) + Tp.sub * 1.2]; if (!placed.some(q => hit(q, b))) { at = x; break; } }
    if (at !== null) ref += textS(at, H1 + mm(.5) + Tp.sub * .6, t, 'tgS', Tp.sub, { anchor: 'start' });
  }
  const pad = mm(2);
  return svgDoc('ovax', x0 - pad, x1 + pad, y0 - pad, y1 + pad, Tp.dfs, `<g class="ctx">${ctx}</g>${ref}${geo}${sym}${lv}${tags}`, `Схема системы ${MARK}`);
}

/* ===================== развёртка стены фасада 2 этажа ===================== */
/* ОВ, развёртка стены фасада 2 этажа у отверстий (М 1:25), вид из зала: X зеркально (слева — к складу, справа — перила второго
   света и стояк в проёме). Показаны: круглое окно, перила (торец у стены), серые контуры мебели у стены и коробка питания Р35,
   воздуховоды в масштабе двумя линиями (по стене с окном, от стояка, спуск с вентилятором ВВ1 и клапаном КО2, тройник на два
   отверстия), решётки, отверстия Отв1, Отв2 (оценка — штрихом, ≈), отметки от чистого пола 2 этажа, привязки в мм от перил
   и от края окна. Слева и снизу — линии обрыва. o.scale — N (25); o.x0, o.x1 — границы участка стены по X, см
   (по умолчанию от стояка − 40 мм бумаги до решётки за окном + 30 мм бумаги). */
export function ovWall(o = {}){
  const N = o.scale || 25, Tp = paperFs(N), mm = Tp.u, lw = mm(.5);
  const U = x => -x;                                                 // вид из зала: X зеркально
  const vr = verticals().find(v => v.lo < H1 - .5 && v.hi > H1 + .5);
  const g2 = GRILLES.filter(g => g.floor === 2 && g.y < 60);
  const xR = o.x0 ?? Math.min(RAIL_X, vr ? vr.x : RAIL_X) - mm(16);
  const gL = g2.filter(g => g.x > WIN_R).map(g => g.x);
  const xL = o.x1 ?? (gL.length ? Math.min(...gL) : WIN_R + 60) + mm(12);
  const zB = -mm(18), zTop = W2;
  const box = [U(xL) - mm(40), U(xR) + mm(46), zB - mm(34), zTop + mm(14)];
  const lab = vkTags(Tp, box, [3, 6, 10, 15, 21, 28, 36, 45, 55]), obst = [];
  /* стена: поле, пол 2 этажа (справа от перил — проём второго света, стена уходит вниз), верх стены, обрывы */
  let w = polyS([[U(xL), 0], [U(RAIL_X), 0], [U(RAIL_X), zB], [U(xR), zB], [U(xR), zTop], [U(xL), zTop]], 'fl');
  w += rectS(U(xL), -SLAB, U(RAIL_X), 0, 'w') + lineS(U(xL), zTop, U(xR), zTop, 'thin');
  const zig = (x, y0, y1) => { const m = (y0 + y1) / 2, h = mm(1.6); return plineS([[x, y0], [x, m - h], [x - h * .8, m - h * .3], [x + h * .8, m + h * .3], [x, m + h], [x, y1]], 'thin', 'fill="none"'); };
  w += zig(U(xL), -SLAB - mm(2), zTop + mm(2)) + zig(U(xR), zB - mm(2), zTop + mm(2));
  w += lineS(U(RAIL_X), zB, U(xR), zB, 'thin');
  for (const bm of BEAMS) if (bm.x1 > xR && bm.x0 < xL) w += rectS(U(Math.min(bm.x1, xL)), BEAM_Z, U(Math.max(bm.x0, xR)), zTop, 'dash');
  /* круглое окно, перила — серым с подписью (это ориентиры для поиска отверстий) */
  const wx = winXabs(), wr = P.winD / 2;
  let ctx = `<circle class="ol" cx="${r1(U(wx))}" cy="${r1(-P.winC)}" r="${r1(wr)}" fill="none"/>`;
  ctx += textS(U(wx), P.winC, 'окно', 'ctxT', Tp.sub) + textS(U(wx), P.winC - Tp.sub * 1.2, `Ø${P.winD * 10}`, 'ctxT', Tp.sub);
  ctx += rectS(U(RAIL_X) - 2, 0, U(RAIL_X) + 2, RAIL_H, 'ol') + lineS(U(RAIL_X) - 4, RAIL_H, U(RAIL_X) + 4, RAIL_H, 'ol');
  ctx += textS(U(RAIL_X) + mm(2.4), RAIL_H * .45, 'перила второго света', 'ctxT', Tp.sub, { rot: -90 });
  obst.push([U(wx) - wr * .7, P.winC - wr * .7, U(wx) + wr * .7, P.winC + wr * .7], [U(RAIL_X) + mm(1), 0, U(RAIL_X) + mm(4), RAIL_H]);
  for (const f of FURNITURE) if (f.floor === 2 && f.type !== 'shelf' && f.y - ((f.rot || 0) % 180 ? f.w : f.d) / 2 < 25) {
    const wd = (f.rot || 0) % 180 ? f.d : f.w, h = f.h ?? MODELS[f.type]?.h ?? 72, a = Math.max(f.x - wd / 2, xR), b = Math.min(f.x + wd / 2, xL);
    if (b <= a) continue;
    ctx += rectS(U(b), 0, U(a), h, 'ol') + textS(U((a + b) / 2), h - Tp.sub, f.id, 'ctxT', Tp.sub);
  }
  for (const fn of FANS.filter(f => f.floor === 2)) {
    const sk = ELEC_POINTS.find(p => p.id === fn.socket);
    if (sk && sk.floor === 2 && sk.x > xR && sk.x < xL) {
      const h = 5;
      ctx += rectS(U(sk.x) - h, sk.z - h, U(sk.x) + h, sk.z + h, 'ol') + textS(U(sk.x) - h - mm(.8), sk.z, `${sk.id} · ${sk.group}`, 'ctxT', Tp.sub, { anchor: 'end' });
      obst.push([U(sk.x) - h - mm(1) - 9 * Tp.sub * PAPER.ch, sk.z - Tp.sub * .7, U(sk.x) + h, sk.z + Tp.sub * .7]);
    }
  }
  /* воздуховоды 2 этажа у стены и стояк с 1 этажа — проекция на стену, обрезка по участку */
  const clipX = (pts) => {                                            // ломаная [x, z], обрезанная по xR…xL
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], inside = p[0] >= xR - .01 && p[0] <= xL + .01;
      if (i) {
        const q = pts[i - 1], qin = q[0] >= xR - .01 && q[0] <= xL + .01;
        if (inside !== qin) { const xc = p[0] > xL || q[0] > xL ? xL : xR, t = (xc - q[0]) / (p[0] - q[0]); out.push([xc, q[1] + (p[1] - q[1]) * t, true]); }
      }
      if (inside) out.push([p[0], p[1], false]);
    }
    return out;
  };
  let dk = '', dw = '', sym = '';
  const runs = [];
  for (const d of DUCTS) {
    const pts = d.points.filter(q => q[1] <= 40).map(q => [q[0], d.floor === 2 ? q[2] : q[2] - H1]);
    if (d.floor === 1 && !(d.role === 'riser')) continue;
    let c = clipX(pts).map(q => [q[0], Math.max(q[1], zB), q[2]]);
    c = c.filter((q, i) => i === 0 || Math.hypot(q[0] - c[i - 1][0], q[1] - c[i - 1][1]) > .3);
    if (c.length < 2) continue;
    const pp = c.map(q => [U(q[0]), q[1]]), b = ovBandS(pp, d.d, lw);
    dk += b.k; dw += b.w; runs.push({ d, pp, c });
    for (let i = 1; i < pp.length; i++) obst.push(segBox(pp[i - 1], pp[i], d.d / 20 + lw));
    c.forEach((q, i) => { if (q[2]) { const n = i ? unit(pp[i - 1], pp[i]) : unit(pp[1], pp[0]); const h = d.d / 20 + mm(1.5);
      sym += lineS(pp[i][0] - n[1] * h, pp[i][1] + n[0] * h, pp[i][0] + n[1] * h, pp[i][1] - n[0] * h, 'thin'); } });   // обрыв воздуховода
  }
  /* отверстия: штриховой круг по Ø, осевые линии (поверх воздуховода — он входит в отверстие) */
  for (const ot of OUTLETS.filter(q => q.floor === 2)) { sym += ovHoleS(U(ot.x), ot.z, ot.d / 20); obst.push([U(ot.x) - ot.d / 20, ot.z - ot.d / 20, U(ot.x) + ot.d / 20, ot.z + ot.d / 20]); }
  /* вентилятор, клапан, решётки */
  for (const f of FANS.filter(q => q.floor === 2)) {
    const hw = f.d / 20 + 4, hh = (f.len || 30) / 2;
    sym += rectS(U(f.x) - hw, f.z - hh, U(f.x) + hw, f.z + hh, 'ovFan') + ovFanS(U(f.x), f.z, Math.min(hw, hh) * .8, 90);
    obst.push([U(f.x) - hw, f.z - hh, U(f.x) + hw, f.z + hh]);
    lab.add({ x: U(f.x) - hw, y: f.z + hh * .4, dir: [-1, .5], id: f.id, lines: [[`${f.id} · ${fmtFlow(f.flow)}`, 'tg'],
      [`вентилятор канальный Ø${f.d}, ${hz(f.z - hh)}…${hz(f.z + hh)}`, 'tgS', Tp.sub], [`питание ${f.socket} · ${f.group}; обслуживание со стремянки`, 'tgS', Tp.sub]] });
  }
  for (const v of VALVES.filter(q => q.floor === 2 && q.y <= 40)) {
    const dir = v.axis === 'z' ? [0, 1] : [1, 0];
    sym += ovValveS(U(v.x), v.z, dir, v.d / 10 + mm(1), mm(1.6));
    lab.add({ x: U(v.x) + v.d / 20, y: v.z, dir: [1, -.3], id: v.id, lines: [[`${v.id} · Ø${v.d}`, 'tg'], ['клапан обратный', 'tgS', Tp.sub]] });
  }
  for (const g of GRILLES.filter(q => q.floor === 2 && q.y <= 40 && q.x > xR && q.x < xL)) {
    const [gl] = gSize(g), L = gl / 10, W = mm(1.2), up = g.face === 'up' ? 1 : -1;
    const run = runs.find(r => r.c.some((q, i) => i && Math.min(q[0], r.c[i - 1][0]) - 1 <= g.x && Math.max(q[0], r.c[i - 1][0]) + 1 >= g.x));
    const ax = run ? (() => { const c = run.c; for (let i = 1; i < c.length; i++) { const a = c[i - 1], b = c[i]; if (Math.min(a[0], b[0]) - 1 <= g.x && Math.max(a[0], b[0]) + 1 >= g.x) return Math.abs(b[0] - a[0]) < 1 ? Math.max(a[1], b[1]) : a[1] + (b[1] - a[1]) * (g.x - a[0]) / (b[0] - a[0]); } return g.z; })() : g.z;
    const zc = ax + up * (run ? run.d.d / 20 + lw + W / 2 : 0);
    sym += ovGrilleS(U(g.x), zc, [1, 0], L, W, { arrow: [0, up], al: mm(3) });
    obst.push([U(g.x) - L / 2, Math.min(zc, zc + up * mm(4)) - W, U(g.x) + L / 2, Math.max(zc, zc + up * mm(4)) + W]);
    lab.add({ x: U(g.x) + L / 2, y: zc, dir: up > 0 ? [1, .8] : [-.6, -1], id: g.id, lines: [[`${g.id} · ${fmtFlow(g.flow)}`, 'tg'], [`${g.size} · ${up > 0 ? 'верх' : 'низ'} ${hz(g.z)}`, 'tgS', Tp.sub]] });
  }
  /* стрелки движения воздуха */
  for (const r of runs) for (let i = 1; i < r.pp.length; i++) {
    const a = r.pp[i - 1], b = r.pp[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < mm(12)) continue;
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (FANS.some(f => Math.hypot(U(f.x) - m[0], f.z - m[1]) < mm(9)) || VALVES.some(v => Math.hypot(U(v.x) - m[0], v.z - m[1]) < mm(5))) continue;
    sym += ovArrowS(m[0], m[1], unit(a, b), mm(2.4), Math.min(mm(1.5), r.d.d / 10 * .7));
  }
  /* подписи участков и отверстий */
  for (const r of runs) {
    let best = null;
    for (let i = 1; i < r.pp.length; i++) { const L = Math.hypot(r.pp[i][0] - r.pp[i - 1][0], r.pp[i][1] - r.pp[i - 1][1]); if (!best || L > best.L) best = { L, i }; }
    if (!best || best.L < mm(10)) continue;
    const a = r.c[best.i - 1], b = r.c[best.i], vert = Math.abs(a[0] - b[0]) < .5;
    const m = [(r.pp[best.i - 1][0] + r.pp[best.i][0]) / 2, (r.pp[best.i - 1][1] + r.pp[best.i][1]) / 2];
    const lines = r.d.role === 'riser' ? [[`${MARK} Ø${r.d.d} · стояк`, 'tg'], ['с 1 этажа, ветка бара', 'tgS', Tp.sub], ['в проёме второго света', 'tgS', Tp.sub]]
      : [[`${MARK} Ø${r.d.d} · ось ${vert ? `${hz(Math.min(a[1], b[1]))}…${hz(Math.max(a[1], b[1]))}` : hz(a[1])}`, 'tg'], [`${fmtFlow(r.d.flow)}${r.d.role === 'trunk' && r.d.d < 150 ? ` · от санузла и зала, в ${(r.d.points[0][1] * 10).toFixed(0)} мм от стены` : ''}`, 'tgS', Tp.sub]];
    lab.add({ x: m[0], y: m[1], dir: r.d.role === 'riser' ? [1, -.2] : vert ? [-1, 0] : [0, 1], id: r.d.id, lines });
  }
  for (const ot of OUTLETS.filter(q => q.floor === 2)) {
    const ng = OUT_GRILLES.find(q => q.outlet === ot.id), first = ot === OUTLETS.filter(q => q.floor === 2)[0];
    lab.add({ x: U(ot.x), y: ot.z - ot.d / 20, dir: [1, -.5], id: ot.id, lines: first
      ? [[`${ot.id} · Ø≈${ot.d} · ≈${hz(ot.z)}`, 'tg q'], ['существующее отверстие: найти,', 'tgS q', Tp.sub], ['замерить Ø, сквозное ли, толщину стены', 'tgS q', Tp.sub], ...(ng ? [[`снаружи ${ng.id}`, 'tgS', Tp.sub]] : [])]
      : [[`${ot.id} · Ø≈${ot.d} · ≈${hz(ot.z)}`, 'tg q'], [`то же${ng ? `; снаружи ${ng.id}` : ''}`, 'tgS q', Tp.sub]] });
  }
  /* отметки — слева столбиком (от чистого пола 2 этажа) */
  const trunkZ = [...new Set(runs.filter(r => r.d.role !== 'riser').flatMap(r => r.c.filter((q, i) => i && Math.abs(q[1] - r.c[i - 1][1]) < .5 && Math.abs(q[0] - r.c[i - 1][0]) > 20).map(q => q[1])))].sort((a, b) => a - b);
  const xm = U(xL) - mm(7);
  const marks = [[0, '±0,000 пол 2 этажа'], [P.winC, `≈${hz(P.winC)} центр окна`, true], ...(OUTLETS.length ? [[OUTLETS[0].z, `≈${hz(OUTLETS[0].z)} оси отверстий`, true]] : []),
    ...FANS.filter(f => f.floor === 2).map(f => [f.z, `${hz(f.z)} ось ${f.id}`]), ...trunkZ.map(z => [z, `${hz(z)} ось ${MARK}`]), [zTop, `≈${hz(zTop)} верх стены`, true]];
  const lv = levelsS(xm, marks, Tp, -1, { ext: U(xL) });
  /* привязки, мм: от перил — стояк, отверстия, край окна, решётка за окном; от перил до окна и окно — замер; высота отверстий */
  const zc1 = -SLAB - mm(9), zc2 = -SLAB - mm(17);
  const gIn = gL.filter(x => x < xL);                                // решётки за окном — только те, что на участке
  const q = qSet(...OUTLETS.map(o2 => o2.x - xR), ...(vr ? [vr.x - xR] : []), ...gIn.map(x => x - xR));
  const ts = [RAIL_X, WIN_L, WIN_R, ...OUTLETS.map(o2 => o2.x), ...(vr ? [vr.x] : []), ...gIn].map(x => x - xR);
  let dims = chainS([U(xR), zc1 + mm(9)], [U(xL), zc1 + mm(9)], ts, mm(9), Tp, q);
  dims += chainS([U(xR), zc2 + mm(17)], [U(xL), zc2 + mm(17)], [RAIL_X, WIN_L, WIN_R].map(x => x - xR), mm(17), Tp);
  if (OUTLETS.length) {
    const ot = OUTLETS.reduce((a, b) => b.x > a.x ? b : a), xd = U(ot.x) - (WIN_L - ot.x) * .45;
    dims += dimS(xd, 0, xd, ot.z, 0, dec(ot.z), Tp.dfs, true, { gap: mm(1), over: mm(2) }) + lineS(U(ot.x) - ot.d / 20, ot.z, xd - mm(1.5), ot.z, 'dl');
    dims += dimS(xd - mm(9), P.winC, xd - mm(9), ot.z, 0, dec(ot.z - P.winC), Tp.dfs, true, { gap: mm(1), over: mm(2), lead: true, tOff: [0, mm(4)] }) +
      lineS(U(WIN_L), P.winC, xd - mm(10.5), P.winC, 'dl');
    /* размерные числа (повёрнуты вдоль линии) — заняты для подписей */
    const tw = mm(4.2), th = 6 * Tp.dim * PAPER.ch;
    obst.push([xd - tw, ot.z / 2 - th / 2, xd + mm(.6), ot.z / 2 + th / 2], [xd - mm(9) - tw, P.winC - mm(1), xd - mm(9) + mm(.6), ot.z + mm(6)],
      [xd - mm(10.5), 0, xd + mm(.6), ot.z]);
  }
  for (const b of obst) lab.obstacle(b);
  lab.obstacle([box[0], box[2], box[1], -SLAB]);
  return svgDoc('ovw', ...box, Tp.dfs, `<g class="wT">${w}</g><g class="ctx">${ctx}</g>${dims}${dk}${dw}${sym}${lv}${lab.render()}`, `Стена фасада 2 этажа у отверстий: ${MARK}, вид из зала`);
}
