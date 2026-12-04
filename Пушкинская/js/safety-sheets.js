/* Листы альбома по безопасности (этап 7, владелец 04.12.2026):
   СВН-1 — камеры видеонаблюдения и розетки их питания (группа гр.14), ПС-1 — автономные дымовые пожарные извещатели,
   ПЭ-1, ПЭ-2 — макеты планов эвакуации для печати (ГОСТ 34428-2018, п. 9.3.9), ПЭ-3 — что напечатать и где повесить.
   Всё строится из data/bezopasnost.js; розетки и кабель гр.14 — из js/engineering.js; подоснова — baseLayer (plans.js).
   Размеры текста и знаков — в мм бумаги через paperFs(N); координат помещения здесь нет.
   Без 3D — можно звать из тестов: safetyPlan(), evacMaket(), safetyKeyPlan() без аргументов строят 1 этаж и ПЭ1. */
import * as GEO from './geometry.js';
import { r1, polyS, plineS, lineS, rectS, textS, ROOMS, labelLayer, baseLayer } from './plans.js';
import { sockSym, camSym, detSym, panelSym, tieWallS, tieFreeS, freeTies, freeFaces, faceOf } from './sheets.js';
import { SOCKETS, GROUPS, CABLES, PANEL, LIGHTS } from './engineering.js';
import { cameras, cameraSystem, detectors, detectorSpec, extinguishers, extinguisherSpec, firstAid, evacPlans, evacExit, evacRoutes } from '../data/bezopasnost.js';
import { BAR_ITEMS, GUEST } from './bar.js';

const hz = z => `${z >= 0 ? '+' : '−'}${(Math.abs(z) / 100).toFixed(3).replace('.', ',')}`;
const mm1 = v => String(Math.round(v * 10));          // см модели → мм (привязки в таблицах альбома)
const mm10 = v => String(Math.round(v) * 10);         // см модели → мм, округление до 10 мм (оценочные расстояния)
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ADAPTER = (cameraSystem.power.match(/адаптер\s+(\d+\s*В)/) || [])[1] || '';   // «12 В» — из описания питания камер

/* ---------- помещение по точке ---------- */
const inPoly = ([x, y], poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};
/* помещение (запись ROOMS), в котором точка; у стены — ближайшее по центру */
export function roomOf(floor, x, y){
  const rs = ROOMS.filter(r => r.floor === floor);
  return rs.find(r => inPoly([x, y], r.poly)) || rs.reduce((b, r) => !b || Math.hypot(r.at[0] - x, r.at[1] - y) < Math.hypot(b.at[0] - x, b.at[1] - y) ? r : b, null);
}
/* направление объектива словами (шаг 45°): 0° — вдоль фасада вправо, 90° — вглубь */
const DIRS = ['вдоль фасада вправо', 'вглубь вправо', 'вглубь', 'вглубь влево', 'вдоль фасада влево', 'к фасаду влево', 'к фасаду', 'к фасаду вправо'];
export const dirWord = a => DIRS[((Math.round(a / 45) % 8) + 8) % 8];
/* куда обращён верх плана эвакуации, если человек стоит лицом к плану (face — как в data/bezopasnost.js) */
const FACE_WORDS = ['к правой стене', 'к задней стене', 'к левой стене', 'к фасаду'];
export const faceWord = f => FACE_WORDS[((Math.round(f / 90) % 4) + 4) % 4];

/* ---------- общие части планов СВН и ПС ---------- */
const sockOf = c => SOCKETS.find(s => s.id === c.socket);
/* Знак камеры на плане. Камера на стене висит над своей розеткой: знак отодвигается от стены на 5 мм бумаги,
   чтобы не закрывать знак розетки. Под балкой (и дальше 5 мм от стены) — на своём месте. */
function camAt(c, Tp){
  const f = faceOf(c.floor, c.x, c.y, Tp.u(6));
  if (!f || f.dist >= Tp.u(5)) return [c.x, c.y];
  const k = Tp.u(5) - f.dist;
  return [c.x + f.face.n[0] * k, c.y + f.face.n[1] * k];
}
/* сектор обзора — условно: раствор fov вокруг aim, длина R */
function sectorS(x, y, aim, fov, R){
  const pts = [[x, y]];
  for (let i = 0; i <= 16; i++) { const a = (aim - fov / 2 + fov * i / 16) * Math.PI / 180; pts.push([x + R * Math.cos(a), y + R * Math.sin(a)]); }
  return polyS(pts, 'camSec');
}
/* Кабель группы на этаже (по раскладке CABLES из engineering.js): прямые участки, слитые в прямые «прогоны»
   вдоль стен, и точки перехода между этажами. */
function groupRoute(gid, floor){
  const onFl = (a, b) => (Math.min(a[2], b[2]) >= GEO.H1 - 1 ? 2 : 1) === floor;
  const runs = new Map(), diag = [], risers = new Map();
  for (const c of CABLES) if (c.group === gid) for (const p of c.paths) for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1) {             // вертикальный участок: переход между этажами — знак
      if (Math.min(a[2], b[2]) < GEO.H1 - 1 && Math.max(a[2], b[2]) >= GEO.H1 - 1) risers.set(`${Math.round(a[0])},${Math.round(a[1])}`, [a[0], a[1], a[2] > b[2]]);
      continue;
    }
    if (!onFl(a, b)) continue;
    const hor = Math.abs(b[1] - a[1]) < .5, ver = Math.abs(b[0] - a[0]) < .5;
    if (!hor && !ver) { diag.push([a, b]); continue; }
    const k = hor ? `h${Math.round(a[1])}` : `v${Math.round(a[0])}`, lo = hor ? Math.min(a[0], b[0]) : Math.min(a[1], b[1]), hi = hor ? Math.max(a[0], b[0]) : Math.max(a[1], b[1]);
    if (!runs.has(k)) runs.set(k, { hor, c: hor ? a[1] : a[0], iv: [] });
    runs.get(k).iv.push([lo, hi]);
  }
  for (const r of runs.values()) {                               // слить перекрывающиеся куски одного прогона
    r.iv.sort((p, q) => p[0] - q[0]);
    r.segs = [];
    let cur = null;
    for (const [lo, hi] of r.iv) { if (cur && lo <= cur[1] + .5) cur[1] = Math.max(cur[1], hi); else { if (cur) r.segs.push(cur); cur = [lo, hi]; } }
    if (cur) r.segs.push(cur);
  }
  const lines = [...runs.values()].flatMap(r => r.segs.map(([lo, hi]) => r.hor ? [[lo, r.c], [hi, r.c]] : [[r.c, lo], [r.c, hi]])).concat(diag.map(([a, b]) => [[a[0], a[1]], [b[0], b[1]]]));
  const rs = [...risers.values()].map(([x, y]) => [x, y]);
  return { lines, risers: rs };
}
/* засечки открытой прокладки (ГОСТ 21.210, табл. 3, п. 2.1) на середине участка */
function zMark(a, b, Tp){
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-t[1], t[0]], h = Tp.u(.9);
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return plineS([[m[0] - t[0] * h + n[0] * h, m[1] - t[1] * h + n[1] * h], [m[0] + n[0] * h, m[1] + n[1] * h], [m[0] - n[0] * h, m[1] - n[1] * h], [m[0] + t[0] * h - n[0] * h, m[1] + t[1] * h - n[1] * h]], 'cabZ', 'fill="none"');
}
/* номера помещений — препятствия для подписей */
function roomObstacles(floor, Tp, lab){
  for (const r of ROOMS) if (r.floor === floor) {
    const rr = Tp.u(3.5), w = Math.max(rr, r.short.length * Tp.sub * .3);
    lab.obstacle([r.at[0] - w, r.at[1] - rr - Tp.sub * 1.4, r.at[0] + w, r.at[1] + rr]);
  }
}
/* размеры tieFreeS (одиночные точки и ряды) — препятствия для подписей */
function freeDimObstacles(floor, pts, Tp, lab){
  const h = Tp.u(2.5);
  for (const p of pts) {
    const t = freeTies(floor, p.x, p.y);
    lab.obstacle([Math.min(t.x.at, p.x), p.y - h, Math.max(t.x.at, p.x), p.y + h]);
    lab.obstacle([p.x - h, Math.min(t.y.at, p.y), p.x + h, Math.max(t.y.at, p.y)]);
    const F = freeFaces(floor, p.x, p.y), yr = p.y - Tp.u(4);
    if (pts.some(q => q !== p && Math.abs(q.y - p.y) <= 5)) lab.obstacle([F.x0, yr - h, F.x1, yr + h]);
  }
}

/* План СВН или ПС одного этажа для листа альбома (М 1:50).
   mode 'svn' — камеры ВН (знак, сектор обзора, подпись «ВН1 · +2,400 / Р30 · гр.14»), розетки их питания и кабель гр.14
   от щита, привязки к стенам (под балкой — к ближайшим граням); 'ps' — автономные извещатели ИП (знак по ГОСТ 28130-89),
   подпись «ИП3 · +2,750 / потолок», привязки к ближайшим граням. Подоснова — серые стены, лестница, балки, номера помещений.
   o.scale — N из 1:N (50); o.margin — поле за стенами, мм бумаги (1 этаж 11,5, 2 этаж 14 — под цепочку привязок). */
export function safetyPlan(floor = 1, mode = 'svn', o = {}){
  const N = o.scale || 50;
  const B = baseLayer(floor, { scale: N, style: 'trade', stair: floor === 1 ? 'lower' : 'upper', rooms: true, beams: true,
    margin: o.margin ?? (floor === 1 ? 11.5 : 14), id: `${mode}${floor}` });
  const Tp = B.T, lab = labelLayer(Tp, B.box);
  roomObstacles(floor, Tp, lab);
  const ctr = floor === 1 ? [GEO.W1 / 2, GEO.L1 / 2] : [GEO.LEN2 / 2, GEO.DEPTH2 / 2];
  let under = '', s = '', dims = '';
  if (mode === 'ps') {
    const ds = detectors.filter(d => d.floor === floor);
    for (const d of ds) {
      s += detSym(d.x, d.y, Tp.sym);
      lab.add({ x: d.x, y: d.y, symR: Tp.u(3), dir: [0, 1], id: d.id,
        lines: [[`${d.id} · ${d.slope ? '≈' : ''}${hz(d.z)}`, d.slope ? 'tg q' : 'tg', Tp.tag], [d.slope ? 'низ лестницы, наклонно' : 'потолок', 'tgS', Tp.sub]] });
    }
    const pts = ds.map(d => ({ x: d.x, y: d.y, id: d.id }));
    if (pts.length) { dims = tieFreeS(floor, pts, Tp); freeDimObstacles(floor, pts, Tp, lab); }
    return B.svg(dims + s + lab.render(), `Автономные дымовые извещатели ${floor} этажа`);
  }
  /* СВН: камеры, розетки, кабель гр.14 */
  const cs = cameras.filter(c => c.floor === floor);
  const socks = cs.map(sockOf).filter(Boolean);
  const gid = socks[0]?.group || cameras.map(sockOf).find(Boolean)?.group;
  const g = GROUPS.find(q => q.id === gid);
  if (gid) {
    const { lines, risers } = groupRoute(gid, floor);
    for (const [a, b] of lines) {
      under += lineS(a[0], a[1], b[0], b[1], 'cab');
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L > Tp.u(15)) under += zMark(a, b, Tp);
      if (L > Tp.u(50)) {
        const t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m = [(a[0] + b[0]) / 2 + t[0] * Tp.u(7), (a[1] + b[1]) / 2 + t[1] * Tp.u(7)];
        let n = [-t[1], t[0]]; if (n[0] * (ctr[0] - m[0]) + n[1] * (ctr[1] - m[1]) < 0) n = [-n[0], -n[1]];
        lab.add({ x: m[0], y: m[1], dir: n, offsets: [1.5, 3, 6], lines: [[gid, 'cabT', Tp.sub]], id: `${gid} ${floor} эт.` });
      }
    }
    for (const [x, y] of risers) {
      under += `<circle class="ink" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(Tp.u(.9))}"/>`;
      lab.add({ x, y, symR: Tp.u(1), dir: [1, 0], lines: [[floor === 1 ? `${gid} — на 2 этаж` : `${gid} — с 1 этажа`, 'tgS', Tp.sub]], id: `подъём ${gid}` });
    }
  }
  if (PANEL.floor === floor) {
    const p = PANEL, d = p.d || 15;
    under += panelSym(p.x, p.y - p.w / 2, p.x + d, p.y + p.w / 2);
    lab.add({ x: p.x + d / 2, y: p.y, symR: Math.max(d, p.w) / 2, dir: [1, 0], id: p.id,
      lines: [[p.id, 'tg', Tp.tag], ...(g ? [[`${g.id} · ${g.code} ${g.breaker} · ${g.rcd.replace(/^дифавтомат\s*/, '')}`, 'tgS', Tp.sub]] : [])] });
  }
  const wallPts = [], freePts = [];
  for (const c of cs) {
    const [x, y] = camAt(c, Tp);
    under += sectorS(x, y, c.aim, c.fov, Tp.u(20));
    s += camSym(x, y, c.aim, Tp.sym);
    const sk = sockOf(c), perp = (c.aim + 90) * Math.PI / 180;
    lab.add({ x, y, symR: Tp.u(3.2), dir: [Math.cos(perp), Math.sin(perp)], id: c.id,
      lines: [[`${c.id} · ${hz(c.z)}`, 'tg', Tp.tag], [`${c.socket}${sk ? ` · ${sk.group}` : ''}`, 'tgS', Tp.sub]] });
    (c.mount === 'beam' ? freePts : wallPts).push({ x: c.x, y: c.y, id: c.id });
  }
  for (const sk of socks) {
    const f = faceOf(floor, sk.x, sk.y, 10);
    s += sockSym(sk.x, sk.y, f ? f.face.n : null, Tp.sym, sk);
    lab.add({ x: sk.x, y: sk.y, symR: Tp.u(3.5), dir: f ? f.face.n : [0, 1], id: sk.id,
      lines: [[`${sk.id}·${sk.n || 1}`, 'tg', Tp.tag], [`${sk.group} · ${hz(sk.z)}${ADAPTER ? ` · адаптер ${ADAPTER}` : ''}`, 'tgS', Tp.sub]] });
    wallPts.push({ x: sk.x, y: sk.y, id: sk.id });
  }
  if (wallPts.length) dims += tieWallS(floor, wallPts, Tp, { total: false });
  if (freePts.length) { dims += tieFreeS(floor, freePts, Tp); freeDimObstacles(floor, freePts, Tp, lab); }
  return B.svg(under + dims + s + lab.render(), `Видеонаблюдение ${floor} этажа`);
}

/* ---------- таблицы листов СВН-1, ПС-1, ПЭ-3 (строки для table() в docs.js; размеры — мм) ---------- */
/* «Камеры видеонаблюдения»: Поз. | Этаж, помещение | Место установки | Отметка, м | Что видно | Направление, наклон | Питание | Примечание */
export function cameraRows(){
  return cameras.map(c => {
    const s = sockOf(c), r = roomOf(c.floor, c.x, c.y);
    // \b в JS видит только латиницу, а позиции кириллические («ВН5») — граница через просмотр по буквам и цифрам
    const wifi = new RegExp(`(?<![\\p{L}\\d])${c.id}(?![\\p{L}\\d])`, 'u').test(cameraSystem.check) ? 'Wi-Fi: проверить сигнал' : 'видео по Wi-Fi';
    return [c.id, `${c.floor} эт., ${r ? r.short : ''}`, cap(c.note), hz(c.z), cap(c.view), `${dirWord(c.aim)}, вниз ${c.tilt}°`,
      s ? `${s.id}, ${s.group}, ${hz(s.z)}: 230 В → адаптер${ADAPTER ? ` ${ADAPTER}` : ''}` : '—',
      `${c.mount === 'beam' ? 'под балкой' : 'на стене'}; ${wifi}`];
  });
}
/* расстояния от извещателя до стен, светильников и балок (для проверки по СП 484: стены — 0,5 м, выступы — по высоте) */
const segDist = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
function lightDist(l, p){
  if (l.kind === 'cove') return segDist(p, [l.x0, l.y], [l.x1, l.y]);
  if (l.len) { const a = (l.rot || 0) * Math.PI / 180, h = l.len / 2; return segDist(p, [l.x - Math.cos(a) * h, l.y - Math.sin(a) * h], [l.x + Math.cos(a) * h, l.y + Math.sin(a) * h]); }
  return Math.hypot(l.x - p[0], l.y - p[1]);
}
function detectorChecks(d){
  const out = [], p = [d.x, d.y], F = freeFaces(d.floor, d.x, d.y);
  const walls = [[d.x - F.x0, F.n[0]], [F.x1 - d.x, F.n[1]], [d.y - F.y0, F.n[2]], [F.y1 - d.y, F.n[3]]].filter(([, n]) => /стен/.test(n));
  const w = walls.reduce((m, q) => q[0] < m[0] ? q : m, [Infinity]);
  if (w[0] < 50) out.push(`до ${w[1]} ${mm10(w[0])} мм — меньше 0,5 м (СП 484, п. 6.6.36): ${d.slope ? 'ставить по оси марша, ' : ''}уточнить при монтаже`);
  if (d.slope) return out;                                       // под лестницей светильников и балок нет
  const ls = LIGHTS.filter(l => l.floor === d.floor && l.kind !== 'cove').map(l => [lightDist(l, p), l.id]).sort((a, b) => a[0] - b[0]);
  if (ls[0] && ls[0][0] < 100) out.push(`до светильника ${ls[0][1]} ≈ ${mm10(ls[0][0])} мм`);
  if (d.floor === 2) {
    const bs = [...GEO.BEAMS, ...GEO.STORE_BEAMS].filter(b => d.y <= b.y1).map(b => d.x < b.x0 ? b.x0 - d.x : d.x > b.x1 ? d.x - b.x1 : 0).sort((a, b) => a - b);
    if (bs.length && bs[0] < 100) out.push(`до балки ≈ ${mm10(bs[0])} мм`);
  }
  return out;
}
/* «Автономные дымовые извещатели»: Поз. | Этаж, помещение, место | Установка | Отметка места, м | Привязка, мм | Примечание */
export function detectorRows(){
  return detectors.map(d => {
    const t = freeTies(d.floor, d.x, d.y);
    return [d.id, `${d.floor} эт., ${d.place}`, d.slope ? 'на нижней плоскости лестницы (наклонная)' : 'на потолке', `${d.slope ? '≈' : ''}${hz(d.z)}`,
      `от ${t.x.face} ${mm1(t.x.d)}, от ${t.y.face} ${mm1(t.y.d)}`, [cap(d.note), ...detectorChecks(d)].join('; ')];
  });
}
const idRange = list => list.length > 1 ? `${list[0].id}–${list.at(-1).id}` : list[0]?.id || '';
/* «Что напечатать и установить»: № | Изделие | Размер, мм | Требования | Место установки | Отметка, м | Кол. | Примечание.
   Ссылки на листы — плейсхолдерами {pe.1}, {pe.2}, {ps.plan} (раскрывает docs.js). */
export function orderRows(){
  let n = 0; const N = () => String(++n);
  const up = evacPlans.filter(p => p.floor > 1).length;
  const rows = [];
  for (const p of evacPlans) rows.push([N(), `План эвакуации ${p.floor} этажа ${p.id}, фотолюминесцентный`, `${p.w * 10} × ${p.h * 10}`,
    `не меньше 600 × 400 (ГОСТ 34428-2018, п. 9.3.9.5); макет — лист {pe.${p.floor}}`, cap(p.place), `центр ${hz(p.z)}`, '1', [p.alt ? cap(p.alt) : '', 'рамка с защитным экраном — по практике'].filter(Boolean).join('; ')]);
  extinguishers.forEach((e, i) => rows.push([N(), `${extinguisherSpec.name} ${e.id}`, '—', i ? 'то же' : `${extinguisherSpec.mark}; ${extinguisherSpec.note}`,
    cap(e.place), `верх ${hz(e.z)}`, '1', '']));
  rows.push([N(), 'Кронштейн настенный для огнетушителя', '—', 'если не входит в комплект огнетушителя', 'у каждого огнетушителя', '—', String(extinguishers.length), '']);
  for (const a of firstAid) rows.push([N(), `Аптечка первой помощи ${a.id}`, '—', '—', cap(a.place), hz(a.z), '1', '']);
  rows.push([N(), 'Знак F04 «Огнетушитель»', '—', 'ГОСТ 12.4.026-2015', 'над каждым огнетушителем', '—', String(extinguishers.length), '']);
  if (firstAid.length) rows.push([N(), 'Знак EC01 «Аптечка первой медицинской помощи»', '—', 'ГОСТ 12.4.026-2015', 'над аптечкой', '—', String(firstAid.length), '']);
  rows.push([N(), 'Знак E22 «Указатель выхода»', '—', 'ГОСТ 12.4.026-2015', `над дверью: ${evacExit.name[0].toLowerCase()}${evacExit.name.slice(1)}`, '—', '1', 'световой указатель — по проекту']);
  if (up) rows.push([N(), 'Знак E13 или E14 «Направление к эвакуационному выходу по лестнице вниз»', '—', 'ГОСТ 12.4.026-2015', 'на 2 этаже у верха лестницы, по ходу спуска', '—', String(up), 'вариант знака — по направлению спуска']);
  rows.push([N(), `Автономные дымовые пожарные извещатели ${idRange(detectors)}`, '—', detectorSpec.mark, 'см. лист {ps.plan}', '—', String(detectors.length), 'не заменяют систему пожарной сигнализации']);
  return rows;
}
export const evacPlan = id => evacPlans.find(p => p.id === id) || evacPlans[0];

/* ---------- ПЭ-3: ключевые планы — где висят планы эвакуации, огнетушители, аптечка, знак выхода ---------- */
/* точка на стене: проекция на ближайшую грань и сдвиг off внутрь помещения */
function onWall(floor, x, y, off, tol = 40){
  const f = faceOf(floor, x, y, tol);
  if (!f) return { c: [x, y], n: [0, 1], d: [1, 0] };
  const F = f.face, b = [F.a[0] + F.d[0] * f.t, F.a[1] + F.d[1] * f.t];
  return { c: [b[0] + F.n[0] * off, b[1] + F.n[1] * off], n: F.n, d: F.d };
}
/* знак «Выход» на ключевом плане: прямоугольник 4 × 2,2 мм со стрелкой к выходу (dir) */
function exitMark(x, y, dir, Tp){
  const w = Tp.u(2), h = Tp.u(1.1), t = dir, n = [-t[1], t[0]];
  const P = (a, b) => [x + t[0] * a + n[0] * b, y + t[1] * a + n[1] * b];
  return polyS([P(-w, -h), P(w, -h), P(w, h), P(-w, h)], 'peR') + polyS([P(-w * .5, -h * .55), P(w * .55, 0), P(-w * .5, h * .55)], 'ink');
}
/* Ключевой план этажа (М 1:100): ПЭ — прямоугольник шириной плана на своей стене, ОП — чёрный квадрат 2,5 мм,
   АП — квадрат с крестом, знак E22 «Выход» — над дверью выхода; номера помещений. o.scale — N (100), o.margin — мм (8). */
export function safetyKeyPlan(floor = 1, o = {}){
  const N = o.scale || 100;
  const B = baseLayer(floor, { scale: N, style: 'trade', stair: floor === 1 ? 'lower' : 'upper', rooms: true, roomNames: false, margin: o.margin ?? 8, id: `kp${floor}` });
  const Tp = B.T, lab = labelLayer(Tp, B.box);
  roomObstacles(floor, Tp, lab);
  let s = '';
  for (const p of evacPlans.filter(q => q.floor === floor)) {
    const dep = Tp.u(1.5), { c, n, d } = onWall(floor, p.x, p.y, 0), h = p.w / 2;
    s += polyS([[c[0] - d[0] * h, c[1] - d[1] * h], [c[0] + d[0] * h, c[1] + d[1] * h], [c[0] + d[0] * h + n[0] * dep, c[1] + d[1] * h + n[1] * dep], [c[0] - d[0] * h + n[0] * dep, c[1] - d[1] * h + n[1] * dep]], 'peR');
    lab.add({ x: c[0] + n[0] * dep / 2, y: c[1] + n[1] * dep / 2, symR: Math.max(h, dep), dir: n, offsets: [1, 3, 6], lines: [[p.id, 'tg', Tp.tag]], id: p.id });
  }
  const sq = Tp.u(1.25);
  for (const e of extinguishers.filter(q => q.floor === floor)) {
    const { c, n } = onWall(floor, e.x, e.y, sq);
    s += rectS(c[0] - sq, c[1] - sq, c[0] + sq, c[1] + sq, 'extS');
    lab.add({ x: c[0], y: c[1], symR: sq * 1.4, dir: n, lines: [[e.id, 'tg', Tp.tag]], id: e.id });
  }
  for (const a of firstAid.filter(q => q.floor === floor)) {
    const { c, n } = onWall(floor, a.x, a.y, sq);
    s += rectS(c[0] - sq, c[1] - sq, c[0] + sq, c[1] + sq, 'aidS') + lineS(c[0] - sq * .6, c[1], c[0] + sq * .6, c[1], 'aidX') + lineS(c[0], c[1] - sq * .6, c[0], c[1] + sq * .6, 'aidX');
    lab.add({ x: c[0], y: c[1], symR: sq * 1.4, dir: n, lines: [[a.id, 'tg', Tp.tag]], id: a.id });
  }
  if (evacExit.floor === floor) {
    const { c, n } = onWall(floor, evacExit.x, evacExit.y, Tp.u(1.4));
    s += exitMark(c[0], c[1], [-n[0], -n[1]], Tp);
    lab.add({ x: c[0], y: c[1], symR: Tp.u(2.2), dir: n, lines: [['E22', 'tg', Tp.tag]], id: 'E22' });
  }
  return B.svg(s + lab.render(), `Ключевой план ${floor} этажа: планы эвакуации, огнетушители, аптечка`);
}

/* ---------- ПЭ-1, ПЭ-2: макет плана эвакуации в мм печати (ГОСТ 34428-2018, п. 9.3.9) ----------
   viewBox — 0 0 600 400 (w × h из data, см → мм): тот же SVG печатается 1:1. Ориентация — по face из data (п. 9.3.9.4):
   верх плана — куда смотрит человек, стоящий лицом к плану. Линии: наружные стены 3 мм, внутренние 1,5, ступени,
   окна и стойки 0,5 (п. 9.3.9.8); путь эвакуации — сплошная зелёная линия 2,5 мм со стрелками (п. 9.3.9.11);
   «Вы находитесь здесь» — синий круг Ø9 (п. 9.3.9.10); знаки 10 мм (п. 9.3.9.12). Цвета знаков — по ГОСТ 12.4.026-2015
   (приближённо): зелёный #00843D, красный #C8102E, синий #1F5AA6. Знаки упрощены — изготовитель ставит знаки стандарта.
   Текст (пп. 9.3.9.13, 9.3.9.16) — условные обозначения и порядок действий, кегль 4–4,4 мм (не меньше 3 мм — п. 9.3.9.14);
   серая строка class="albumOnly" — только для альбома, в печать плана не идёт. Дверных дуг нет: направление открывания не задано в data.
   o.object, o.address — подзаголовок; o.code — обозначение «Тверская 19» в углу. Без o — без адреса. */
const EV = { green: '#00843D', red: '#C8102E', blue: '#1F5AA6', font: "'IBM Plex Sans', Arial, sans-serif" };
function wrapText(str, maxCh){
  const out = []; let cur = '';
  for (const w of String(str).split(' ')) { if (cur && (cur + ' ' + w).length > maxCh) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }
  if (cur) out.push(cur);
  return out;
}
const f1 = v => (Math.round(v * 10) / 10).toString();
const tx = (u, v, str, size, o = {}) => `<text x="${f1(u)}" y="${f1(v)}" font-size="${size}" text-anchor="${o.anchor || 'start'}" dominant-baseline="${o.base || 'central'}"${o.weight ? ` font-weight="${o.weight}"` : ''} fill="${o.fill || '#000'}"${o.cls ? ` class="${o.cls}"` : ''}>${esc(str)}</text>`;
/* знаки 10 × 10 мм с центром (u, v) — упрощённые изображения знаков ГОСТ 12.4.026-2015 */
function signSvg(kind, u, v, sz = 10){
  const k = sz / 10, P = (x, y) => `${f1(u + x * k)},${f1(v + y * k)}`, sq = fill => `<rect x="${f1(u - 5 * k)}" y="${f1(v - 5 * k)}" width="${f1(10 * k)}" height="${f1(10 * k)}" rx="${f1(.6 * k)}" fill="${fill}"/>`;
  const wl = (pts, w = .8) => `<polyline points="${pts.map(([x, y]) => P(x, y)).join(' ')}" fill="none" stroke="#fff" stroke-width="${f1(w * k)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (kind === 'F04') return sq(EV.red) +                                                     // огнетушитель: корпус, головка, рукоятка, шланг
    `<rect x="${f1(u - 1.5 * k)}" y="${f1(v - 1.3 * k)}" width="${f1(3.2 * k)}" height="${f1(5.6 * k)}" rx="${f1(.9 * k)}" fill="#fff"/>` +
    `<rect x="${f1(u - .6 * k)}" y="${f1(v - 2.3 * k)}" width="${f1(1.4 * k)}" height="${f1(1.1 * k)}" fill="#fff"/>` +
    wl([[-.4, -2.3], [-2.6, -3.4]], .7) + wl([[.8, -1.9], [2.8, -1.6], [3.4, .2], [3.4, 2.6]], .7);
  if (kind === 'EC01') return sq(EV.green) + `<rect x="${f1(u - 1.2 * k)}" y="${f1(v - 3.6 * k)}" width="${f1(2.4 * k)}" height="${f1(7.2 * k)}" fill="#fff"/><rect x="${f1(u - 3.6 * k)}" y="${f1(v - 1.2 * k)}" width="${f1(7.2 * k)}" height="${f1(2.4 * k)}" fill="#fff"/>`;
  if (kind === 'E13') return sq(EV.green) + wl([[-4, 3.6], [-4, 1.6], [-1.6, 1.6], [-1.6, -.6], [.8, -.6], [.8, -2.8], [3.4, -2.8]]) +   // ступени и стрелка вниз по лестнице
    wl([[2.6, .6], [-1.4, 4.2]], .8) + `<polygon points="${P(-2.4, 4.4)} ${P(-.3, 2.3)} ${P(-.2, 4.3)}" fill="#fff"/>`;
  if (kind === 'SHR') return `<rect x="${f1(u - 5 * k)}" y="${f1(v - 5 * k)}" width="${f1(10 * k)}" height="${f1(10 * k)}" fill="#fff" stroke="#000" stroke-width="${f1(.6 * k)}"/>` + tx(u, v + .2 * k, 'ЩР', 4.2 * k, { anchor: 'middle', weight: 700 });
  if (kind === 'here') return `<circle cx="${f1(u)}" cy="${f1(v)}" r="${f1(4.5 * k)}" fill="${EV.blue}"/>`;
  return '';
}
/* знак E22 «Выход»: зелёный прямоугольник с белой надписью */
const exitBox = (u, v, w, h, size) => `<rect x="${f1(u - w / 2)}" y="${f1(v - h / 2)}" width="${f1(w)}" height="${f1(h)}" rx="1" fill="${EV.green}"/>` + tx(u, v + size * .04, 'ВЫХОД', size, { anchor: 'middle', weight: 700, fill: '#fff' });
const arrowHead = (tip, dir, len = 8, half = 3.5) => {
  const n = [-dir[1], dir[0]], b = [tip[0] - dir[0] * len, tip[1] - dir[1] * len];
  return `<polygon points="${f1(tip[0])},${f1(tip[1])} ${f1(b[0] + n[0] * half)},${f1(b[1] + n[1] * half)} ${f1(b[0] - n[0] * half)},${f1(b[1] - n[1] * half)}" fill="${EV.green}"/>`;
};
const hitRect = (r, b) => r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1];
function segHitsRect(p, q, r){             // отрезок p–q задевает прямоугольник r = [u0, v0, u1, v1]
  const inR = ([u, v]) => u >= r[0] && u <= r[2] && v >= r[1] && v <= r[3];
  if (inR(p) || inR(q)) return true;
  const cr = (a, b, c, d) => {
    const s1 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), s2 = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    const s3 = (d[0] - c[0]) * (a[1] - c[1]) - (d[1] - c[1]) * (a[0] - c[0]), s4 = (d[0] - c[0]) * (b[1] - c[1]) - (d[1] - c[1]) * (b[0] - c[0]);
    return s1 * s2 < 0 && s3 * s4 < 0;
  };
  const C = [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
  return C.some((c, i) => cr(p, q, c, C[(i + 1) % 4]));
}

export function evacMaket(id = 'ПЭ1', o = {}){
  const PL = evacPlan(id), fl = PL.floor, W = PL.w * 10, H = PL.h * 10;
  const phi = (PL.face ?? 90) * Math.PI / 180, up = [Math.cos(phi), Math.sin(phi)], rt = [Math.sin(phi), -Math.cos(phi)];
  const sp = GEO.buildSpec();
  const outline = fl === 1 ? GEO.F1 : GEO.F2;
  const ext = [...outline, ...(evacExit.floor === fl ? [evacExit.out] : [])];
  const A = ext.map(p => p[0] * rt[0] + p[1] * rt[1]), Bv = ext.map(p => p[0] * up[0] + p[1] * up[1]);
  const a0 = Math.min(...A), a1 = Math.max(...A), b0 = Math.min(...Bv), b1 = Math.max(...Bv);
  const side = (b1 - b0) / (a1 - a0) > .75;                  // высокий план — текст справа, вытянутый — снизу
  const G = side ? [15, 35, W * .625, H - 15] : [15, 35, W - 15, H * .725];
  const pad = 14;                                              // мм: место под знак «ВЫХОД» и подписи у края
  const k = Math.min((G[2] - G[0] - 2 * pad) / (a1 - a0), (G[3] - G[1] - 2 * pad) / (b1 - b0));   // мм печати на 1 см
  const am = (a0 + a1) / 2, bm = (b0 + b1) / 2, cu = (G[0] + G[2]) / 2, cv = (G[1] + G[3]) / 2;
  const T = p => [cu + (p[0] * rt[0] + p[1] * rt[1] - am) * k, cv - (p[0] * up[0] + p[1] * up[1] - bm) * k];
  const pg = pts => pts.map(p => T(p).map(f1).join(',')).join(' ');
  const pl = (pts, w, extra = '') => `<polyline points="${pg(pts)}" fill="none" stroke="#000" stroke-width="${w}" ${extra}/>`;
  const dirPg = (a, b) => { const A2 = T(a), B2 = T(b), L = Math.hypot(B2[0] - A2[0], B2[1] - A2[1]) || 1; return [(B2[0] - A2[0]) / L, (B2[1] - A2[1]) / L]; };
  const obst = [], routesPg = [];
  let g = '';

  /* стены (п. 9.3.9.8): наружные 3 мм по контуру помещения; проёмы — белым поверх; окна — двойная линия 0,5 */
  g += `<polygon points="${pg(outline)}" fill="#fff" stroke="#000" stroke-width="3" stroke-linejoin="miter"/>`;
  const walls = fl === 1 ? sp.s1 : sp.s2;
  for (const w of walls) for (const op of w.openings) {
    const L = w.L, ux = (w.b[0] - w.a[0]) / L, uy = (w.b[1] - w.a[1]) / L, at = u => [w.a[0] + ux * u, w.a[1] + uy * u];
    const nx = uy, ny = -ux, off = 1.2 / k;                    // нормаль наружу (толщина стены — в эту сторону)
    let doorU = null;
    if (op.kind === 'door' && evacExit.floor === fl) {         // остеклённый блок: дверь (по ширине из data) и окно рядом
      const uc = (evacExit.x - w.a[0]) * ux + (evacExit.y - w.a[1]) * uy, dw = GEO.D.vestibule.doorWidth ?? (op.u1 - op.u0);
      doorU = [Math.max(op.u0, uc - dw / 2), Math.min(op.u1, uc + dw / 2)];
    }
    g += pl([at(op.u0), at(op.u1)], 3.6, 'stroke="#fff"');
    const wins = doorU ? [[op.u0, doorU[0]], [doorU[1], op.u1]].filter(([p, q]) => q - p > 1) : op.kind === 'win' ? [[op.u0, op.u1]] : [];
    for (const [p, q] of wins) for (const sg of [-1, 1]) { const A1 = at(p), B1 = at(q); g += pl([[A1[0] + nx * off * sg, A1[1] + ny * off * sg], [B1[0] + nx * off * sg, B1[1] + ny * off * sg]], .5); }
    const ends = doorU || (op.kind === 'door' ? [op.u0, op.u1] : null);
    if (ends) for (const u of ends) { const P0 = at(u); g += pl([[P0[0] - nx * 1.5 / k, P0[1] - ny * 1.5 / k], [P0[0] + nx * 1.5 / k, P0[1] + ny * 1.5 / k]], .5); }
  }
  /* внутренние стены 1,5 мм по оси, с проёмами дверей */
  const inner = fl === 1 ? [sp.part] : sp.inner;
  for (const w of inner) {
    const L = w.L, ux = (w.b[0] - w.a[0]) / L, uy = (w.b[1] - w.a[1]) / L, nx = uy, ny = -ux, h = w.t / 2;
    const at = u => [w.a[0] + ux * u + nx * h, w.a[1] + uy * u + ny * h];
    let u0 = 0;
    for (const op of [...w.openings].sort((p, q) => p.u0 - q.u0)) {
      if (op.u0 - u0 > .5) g += pl([at(u0), at(op.u0)], 1.5);
      for (const u of [op.u0, op.u1]) { const P0 = at(u), e = Math.max(h, 1.2 / k); g += pl([[P0[0] - nx * e, P0[1] - ny * e], [P0[0] + nx * e, P0[1] + ny * e]], .5); }
      u0 = op.u1;
    }
    if (L - u0 > .5) g += pl([at(u0), at(L)], 1.5);
  }
  /* лестница 0,5: на 1 этаже — нижний марш с забежными ступенями и площадка; на 2 этаже — верхний марш, край площадки,
     перила второго света и марша 1,0 (нижний марш в проёме второго света не рисуется — п. 9.3.9.6) */
  const { SW, WIND_Y, WIND_N, STR_N, D1S, LOW_L, L1, W1, FLIGHT_Y, RAIL_X, UP_N, D2, back1 } = GEO;
  let st = pl([[0, LOW_L], [SW, LOW_L]], .5);
  if (fl === 1) {
    st += pl([[SW, 0], [SW, LOW_L]], .5);
    for (let j = 0; j <= STR_N; j++) st += pl([[0, WIND_Y + j * D1S], [SW, WIND_Y + j * D1S]], .5);
    for (let i = 1; i < WIND_N; i++) st += pl([[SW, WIND_Y], GEO.windRay(270 - i * 90 / WIND_N)], .5);
  } else {
    for (let i = 0; i <= UP_N; i++) { const x = SW + i * D2; st += pl([[x, FLIGHT_Y], [x, back1(x)]], .5); }
    st += pl([[RAIL_X, 0], [RAIL_X, FLIGHT_Y], [SW, FLIGHT_Y]], 1, 'stroke-linejoin="miter"') + pl([[RAIL_X, FLIGHT_Y], [W1, FLIGHT_Y]], 1);
  }
  g += st;
  /* постоянные стойки (линия бара, гостевой бар с витриной) — контур 0,5 без подписей; мебели нет (п. 9.3.9.6) */
  if (fl === 1) {
    const bx = [Math.min(...BAR_ITEMS.map(i => i.x0)), Math.min(...BAR_ITEMS.map(i => i.y0)), Math.max(...BAR_ITEMS.map(i => i.x1)), Math.max(...BAR_ITEMS.map(i => i.y1))];
    const v = GUEST.vit, box = (x0, y0, x1, y1) => `<polygon points="${pg([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])}" fill="none" stroke="#000" stroke-width=".5"/>`;
    if (BAR_ITEMS.length) g += box(...bx);
    g += box(GUEST.x0, GUEST.yTop, v.x0, GUEST.yBack) + box(v.x0, v.y0, v.x1, v.y1);
  }

  /* пути эвакуации: сплошная зелёная 2,5 мм, стрелка 8 мм в конце и через ≈ 80 мм */
  let rt2 = '';
  const routes = evacRoutes.filter(r => r.floor === fl);
  for (const r of routes) {
    const pts = r.points.map(T);
    routesPg.push(pts);
    const end = pts.at(-1), dEnd = (() => { const p = pts.at(-2), L = Math.hypot(end[0] - p[0], end[1] - p[1]) || 1; return [(end[0] - p[0]) / L, (end[1] - p[1]) / L]; })();
    const body = [...pts.slice(0, -1), [end[0] - dEnd[0] * 6, end[1] - dEnd[1] * 6]];
    rt2 += `<polyline points="${body.map(p => p.map(f1).join(',')).join(' ')}" fill="none" stroke="${EV.green}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    rt2 += arrowHead(end, dEnd);
    let acc = 0, next = 80;
    const total = pts.slice(1).reduce((s2, p, i) => s2 + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (L && acc + L >= next && total - next > 20) { const t = (next - acc) / L, d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; rt2 += arrowHead([a[0] + d[0] * (t * L + 4), a[1] + d[1] * (t * L + 4)], d, 7, 3); next += 80; }
      acc += L;
    }
  }
  /* выход: знак E22 «ВЫХОД» снаружи двери; на 2 этаже — конец пути на лестнице и знак E13/E14 у её верха */
  let marks = '';
  const legendKeys = ['here', 'route'];
  if (evacExit.floor === fl) {
    const e = T(evacExit.out), d = dirPg([evacExit.x, evacExit.y], evacExit.out), bw = 34, bh = 12;
    const c = [e[0] + d[0] * (Math.abs(d[0]) > .5 ? bw / 2 + 3 : 0) + (Math.abs(d[0]) > .5 ? 0 : 0), e[1] + d[1] * (Math.abs(d[1]) > .5 ? bh / 2 + 3 : 0)];
    marks += exitBox(c[0], c[1], bw, bh, 6.5);
    obst.push([c[0] - bw / 2, c[1] - bh / 2, c[0] + bw / 2, c[1] + bh / 2]);
    legendKeys.push('exit');
  }
  const stairIn = p => p[1] > FLIGHT_Y && p[0] < W1 - 1;
  const down = fl > 1 ? routes.find(r => stairIn(r.points.at(-1)) && !stairIn(r.points[0]) || stairIn(r.points.at(-1)) && r.points[0][0] >= W1 - 1) : null;
  const signs = [];                                            // [вид, центр в мм печати, подпись к обходу]
  /* знаки у стен: центр на 6 мм от стены внутрь помещения */
  const atWall = (x, y, off = 6) => { const f = faceOf(fl, x, y, 40); if (!f) return T([x, y]); const F = f.face, b = [F.a[0] + F.d[0] * f.t, F.a[1] + F.d[1] * f.t]; return T([b[0] + F.n[0] * off / k, b[1] + F.n[1] * off / k]); };
  for (const e of extinguishers.filter(q => q.floor === fl)) signs.push(['F04', atWall(e.x, e.y)]);
  for (const a of firstAid.filter(q => q.floor === fl)) signs.push(['EC01', atWall(a.x, a.y)]);
  if (PANEL.floor === fl) signs.push(['SHR', atWall(PANEL.x + (PANEL.d || 15), PANEL.y)]);
  /* «Вы находитесь здесь»: синий круг Ø9 в 6 мм от стены внутрь помещения */
  const here = atWall(PL.x, PL.y, 6 + 4.5);
  const free = (r, skipRoutes = false) => !obst.some(b => hitRect(r, b)) && r[0] >= G[0] && r[2] <= G[2] && r[1] >= G[1] && r[3] <= G[3] + 8 &&
    (skipRoutes || !routesPg.some(pts => pts.some((p, i) => i && segHitsRect(pts[i - 1], p, [r[0] - 1.5, r[1] - 1.5, r[2] + 1.5, r[3] + 1.5]))));
  /* сдвигает знак 10 мм с пути, если он лёг на зелёную линию */
  const place = (c, size = 10) => {
    const cand = [[0, 0], [0, -7], [0, 7], [-7, 0], [7, 0], [-7, -7], [7, -7], [-7, 7], [7, 7], [0, -13], [0, 13], [-13, 0], [13, 0]];
    for (const [du, dv] of cand) { const r = [c[0] + du - size / 2, c[1] + dv - size / 2, c[0] + du + size / 2, c[1] + dv + size / 2]; if (free(r)) return [c[0] + du, c[1] + dv]; }
    return c;
  };
  obst.push([here[0] - 5, here[1] - 5, here[0] + 5, here[1] + 5]);
  for (const sg of signs) { sg[1] = place(sg[1]); obst.push([sg[1][0] - 5.5, sg[1][1] - 5.5, sg[1][0] + 5.5, sg[1][1] + 5.5]); marks += signSvg(sg[0], ...sg[1]); }
  if (down) {
    const top = place(T(down.points[0]));
    marks += signSvg('E13', ...top); obst.push([top[0] - 5.5, top[1] - 5.5, top[0] + 5.5, top[1] + 5.5]);
    legendKeys.push('E13');
  }
  for (const k2 of ['F04', 'EC01', 'SHR']) if (signs.some(s2 => s2[0] === k2)) legendKeys.push(k2);
  /* подписи: размещаются в свободном месте рядом с точкой (не на пути, не на знаках) */
  const label = (c, lines, size, o2 = {}) => {
    const w = Math.max(...lines.map(t => t.length)) * size * .6, h = lines.length * size * 1.2;
    const cand = o2.cand || [[0, 0], [0, -8], [0, 8], [-14, 0], [14, 0], [0, -16], [0, 16], [-24, 0], [24, 0], [-14, -12], [14, -12], [-14, 12], [14, 12], [0, -24], [0, 24]];
    let pos = null;
    for (const [du, dv] of cand) { const r = [c[0] + du - w / 2, c[1] + dv - h / 2, c[0] + du + w / 2, c[1] + dv + h / 2]; if (free(r)) { pos = [c[0] + du, c[1] + dv]; break; } }
    if (!pos) pos = c;
    obst.push([pos[0] - w / 2, pos[1] - h / 2, pos[0] + w / 2, pos[1] + h / 2]);
    return lines.map((t, i) => tx(pos[0], pos[1] - h / 2 + size * .6 + i * size * 1.2, t, size, { anchor: 'middle', weight: o2.weight || 600, fill: o2.fill })).join('');
  };
  marks += signSvg('here', ...here);
  let names = '';
  const hereLab = (() => { const lines = ['Вы находитесь', 'здесь'], size = 4.4, w = 14 * size * .6, h = 2 * size * 1.2;
    return label(here, lines, size, { cand: [[w / 2 + 7, 0], [-w / 2 - 7, 0], [0, -h / 2 - 7], [0, h / 2 + 7], [w / 2 + 7, -10], [-w / 2 - 7, -10], [w / 2 + 7, 10], [-w / 2 - 7, 10]] }); })();
  if (down) {
    const endP = T(down.points.at(-1));
    names += label(endP, ['ВНИЗ ПО ЛЕСТНИЦЕ', evacExit.name.toUpperCase()], 4.4, { weight: 700,
      cand: [[0, 14], [0, -14], [30, 14], [30, -14], [0, 24], [0, -24], [40, 0], [-40, 0]] });
  }
  /* названия помещений, заглавные 5 мм (рекомендовано п. 9.3.9.8) */
  const roomNames = ROOMS.filter(r => r.floor === fl).map(r => [r.short.toUpperCase(), r.at]);
  if (fl > 1) {
    roomNames.push(['ЛЕСТНИЦА', [(SW + W1) / 2, (FLIGHT_Y + L1) / 2]]);
    roomNames.push(['ВТОРОЙ СВЕТ', [(SW + RAIL_X) / 2, FLIGHT_Y / 2]]);
  }
  for (const [nm, at] of roomNames) names += label(T(at), [nm], 5);
  names += hereLab;

  /* текстовая часть: условные обозначения и порядок действий при пожаре (п. 9.3.9.13, 9.3.9.16) */
  const TX = side ? { lx: W * .65, ly: 35, lw: W - 15 - W * .65, ax: W * .65, aw: W - 15 - W * .65, cols: 1 }
    : { lx: 15, ly: H * .75, lw: W * .483 - 15, ax: W / 2, ay: H * .75, aw: W - 15 - W / 2, cols: 2 };
  const LEG_T = { here: 'Вы находитесь здесь', route: 'Путь эвакуации', exit: 'Эвакуационный выход (знак E22)', E13: 'Направление к выходу по лестнице вниз (E13/E14)',
    F04: 'Огнетушитель (F04)', EC01: 'Аптечка первой помощи (EC01)', SHR: 'Место отключения электроэнергии — щит ЩР-1' };
  const fs = 4.4, rowH = 12.5;
  let t = tx(TX.lx, TX.ly + 3, 'УСЛОВНЫЕ ОБОЗНАЧЕНИЯ', 5, { weight: 700 });
  const colW = TX.lw / TX.cols, rows = Math.ceil(legendKeys.length / TX.cols);
  legendKeys.forEach((key, i) => {
    const col = Math.floor(i / rows), row = i % rows, x0 = TX.lx + col * colW, y0 = TX.ly + 12 + row * rowH;
    if (key === 'route') t += `<line x1="${f1(x0)}" y1="${f1(y0)}" x2="${f1(x0 + 10)}" y2="${f1(y0)}" stroke="${EV.green}" stroke-width="2.5"/>` + arrowHead([x0 + 16, y0], [1, 0], 7, 3);
    else if (key === 'exit') t += exitBox(x0 + 8, y0, 16, 8, 3.6);
    else t += signSvg(key === 'E13' ? 'E13' : key, x0 + 8, y0);
    const lines = wrapText(LEG_T[key], Math.floor((colW - 22) / (fs * .56)));
    lines.forEach((ln, j) => { t += tx(x0 + 20, y0 + (j - (lines.length - 1) / 2) * fs * 1.15, ln, fs); });
  });
  const ay0 = side ? TX.ly + 12 + rows * rowH + 6 : TX.ay;
  const addr = o.address ? `адрес — ${o.address}, ` : 'адрес, ';
  const acts = [
    `Сообщите о пожаре по телефону 101 или 112: ${addr}кофейня, этаж, что горит.`,
    'Оповестите гостей и сотрудников голосом. Сигнал подают также автономные пожарные извещатели.',
    `Выводите людей по зелёным стрелкам к выходу (${evacExit.name})${fl > 1 ? '; со 2 этажа — вниз по лестнице' : ''}. Проверьте залы, санузел и склад.`,
    'Если это безопасно — отключите электроэнергию на щите ЩР-1.',
    'Если это безопасно — тушите очаг огнетушителем.',
    'Встретьте пожарных и сообщите, остались ли люди в помещении.',
  ];
  t += tx(TX.ax, ay0 + 3, 'ПРИ ПОЖАРЕ', 6, { weight: 700 });
  let yy = ay0 + 11;
  const maxCh = Math.floor((TX.aw - 7) / (fs * .55));
  acts.forEach((a, i) => {
    const lines = wrapText(a, maxCh);
    t += tx(TX.ax, yy, `${i + 1}.`, fs, { weight: 600 });
    lines.forEach((ln, j) => { t += tx(TX.ax + 6, yy + j * fs * 1.2, ln, fs); });
    yy += lines.length * fs * 1.2 + 1.2;
  });
  yy += 3;
  for (const ln of wrapText('ПОЖАРНАЯ ОХРАНА — 101 · ЕДИНЫЙ НОМЕР — 112', Math.floor(TX.aw / (6 * .6)))) { t += tx(TX.ax, yy, ln, 6, { weight: 700 }); yy += 7.2; }
  t += tx(TX.ax, yy + 1, 'Текст уточнить после выполнения системы оповещения по проекту.', 3.5, { fill: '#6b6b6b', cls: 'albumOnly' });

  /* шапка, этаж, нижний левый угол (п. 9.3.9.18) */
  let head = tx(W / 2, 16, 'ПЛАН ЭВАКУАЦИИ ПРИ ПОЖАРЕ', 12, { anchor: 'middle', weight: 700 });
  const sub = [o.object, o.address].filter(Boolean).join(', ');
  if (sub) head += tx(W / 2, 28, sub, 5, { anchor: 'middle' });
  head += `<rect x="${W - 15 - 60}" y="7" width="60" height="18" fill="#fff" stroke="#000" stroke-width=".8"/>` + tx(W - 15 - 30, 16.3, `${fl} ЭТАЖ`, 8, { anchor: 'middle', weight: 700 });
  head += tx(15, H - 6, 'Разработчик плана: ____________________     Маркировка ФЭС (ГОСТ 34428-2018, п. 5.3.1): ____________________', 4);
  if (o.code) head += tx(W - 15, H - 6, `${o.code}, ${fl} этаж · ${PL.id}`, 4, { anchor: 'end' });

  return `<svg class="evac" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="План эвакуации ${fl} этажа ${PL.id}">` +
    `<g font-family="${EV.font}"><rect x=".3" y=".3" width="${W - .6}" height="${H - .6}" fill="#fff" stroke="#000" stroke-width=".35"/>` +
    head + g + rt2 + marks + names + t + '</g></svg>';
}
