/* Схемы систем водопровода В1 и канализации К1, К1Н (листы ВК альбома docs/, 04.12.2026) и общие помощники листов ВК.
   Проекция — ГОСТ 21.601-2011, п. 6.2.1: косоугольная фронтальная изометрическая без искажения по осям.
   X — вдоль задней стены слева направо (как развёртка задней стены из зала), Z — вверх, глубина
   d = (задняя стена − y) — к зрителю, под 45° вниз-влево: u = x − d·cos45°, v = Z − d·sin45°.
   Отметки — от ±0,000 = чистый пол 1 этажа (у труб 2 этажа z + H1): у В1 и К1Н — осей труб, у К1 — лотков (п. 6.2.7).
   Всё — из data/santehnika.js, js/geometry.js, js/bar.js; текст и знаки — в мм бумаги через paperFs(N).
   Сайт эти схемы не показывает; тесты зовут vkAxo('В1') и vkAxo('К') без других аргументов. */
import { H1, LAND_Z, STAIR_T, SW, W1, back1, back2, UP_N, LOW_N, D2, R as RISE, LOW_L, L1, SLAB } from './geometry.js';
import { r1, polyS, plineS, lineS, textS, svgDoc, PAPER, paperFs, levelS, labelLayer } from './plans.js';
import { pipes as PIPES, fixtures as FIXTURES } from '../data/santehnika.js';
import { BAR_ITEMS, TOP_ITEMS } from './bar.js';

const hz = z => Math.abs(z) < .05 ? '±0,000' : `${z >= 0 ? '+' : '−'}${(Math.abs(z) / 100).toFixed(3).replace('.', ',')}`;
const n2 = v => String(Math.round(v * 100) / 100).replace('.', ',');
export const VK_CLS = { 'В1': 'pB', 'К1': 'pK', 'К1Н': 'pKn' };
/* Уклон поэтажных отводных труб Ø40–50 — 0,03 (СП 30.13330.2020, п. 17.3): так он и пишется на листах (i=0,030,
   ГОСТ 21.601-2011, п. 4.14 — три знака после запятой). Отметки концов в данных — оценка; если по ним уклон заметно
   меньше нормы, на листе — расчётный уклон со знаком ≈ (оранжевым) и предупреждение в консоли. */
const I_NORM = 0.03;
export const iFmt = v => `i=${v.toFixed(3).replace('.', ',')}`;
export function vkSlope(p, a, b){
  const h = Math.hypot(b[0] - a[0], b[1] - a[1]), i = Math.abs(b[2] - a[2]) / (h || 1);
  if (p.d >= 40 && p.d <= 50) {
    if (i < I_NORM - .005) { console.warn(`уклон ${p.sys} Ø${p.d} по данным ${i.toFixed(3)} меньше нормы ${I_NORM}`); return { i, text: `≈${iFmt(i)}`, q: true }; }
    return { i, text: iFmt(I_NORM), q: false };
  }
  return { i, text: iFmt(i), q: false };
}

/* ---------- данные ВК, нужные нескольким листам ---------- */
const flat = p => p.points.every(t => Math.hypot(t[0] - p.points[0][0], t[1] - p.points[0][1]) < 1);
export const vkFlat = flat;
/* что за потребитель у трубы — из примечания в data/santehnika.js (до тире, двоеточия, запятой) */
export const vkWhat = p => (p.note || '').split(/\s[—–]\s|[:;(]/)[0].replace(/,.*$/, '').trim();
/* чей это слив или отвод: номер позиции бара (О…) или санприбора (С…), в габарите которого точка */
export function vkOwner(floor, x, y){
  const inB = (i, m = 1) => x >= i.x0 - m && x <= i.x1 + m && y >= i.y0 - m && y <= i.y1 + m;
  if (floor === 1) return TOP_ITEMS.find(i => inB(i)) || BAR_ITEMS.find(i => inB(i)) || null;
  return FIXTURES.find(f => f.floor === floor && f.w && Math.abs(x - f.x) <= f.w / 2 + 1 && Math.abs(y - f.y) <= f.d / 2 + 1) || null;
}
export const vkOwnerName = it => it ? it.name.split(/,|\s[—–]\s/)[0].trim().toLowerCase() : '';
/* модель из примечания прибора в data/santehnika.js: «например Grundfos Sololift2 C-3 (…)» → «Grundfos Sololift2 C-3» */
export const vkModel = f => ((/например\s+([^(;,]+?)\s*\(/.exec(f?.note || '') || [])[1]) || '';
/* отметка точки трубы от ±0,000 = чистый пол 1 этажа: у В1 и К1Н — ось, у К1 — лоток (ГОСТ 21.601-2011, п. 4.13) */
export const vkZ = (p, q) => q[2] + (p.floor === 2 ? H1 : 0) - (p.sys === 'К1' ? p.d / 20 : 0);
export const vkHz = hz;
/* стояки между этажами (ГОСТ 21.601-2011, п. 4.7: «Ст В1-1»): вертикальные участки труб 1 этажа через пол 2 этажа.
   Порядок точек в данных — по течению: у В1 — опуск, у К1Н — подъём. */
export function vkRisers(){
  const out = [], n = {};
  for (const p of PIPES) if (p.floor === 1) for (let i = 1; i < p.points.length; i++) {
    const a = p.points[i - 1], c = p.points[i];
    if (Math.hypot(c[0] - a[0], c[1] - a[1]) < 1 && Math.max(a[2], c[2]) > H1 && Math.min(a[2], c[2]) < H1) {
      n[p.sys] = (n[p.sys] || 0) + 1;
      out.push({ p, sys: p.sys, d: p.d, x: a[0], y: a[1], zTop: Math.max(a[2], c[2]), zBot: Math.min(a[2], c[2]), down: c[2] < a[2], id: `Ст ${p.sys}-${n[p.sys]}` });
    }
  }
  return out;
}
/* существующий ввод на 2 этаже: значок «Ст» в data, точка начала В1 и место врезки канализации (концы К1, К1Н у ввода) */
export function vkInlet(){
  const f = FIXTURES.find(q => q.type === 'riser');
  if (!f) return null;
  const near = (q, r) => Math.hypot(q[0] - f.x, q[1] - f.y) < r;
  const b = PIPES.filter(p => p.sys === 'В1' && p.floor === f.floor).map(p => p.points[0]).filter(q => near(q, 40))[0] || null;
  const ks = PIPES.filter(p => p.sys !== 'В1' && p.floor === f.floor).map(p => p.points.at(-1)).filter(q => near(q, 40));
  const k = ks.length ? [0, 1, 2].map(i => ks.reduce((s, q) => s + q[i], 0) / ks.length) : null;
  return { f, b, k };
}
/* лежит ли точка q на другой трубе той же системы (тройник или продолжение) */
function onOther(p, q, list){
  for (const o of list) if (o !== p && o.sys === p.sys && o.floor === p.floor) for (let i = 1; i < o.points.length; i++) {
    const a = o.points[i - 1], b = o.points[i], ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * ab[0] + (q[1] - a[1]) * ab[1] + (q[2] - a[2]) * ab[2]) / L2));
    if (Math.hypot(a[0] + ab[0] * t - q[0], a[1] + ab[1] * t - q[1], a[2] + ab[2] * t - q[2]) < 1.2) return true;
  }
  return false;
}

/* ---------- подписи на полках линий-выносок ----------
   Место подбирает labelLayer (plans.js) без наложений; строка 1 — над полкой, строка 2 — под ней;
   выноска — от точки (точка Ø0,8 мм) к ближнему концу полки. it: { x, y, lines: [[текст, класс, размер]], dir, symR, id, offsets };
   offsets — отступы полки от точки по умолчанию, мм бумаги. */
export function vkTags(Tp, box, offsets = [3, 6, 10, 15, 21, 28]){
  const L = labelLayer(Tp, box), items = [];
  const api = {
    items,
    add(it){ const c = { offsets, ...it }; items.push(c); L.add(c); return api; },
    obstacle(b){ L.obstacle(b); return api; },
    render(){
      L.render();                                     // только раскладка; текст, полки и выноски — ниже
      let s = '';
      for (const it of items) {
        const b = it.bbox; if (!b) continue;
        const lines = it.lines.map(([t, cls, sz]) => [String(t), cls || 'tg', sz || Tp.tag]);
        let yt = b[3], ys = null;
        lines.forEach(([t, cls, sz], i) => {
          yt -= sz * .59; s += textS(b[0] + Tp.u(.3), yt, t, cls, sz, { anchor: 'start' }); yt -= sz * .59;
          if (i === 0) ys = yt;
        });
        const ex = it.x <= (b[0] + b[2]) / 2 ? b[0] : b[2];
        s += lineS(b[0], ys, b[2], ys, 'ldr') + lineS(it.x, it.y, ex, ys, 'ldr');
        if (it.dot !== false) s += `<circle class="ldrDot" cx="${r1(it.x)}" cy="${r1(-it.y)}" r="${r1(Tp.u(.4))}"/>`;
      }
      return s;
    },
  };
  return api;
}
const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const segBox = (a, b, m) => [Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m];

/* Линия трубы с кодом системы в разрывах (ГОСТ 21.206-2012, п. 3.8): на отрезках длиннее 45 мм бумаги — код
   через каждые ~90 мм. Возвращает SVG; занятые кодами места — в obst. */
export function pipeCodeS(pts, code, cls, Tp, obst = [], phase = 0){
  let s = '';
  const sz = Tp.sub, w = code.length * sz * PAPER.ch, gap = w + Tp.u(1.6);
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) continue;
    const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], Lmm = L / Tp.u(1);
    const n = Lmm >= 45 ? Math.max(1, Math.floor(Lmm / 90)) : 0;
    let t = 0;
    for (let j = 0; j < n; j++) {
      const c = L * (j + .5 + phase) / n;
      if (c - gap / 2 > t) s += lineS(a[0] + d[0] * t, a[1] + d[1] * t, a[0] + d[0] * (c - gap / 2), a[1] + d[1] * (c - gap / 2), cls);
      t = c + gap / 2;
      let rot = -Math.atan2(d[1], d[0]) * 180 / Math.PI; if (rot > 90) rot -= 180; if (rot <= -90) rot += 180;
      const m = [a[0] + d[0] * c, a[1] + d[1] * c], cs = Math.abs(d[0]), sn = Math.abs(d[1]);
      const hx = cs * w / 2 + sn * sz * .6, hy = sn * w / 2 + cs * sz * .6;
      s += textS(m[0], m[1], code, `tg ${cls}T`, sz, { rot });
      obst.push([m[0] - hx, m[1] - hy, m[0] + hx, m[1] + hy]);
    }
    if (t < L) s += lineS(a[0] + d[0] * t, a[1] + d[1] * t, b[0], b[1], cls);
  }
  return s;
}

/* Знак уклона у трубы a–b (координаты чертежа): число «i=0,030» и под ним стрелка к низкому концу (ГОСТ 21.601-2011,
   п. 4.14). lowB — низкий конец b; sp — из vkSlope. Сторона — первая, где нет препятствий obst (кроме самой трубы).
   Возвращает { s: SVG, bb }; занятое место добавляется в obst. */
export function slopeMarkS(a, b, lowB, sp, Tp, obst = []){
  const mm = Tp.u, L2 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, lo = lowB ? b : a, hi = lowB ? a : b;
  const d = [(lo[0] - hi[0]) / L2, (lo[1] - hi[1]) / L2];
  let nn = [-d[1], d[0]]; if (nn[1] < 0 || (Math.abs(nn[1]) < 1e-6 && nn[0] < 0)) nn = [-nn[0], -nn[1]];
  const w = sp.text.length * Tp.dim * PAPER.ch, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let rot = -Math.atan2(d[1], d[0]) * 180 / Math.PI; if (rot > 90) rot -= 180; if (rot <= -90) rot += 180;
  let s = '', bb = null;
  for (const side of [1, -1]) {
    const off = mm(1.6) * side, c = [m[0] + nn[0] * off, m[1] + nn[1] * off], t = [c[0] + nn[0] * mm(1.9) * side, c[1] + nn[1] * mm(1.9) * side];
    const half = w / 2 + mm(1);
    bb = [Math.min(c[0], t[0]) - half, Math.min(c[1], t[1]) - mm(1.8), Math.max(c[0], t[0]) + half, Math.max(c[1], t[1]) + mm(1.8)];
    if (side === 1 && obst.some(q => hit(q, bb) && !hit(q, segBox(a, b, mm(.9))))) continue;
    const s0 = [c[0] - d[0] * half, c[1] - d[1] * half], s1 = [c[0] + d[0] * half, c[1] + d[1] * half], ah = mm(1.2);
    s += lineS(s0[0], s0[1], s1[0], s1[1], 'dl') + polyS([s1, [s1[0] - d[0] * ah + nn[0] * ah * .35, s1[1] - d[1] * ah + nn[1] * ah * .35], [s1[0] - d[0] * ah - nn[0] * ah * .35, s1[1] - d[1] * ah - nn[1] * ah * .35]], 'vkArr');
    s += textS(t[0], t[1], sp.text, `lvlT${sp.q ? ' q' : ''}`, Tp.dim, { rot });
    break;
  }
  obst.push(bb);
  return { s, bb };
}

/* Фрагменты схем (ГОСТ 21.601-2011, п. 6.2.8 — узлы на листе схем): границы X и Z (абсолютная отметка), см.
   В1 — бар 1 этажа: все отводы к приборам; К — сололифт под мойкой: мойка О1 и всё, что в её габарите. */
export function vkFragBox(kind){
  if (kind === 'В1') {
    const pts = PIPES.filter(p => p.sys === 'В1' && p.floor === 1).flatMap(p => p.points).filter(q => q[2] < H1 / 2);
    if (!pts.length) return null;
    const N = 25, m = mm => mm * N / 10;
    return [0, Math.max(...pts.map(q => q[0])) + m(2), 0, Math.max(...pts.map(q => q[2])) + m(10)];
  }
  const sink = BAR_ITEMS.find(i => i.sink);
  const pts = PIPES.filter(p => p.sys !== 'В1' && p.floor === 1).flatMap(p => p.points).filter(q => q[2] < H1 / 2 && (!sink || q[0] <= sink.x1));
  if (!pts.length) return null;
  const N = 20, m = mm => mm * N / 10;
  return [0, (sink ? sink.x1 : Math.max(...pts.map(q => q[0]))) + m(3), 0, Math.max(...pts.map(q => q[2])) + m(10)];
}

/* отрезок a–b (3D), обрезанный по X и Z рамкой crop = [x0, x1, z0, z1] (Лианг — Барски) */
function clipSeg(a, b, crop){
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dz = b[2] - a[2];
  for (const [p, q] of [[-dx, a[0] - crop[0]], [dx, crop[1] - a[0]], [-dz, a[2] - crop[2]], [dz, crop[3] - a[2]]]) {
    if (Math.abs(p) < 1e-9) { if (q < -1e-9) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  if (t1 - t0 < 1e-9) return null;
  const at = t => [a[0] + dx * t, a[1] + (b[1] - a[1]) * t, a[2] + dz * t];
  return { a: at(t0), b: at(t1), ca: t0 > 1e-6, cb: t1 < 1 - 1e-6 };
}

/* Схема системы. kind: 'В1' — водопровод; 'К' — канализация К1 и напорная К1Н (одна схема: напорная — продолжение
   самотёчных стоков бара; ГОСТ 21.601, п. 6.2.5 — схемы раздельно по системам, совмещение — решение эскиза).
   o.scale — N (по умолчанию 50); o.frag — фрагмент (узел) по vkFragBox; o.crop — своя рамка [x0, x1, z0, z1];
   o.detail === false — не обводить фрагмент на главной схеме; o.margin — поле для подписей, мм бумаги [слева, справа, снизу, сверху]. */
export function vkAxo(kind = 'В1', o = {}){
  const isB = kind === 'В1', SYS = isB ? ['В1'] : ['К1', 'К1Н'];
  const N = o.scale || 50, Tp = paperFs(N), mm = Tp.u, K = Math.SQRT1_2;
  const crop = o.crop || (o.frag ? vkFragBox(kind) : null);
  const detail = !crop && o.detail !== false ? vkFragBox(kind) : null;
  const inB = (bx, q) => !!bx && q[0] >= bx[0] - .5 && q[0] <= bx[1] + .5 && q[2] >= bx[2] - .5 && q[2] <= bx[3] + .5;
  const show = q => crop ? inB(crop, q) : !inB(detail, q);            // где подписывать: в главной схеме — вне фрагмента
  const backY = (fl, x) => fl === 2 ? back2(x) : back1(x);
  const prj = (fl, q) => { const d = Math.max(0, backY(fl, q[0]) - q[1]); return [q[0] - d * K, q[2] - d * K]; };
  const Zof = (p, q) => p.floor === 2 ? q[2] + H1 : q[2];
  const lvl = (p, Z) => p.sys === 'К1' ? Z - p.d / 20 : Z;            // у К1 — лоток: ось минус радиус трубы
  const list = PIPES.filter(p => SYS.includes(p.sys));
  const obst = [], U = [], V = [];
  const ext = q => { U.push(q[0]); V.push(q[1]); return q; };
  let geo = '', ctx = '';

  /* подоснова: площадка и ступени верхнего марша у задней стены (по ним видно, где трубы идут над лестницей) */
  if (!crop || crop[3] > LAND_Z - STAIR_T) {
    const fl = 1, top = [[0, L1, LAND_Z], [SW, L1, LAND_Z], [SW, LOW_L, LAND_Z], [0, LOW_L, LAND_Z]].map(q => prj(fl, q));
    const steps = [[0, LAND_Z], [SW, LAND_Z]];
    for (let k = 1; k <= UP_N; k++) { const x0 = SW + (k - 1) * D2, z = (LOW_N + k) * RISE; steps.push([x0, z], [x0 + D2, z]); }
    const keep = q => !crop || (q[0] >= crop[0] && q[0] <= crop[1]);
    ctx += polyS(top, 'ol', 'fill="none"') + lineS(top[2][0], top[2][1], top[2][0], top[2][1] - STAIR_T, 'ol') + lineS(top[3][0], top[3][1], top[3][0], top[3][1] - STAIR_T, 'ol') +
      lineS(top[2][0], top[2][1] - STAIR_T, top[3][0], top[3][1] - STAIR_T, 'ol');
    if (!crop) ctx += plineS(steps.filter(keep), 'ol', 'fill="none"');
    for (const q of top) ext(q);
  }

  /* трубы */
  const its = list.map(p => ({ p, P: p.points.map(q => [q[0], q[1], Zof(p, q)]) }));
  const segs2 = [];
  for (const it of its) {
    const runs = []; let cur = null;
    for (let i = 1; i < it.P.length; i++) {
      const c = crop ? clipSeg(it.P[i - 1], it.P[i], crop) : { a: it.P[i - 1], b: it.P[i], ca: false, cb: false };
      if (!c) { cur = null; continue; }
      if (!cur || c.ca) { cur = { pts: [c.a], cutA: c.ca, cutB: false }; runs.push(cur); }
      cur.pts.push(c.b);
      if (c.cb) { cur.cutB = true; cur = null; }
    }
    it.runs = runs;
    for (const r of runs) {
      const uv = r.pts.map(q => ext(prj(it.p.floor, q)));
      geo += pipeCodeS(uv, it.p.sys, VK_CLS[it.p.sys], Tp, obst, it.p.sys === 'К1Н' ? .2 : 0);
      for (let k = 1; k < uv.length; k++) { obst.push(segBox(uv[k - 1], uv[k], mm(.8))); segs2.push([uv[k - 1], uv[k], it, r.pts[k - 1], r.pts[k]]); }
      const cut = (e, f) => {                                          // обрыв трубы на границе фрагмента
        const L = Math.hypot(e[0] - f[0], e[1] - f[1]) || 1, d = [(e[0] - f[0]) / L, (e[1] - f[1]) / L], n = [-d[1], d[0]], h = mm(1.4);
        return [0, mm(.9)].map(t => lineS(e[0] - d[0] * (t + mm(.4)) + n[0] * h, e[1] - d[1] * (t + mm(.4)) + n[1] * h, e[0] - d[0] * (t - mm(.4)) - n[0] * h, e[1] - d[1] * (t - mm(.4)) - n[1] * h, 'thin')).join('');
      };
      if (r.cutA && uv.length > 1) geo += cut(uv[0], uv[1]);
      if (r.cutB && uv.length > 1) geo += cut(uv.at(-1), uv.at(-2));
    }
  }

  /* оборудование: фильтр Ф (на схеме В1) и сололифт НС (на схеме К) — тонкий контур коробкой */
  const boxes = FIXTURES.filter(f => f.floor === 1 && f.w && (isB ? f.type === 'filter' : f.type === 'pump'));
  for (const f of boxes) {
    const z0 = f.z0 || 0, x0 = f.x - f.w / 2, x1 = f.x + f.w / 2, y0 = f.y - f.d / 2, y1 = f.y + f.d / 2;
    if (crop && (x1 < crop[0] || x0 > crop[1])) continue;
    const P = (x, y, z) => ext(prj(1, [x, y, z]));
    const faces = [[[x0, y0, z0], [x1, y0, z0], [x1, y0, z0 + f.h], [x0, y0, z0 + f.h]], [[x0, y0, z0 + f.h], [x1, y0, z0 + f.h], [x1, y1, z0 + f.h], [x0, y1, z0 + f.h]],
      [[x1, y0, z0], [x1, y1, z0], [x1, y1, z0 + f.h], [x1, y0, z0 + f.h]]];
    const cls = f.type === 'pump' ? 'pumpR' : 'filtR';
    geo = faces.map(fc => polyS(fc.map(q => P(...q)), cls)).join('') + geo;     // под трубами
    const a = P(x0, y0, z0), b = P(x1, y1, z0 + f.h);
    obst.push([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]);
    f._c = P(f.x, y0, z0 + f.h / 2);
  }

  /* существующие трубы здания у ввода — тонкой линией (ГОСТ 21.601, п. 6.2.3): от низа перекрытия до врезки */
  const inl = vkInlet();
  const exPt = inl && (isB ? inl.b : inl.k);
  if (exPt && !crop) {
    const zTop = exPt[2] + H1 + (isB ? 0 : mm(2)), a = ext(prj(2, [exPt[0], exPt[1], zTop])), b = ext(prj(2, [exPt[0], exPt[1], H1 - SLAB]));
    geo += lineS(a[0], a[1], b[0], b[1], 'thin') + lineS(b[0] - mm(1.2), b[1], b[0] + mm(1.2), b[1], 'thin');
    obst.push(segBox(a, b, mm(.6)));
  }

  const Lbox = () => [Math.min(...U), Math.max(...U), Math.min(...V), Math.max(...V)];
  const g0 = Lbox(), mg = o.margin || (crop ? [40, 40, 20, 18] : [32, 40, 10, 22]);
  const box = [g0[0] - mm(mg[0]), g0[1] + mm(mg[1]), g0[2] - mm(mg[2]), g0[3] + mm(mg[3])];

  /* уклоны К1: число над стрелкой, стрелка — к низкому концу (ГОСТ 21.601, п. 4.14) */
  let sl = '';
  if (!isB) for (const [a, b, it, A, B] of segs2) {
    const p = it.p; if (p.sys !== 'К1') continue;
    const h = Math.hypot(B[0] - A[0], B[1] - A[1]), dz = Math.abs(B[2] - A[2]);
    const L2 = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (h < 20 || dz < .1 || dz / h > .15 || L2 < mm(14) || !show([(A[0] + B[0]) / 2, 0, (A[2] + B[2]) / 2])) continue;
    const r = slopeMarkS(a, b, B[2] < A[2], vkSlope(p, A, B), Tp, obst);
    sl += r.s; ext([r.bb[0], r.bb[1]]); ext([r.bb[2], r.bb[3]]);
  }

  /* отметки уровня (ГОСТ 21.601, п. 4.13): начало и конец каждой трубы (кроме тройников и продолжений), изломы по высоте;
     одинаковые отметки ближе 30 мм бумаги не повторяются */
  const marks = [];
  const addMark = (fl, q, Z, text, qq = false) => {
    if (!show(q)) return;
    const [u, v] = prj(fl, q);
    if (marks.some(m => Math.abs(m.Z - Z) < .5 && Math.hypot(m.u - u, m.v - v) < mm(30))) return;
    marks.push({ u, v, Z, text: text ?? hz(Z), q: qq });
  };
  for (const it of its) {
    const p = it.p, P = it.P;
    P.forEach((q, i) => {
      const end = i === 0 || i === P.length - 1;
      if (end && onOther(p, p.points[i], list)) return;
      const bend = !end && (Math.abs(P[i - 1][2] - q[2]) > .5 || Math.abs(P[i + 1][2] - q[2]) > .5) && Math.hypot(P[i + 1][0] - q[0], P[i + 1][1] - q[1]) + Math.hypot(P[i - 1][0] - q[0], P[i - 1][1] - q[1]) > 2;
      if (!end && !bend) return;
      if (crop && !inB(crop, q)) return;
      addMark(p.floor === 2 ? 2 : 1, [q[0], q[1], q[2]], lvl(p, q[2]));
    });
  }
  /* площадка лестницы: отметка там, где стояки проходят сквозь неё (расчёт по ступеням, не замер — со знаком ≈) */
  const risers = vkRisers().filter(r => SYS.includes(r.sys));
  for (const r of risers) if (show([r.x, r.y, LAND_Z])) { addMark(1, [r.x, r.y, LAND_Z], LAND_Z, `≈${hz(LAND_Z)}`, true); break; }
  const hasZ = (Z) => (!crop || (Z >= crop[2] && Z <= crop[3]));

  let lv = '';
  for (const m of marks) {
    const w = Math.max(mm(12), m.text.length * Tp.dim * PAPER.ch + mm(2)), a = mm(3) / Math.SQRT2, hh = mm(5.6) + Tp.dim * 1.1;
    let best = null;
    for (const lift of [0, mm(3), mm(6), mm(10)]) {
      for (const dx of [4, 8, 13, 19]) for (const side of [1, -1]) {
        const x = m.u + side * mm(dx), zz = m.v + lift;
        const b = side > 0 ? [x - a, zz + mm(1), x + w, zz + hh] : [x - w, zz + mm(1), x + a, zz + hh];
        const bad = obst.filter(q => hit(q, b)).length + (b[0] < box[0] || b[2] > box[1] || b[3] > box[3] ? 50 : 0);
        if (!best || bad < best.bad) best = { x, zz, b, side, bad };
        if (!bad) break;
      }
      if (best && !best.bad) break;
    }
    lv += levelS(best.x, m.v, m.text, Tp, best.side, { ext: m.u, zz: best.zz, q: m.q });
    obst.push(best.b); ext([best.b[0], best.b[1]]); ext([best.b[2], best.b[3]]);
  }

  /* подписи на полках */
  const T = vkTags(Tp, box);
  for (const b of obst) T.obstacle(b);
  const midOf = (it, pred = () => true) => {                         // середина самого длинного отрезка трубы на схеме
    let best = null;
    for (const s of segs2) if (s[2] === it && pred(s)) { const L = Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]); if (!best || L > best.L) best = { L, s }; }
    return best && { x: (best.s[0][0] + best.s[1][0]) / 2, y: (best.s[0][1] + best.s[1][1]) / 2, L: best.L, s: best.s };
  };
  const riserIts = new Set(risers.map(r => its.find(i => i.p === r.p)));
  for (const r of risers) {                                         // марка стояка — на полке выноски (п. 6.2.7)
    const zLo = crop ? Math.max(r.zBot, crop[2]) : LAND_Z, zHi = crop ? Math.min(r.zTop, crop[3]) : Math.min(r.zTop, H1);
    if (zHi - zLo < 5) continue;
    const Z = (zLo + zHi) / 2;
    if (!show([r.x, r.y, Z])) continue;
    const q = prj(1, [r.x, r.y, Z]);
    T.add({ x: q[0], y: q[1], dir: [1, .3], id: r.id,
      lines: [[`${r.id} Ø${r.d}`, 'tg'], [crop ? (r.down ? 'опуск с 2 этажа' : 'подъём на 2 этаж') : `${r.down ? 'опуск на 1 этаж' : 'подъём на 2 этаж'} через отверстие в площадке, в гильзе`, 'tgS', Tp.sub]] });
  }
  for (const it of its) {
    const p = it.p;
    if (riserIts.has(it) && it.P.length <= 3 && p.sys !== 'К1Н') continue;
    const first = it.P[0], last = it.P.at(-1);
    if (p.sys === 'В1') {
      const endFree = !onOther(p, p.points.at(-1), list) && p.points.at(-1)[2] > p.points[0][2] - .1;
      if (flat(p) && endFree) {                                          // отвод к прибору: подпись у конца
        if (!show(last)) continue;
        const own = vkOwner(p.floor, last[0], last[1]), q = prj(p.floor, last);
        T.add({ x: q[0], y: q[1], dir: [.4, 1], id: vkWhat(p), lines: [[`Ø${p.d}${own ? ` · ${own.id}` : ''}`, 'tg'], [vkWhat(p), 'tgS', Tp.sub]] });
        continue;
      }
      const m = midOf(it, s => Math.abs(s[3][2] - s[4][2]) < 30);
      if (m && show(m.s[3]) && m.L > mm(10)) T.add({ x: m.x, y: m.y, dir: [0, 1], id: `В1 Ø${p.d}`, lines: [[`Ø${p.d}`, 'tg']] });
      continue;
    }
    if (p.sys === 'К1') {                                                // слив прибора: подпись у начала
      if (show(first)) {
        const own = vkOwner(p.floor, first[0], first[1]), q = prj(p.floor, first);
        const gap = own && own.drain === true && p.floor === 1;
        T.add({ x: q[0], y: q[1], dir: [-.3, 1], id: vkWhat(p), lines: [[`Ø${p.d}${own ? ` · ${own.id}` : ''}`, 'tg'],
          [`${own ? vkOwnerName(own) : vkWhat(p)}${gap ? ': воронка, разрыв струи ≥ 20 мм' : ''}`, 'tgS', Tp.sub]] });
      }
      continue;
    }
    if (p.sys === 'К1Н') {
      const m = midOf(it, s => Math.hypot(s[4][0] - s[3][0], s[4][1] - s[3][1]) > 50);
      if (m && show(m.s[3])) T.add({ x: m.x, y: m.y, dir: [0, 1], id: 'К1Н', lines: [[`Ø${p.d}`, 'tg'], ['напорная от сололифта НС', 'tgS', Tp.sub]] });
    }
  }
  for (const f of boxes) if (f._c && (!crop || (f.x >= crop[0] && f.x <= crop[1]))) {
    if (!crop && inB(detail, [f.x, f.y, (f.z0 || 0) + f.h / 2])) continue;
    const model = vkModel(f);
    T.add({ x: f._c[0], y: f._c[1], dir: crop ? [-.15, -1] : [-1, -.4], id: f.id, lines: f.type === 'pump'
      ? [[`${f.id} — насосная установка (сололифт)`, 'tg'], [`${model ? `${model} или аналог` : 'модель — по выбору'}${f.power ? `, ${n2(f.power)} кВт` : ''}`, 'tgS', Tp.sub], ['обратный клапан встроен', 'tgS', Tp.sub]]
      : [[`${f.id} — ${f.name.toLowerCase()}`, 'tg'], ['вся вода бара — через него', 'tgS', Tp.sub]] });
  }
  if (exPt && !crop) {
    const q = prj(2, [exPt[0], exPt[1], exPt[2] + H1]);
    T.add({ x: q[0], y: q[1], dir: [1, .5], id: 'ввод', lines: isB
      ? [['Ввод В1 (сущ.)', 'tg'], [`${(inl.f.note || 'положение — уточнить').replace(/^существующие,?\s*/, '')}, уточнить на месте`, 'tgS', Tp.sub]]
      : [['Врезка в канализацию здания (сущ.)', 'tg'], ['К1Н — через петлю гашения напора', 'tgS', Tp.sub]] });
  }

  /* граница фрагмента на главной схеме */
  let fr = '';
  if (detail) {
    const pts = [];
    for (const it of its) for (let i = 1; i < it.P.length; i++) { const c = clipSeg(it.P[i - 1], it.P[i], detail); if (c) pts.push(prj(it.p.floor, c.a), prj(it.p.floor, c.b)); }
    for (const f of boxes) if (inB(detail, [f.x, f.y, f.z0 || 0])) pts.push(prj(1, [f.x - f.w / 2, f.y - f.d / 2, f.z0 || 0]), prj(1, [f.x + f.w / 2, f.y + f.d / 2, (f.z0 || 0) + f.h]));
    if (pts.length) {
      const b = [Math.min(...pts.map(q => q[0])) - mm(2.5), Math.min(...pts.map(q => q[1])) - mm(2.5), Math.max(...pts.map(q => q[0])) + mm(2.5), Math.max(...pts.map(q => q[1])) + mm(2.5)];
      fr += polyS([[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]], 'vkFrag');
      const t = `фрагмент ${isB ? 1 : 2}`, w = t.length * Tp.tag * PAPER.ch;
      fr += textS(b[2] + mm(1), b[1] + Tp.tag * .7, t, 'tg', Tp.tag, { anchor: 'start' });
      T.obstacle([b[2], b[1], b[2] + mm(1.5) + w, b[1] + Tp.tag * 1.4]);
      ext([b[2] + mm(1.5) + w, b[1]]);
    }
  }

  const tags = T.render();
  for (const it of T.items) if (it.bbox) { ext([it.bbox[0], it.bbox[1]]); ext([it.bbox[2], it.bbox[3]]); }

  /* линии уровня полов: ±0,000 — пол 1 этажа, пол 2 этажа — штрихпунктир через всю схему, подпись — на свободном месте линии */
  const [x0, x1, y0, y1] = Lbox();
  let ref = '';
  for (const [Z, t] of [[0, '±0,000 — чистый пол 1 этажа'], [H1, `${hz(H1)} — чистый пол 2 этажа`]]) {
    if (!hasZ(Z) || Z < y0 - mm(5) || Z > y1 + mm(5)) continue;
    ref += lineS(x0, Z, x1, Z, 'vkRef');
    const w = t.length * Tp.sub * PAPER.ch;
    const placed = [...obst, ...T.items.filter(i => i.bbox).map(i => i.bbox)];
    let at = null;
    for (let x = x1 - w - mm(1); x >= x0; x -= mm(4)) { const b = [x, Z + mm(.4), x + w, Z + mm(.4) + Tp.sub * 1.2]; if (!placed.some(q => hit(q, b))) { at = x; break; } }
    if (at !== null) ref += textS(at, Z + mm(.5) + Tp.sub * .6, t, 'tgS', Tp.sub, { anchor: 'start' });
  }

  const pad = mm(2);
  const title = isB ? 'Схема системы В1' : 'Схема систем К1, К1Н';
  return svgDoc(`vax${isB ? 'B' : 'K'}${crop ? 'f' : ''}`, x0 - pad, x1 + pad, y0 - pad, y1 + pad, Tp.dfs,
    `<g class="ctx">${ctx}</g>${ref}${geo}${fr}${sl}${lv}${tags}`, title);
}
