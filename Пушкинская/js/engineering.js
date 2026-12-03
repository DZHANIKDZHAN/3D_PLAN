/* Расчёт электрики для эскиза: мощность групп и фаз, ток, оценка одновременной нагрузки, длины кабелей
   по трассам, падение напряжения. Без 3D — используется сайтом, альбомом документов (docs/) и тестом.
   Данные — data/elektrika.js и оборудование. Это оценка для обсуждения; группы, аппараты и сечения
   подтверждает проектировщик. */
import { supply, groups, points, panel, panelInput, wiring, lines } from '../data/elektrika.js';
import { barLine, counterTop, equipment } from '../data/oborudovanie.js';
import { guestBar } from '../data/mebel.js';
import { fixtures } from '../data/santehnika.js';
import { H1 } from './geometry.js';

const kwOf = id => {
  if (id === 'витрина') return guestBar.vitrine.power || 0;
  const all = [...barLine.items, ...counterTop, ...equipment, ...fixtures];
  const it = all.find(i => i.id === id);
  return it ? (it.power || 0) : 0;
};
const nameOf = id => {
  if (id === 'витрина') return `Витрина ${guestBar.vitrine.model}`;
  const it = [...barLine.items, ...counterTop, ...equipment, ...fixtures].find(i => i.id === id);
  return it ? `${it.name}${it.model ? ' ' + it.model : ''}` : id;
};
const r2 = v => Math.round(v * 100) / 100;
const r1 = v => Math.round(v * 10) / 10;

export const SOCKETS = points.filter(p => p.type === 'socket').map(p => ({
  ...p, kw: r2((p.src || []).reduce((s, id) => s + kwOf(id), 0) + (p.load || 0)),
  users: (p.src || []).map(nameOf),
}));
export const LIGHTS = points.filter(p => p.type === 'light');
export const LIGHT_IDS = (() => { const n = LIGHTS.map(l => Number(l.id.slice(1))).sort((a, b) => a - b); return n.length ? `Л${n[0]}–Л${n.at(-1)}${n.length < n.at(-1) - n[0] + 1 ? ` (${n.length} шт.)` : ''}` : '—'; })();
export const SWITCHES = points.filter(p => p.type === 'switch');
export const PANEL = { ...panel, ...points.find(p => p.type === 'panel') };

/* ---- длины кабелей по трассам data/elektrika.js (lines) ----
   Трассы превращаются в граф (узлы — изломы и точки ответвлений), от щита ищется кратчайший путь
   до каждой розетки. Кабель группы — объединение путей до её розеток. Z переводится в общий отсчёт
   от пола 1 этажа. Свет — дерево по прямоугольным расстояниям. Всё — оценка, +10 % и 1 м на разделку. */
const zG = (floor, z) => z + (floor === 2 ? H1 : 0);
const key = p => p.map(v => Math.round(v)).join(',');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const manh = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
const NODES = new Map();
const addNode = p => { const k = key(p); if (!NODES.has(k)) NODES.set(k, p.map(Math.round)); return k; };
const segs = [];
for (const l of lines) {
  const pts = l.points.map(q => [q[0], q[1], zG(l.floor, q[2])]);
  pts.forEach(addNode);
  for (let i = 1; i < pts.length; i++) segs.push([pts[i - 1], pts[i]]);
}
const ADJ = new Map([...NODES.keys()].map(k => [k, []]));
for (const [a, b] of segs) {
  const L = dist(a, b); if (L < .5) continue;
  const on = [];
  for (const [k, p] of NODES) {
    const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1]) + (p[2] - a[2]) * (b[2] - a[2])) / (L * L);
    if (t < -.05 || t > 1.05) continue;                // узлы округлены до 1 см — допуск у концов отрезка
    const tc = Math.max(0, Math.min(1, t));
    const q = [a[0] + (b[0] - a[0]) * tc, a[1] + (b[1] - a[1]) * tc, a[2] + (b[2] - a[2]) * tc];
    if (dist(p, q) < 1.5) on.push([tc, k]);
  }
  on.sort((u, v) => u[0] - v[0]);
  for (let i = 1; i < on.length; i++) {
    const [ka, kb] = [on[i - 1][1], on[i][1]]; if (ka === kb) continue;
    const w = dist(NODES.get(ka), NODES.get(kb));
    ADJ.get(ka).push([kb, w]); ADJ.get(kb).push([ka, w]);
  }
}
const nearest = p => {
  let best = null, bd = Infinity;
  for (const [k, q] of NODES) { const d = dist(p, q); if (d < bd) { bd = d; best = k; } }
  return [best, bd];
};
const PANEL_P = [PANEL.x, PANEL.y, PANEL.z];
const [P0, P0d] = nearest(PANEL_P);
const DIST = new Map([[P0, 0]]), PREV = new Map();
{ const todo = new Set([P0]);
  while (todo.size) {
    let u = null, du = Infinity; for (const k of todo) if (DIST.get(k) < du) { du = DIST.get(k); u = k; }
    todo.delete(u);
    for (const [v, w] of ADJ.get(u)) if (du + w < (DIST.get(v) ?? Infinity)) { DIST.set(v, du + w); PREV.set(v, u); todo.add(v); }
  } }
const pathEdges = k => { const e = []; while (PREV.has(k)) { const p = PREV.get(k); e.push([p, k].sort().join('|')); k = p; } return e; };
const edgeLen = e => { const [a, b] = e.split('|'); return dist(NODES.get(a), NODES.get(b)); };
function mstEdges(pts){            // дерево по прямоугольным расстояниям (Прим): пары точек
  if (pts.length < 2) return [];
  const inT = [pts[0]], rest = pts.slice(1), edges = [];
  while (rest.length) {
    let bi = 0, bd = Infinity, bq = null;
    rest.forEach((p, i) => inT.forEach(q => { const d = manh(p, q); if (d < bd) { bd = d; bi = i; bq = q; } }));
    const p = rest.splice(bi, 1)[0]; edges.push([bq, p]); inT.push(p);
  }
  return edges;
}
const mst = pts => mstEdges(pts).reduce((s, [a, b]) => s + manh(a, b), 0);
const lightPts = (floor) => [...LIGHTS, ...SWITCHES].filter(l => l.floor === floor).map(l => [l.x ?? l.x0, l.y, zG(floor, l.z ?? (floor === 2 ? 230 : 342))]);
const RISER_TOP = (() => { const l = lines.find(x => /стояк/.test(x.group)); return l ? NODES.get(key([l.points.at(-1)[0], l.points.at(-1)[1], zG(l.floor, l.points.at(-1)[2])])) : null; })();
/* трасса группы освещения на планах ЭО: дерево от щита (1 этаж) и от верха стояка (2 этаж) */
export const LIGHT_TREE = { 1: mstEdges([PANEL_P, ...lightPts(1)]), 2: mstEdges([RISER_TOP || PANEL_P, ...lightPts(2)]) };
function groupLenCm(g){
  if (g.spare) return 0;
  if (g.lights) {
    const toRiser = RISER_TOP ? (DIST.get(key(RISER_TOP)) ?? 0) + P0d : 0;
    return mst([PANEL_P, ...lightPts(1)]) + toRiser + mst([RISER_TOP || PANEL_P, ...lightPts(2)]);
  }
  const edges = new Set(); let tails = P0d;
  for (const s of SOCKETS.filter(x => x.group === g.id)) {
    const [k, d] = nearest([s.x, s.y, zG(s.floor, s.z)]);
    pathEdges(k).forEach(e => edges.add(e)); tails += Math.min(d, 200);
  }
  return [...edges].reduce((sum, e) => sum + edgeLen(e), 0) + tails;
}

/* ---- раскладка кабелей: каждая группа — отдельный кабель от щита (владелец 03.12.2026) ----
   Путь кабеля группы — кратчайший по трассам от щита до каждой её розетки; свет (гр.10) — до верха стояка,
   дальше по этажам — деревом LIGHT_TREE. На общем участке кабели раскладываются по рядам (lane) в порядке групп. */
const PANEL_OUT = [4, PANEL.y, PANEL.z + (PANEL.h || 0) / 2];     // выход кабелей из верха щита
const pathTo = k => { const out = [k]; while (PREV.has(k)) { k = PREV.get(k); out.push(k); } return [PANEL_OUT, ...out.reverse().map(n => NODES.get(n))]; };
const gNum = id => Number(String(id).replace(/\D/g, '')) || 0;
export const edgeKeyOf = (a, b) => [key(a), key(b)].sort().join('|');
const EDGE_GROUPS = new Map();
export const CABLES = groups.filter(g => !g.spare).map(g => {
  const targets = g.lights ? (RISER_TOP ? [key(RISER_TOP)] : [])
    : SOCKETS.filter(s => s.group === g.id).map(s => nearest([s.x, s.y, zG(s.floor, s.z)])[0]);
  const paths = [...new Set(targets)].map(pathTo);
  for (const p of paths) for (let i = 1; i < p.length; i++) {
    const e = edgeKeyOf(p[i - 1], p[i]);
    if (!EDGE_GROUPS.has(e)) EDGE_GROUPS.set(e, new Set());
    EDGE_GROUPS.get(e).add(g.id);
  }
  return { group: g.id, paths };
});
/* номер ряда кабеля группы на участке a–b и сколько кабелей там всего */
export const laneOf = (a, b, gid) => {
  const set = [...(EDGE_GROUPS.get(edgeKeyOf(a, b)) || [])].sort((x, y) => gNum(x) - gNum(y));
  return [Math.max(0, set.indexOf(gid)), set.length, set];
};
export const UNROUTED = SOCKETS.filter(s => { const [k] = nearest([s.x, s.y, zG(s.floor, s.z)]); return k !== P0 && !PREV.has(k); }).map(s => s.id);
export const MAX_BUNDLE = Math.max(0, ...[...EDGE_GROUPS.values()].map(s => s.size));

/* ---- группы ---- */
const RHO = 0.0225;                                   // медь при рабочей температуре, Ом·мм²/м (оценка)
const crossOf = g => Number(String(g.cable || wiring.section || '3×2,5').split('×')[1].replace(',', '.'));
let nQF = 1, nQFD = 0;
export const GROUPS = groups.map(g => {
  const socks = SOCKETS.filter(s => s.group === g.id);
  const lights = g.lights ? LIGHTS : [];
  const kw = r2(socks.reduce((s, x) => s + x.kw, 0) + lights.reduce((s, l) => s + (l.power || 0), 0) / 1000);
  const cos = g.cos ?? 1;
  const amps = r1(kw * 1000 / (supply.voltage * cos));
  const demand = r2(kw * (g.k ?? 1));
  const rating = Number((g.breaker || '').replace(/\D/g, '')) || 0;
  const isRcbo = /диф/.test(g.rcd || '');
  const code = isRcbo ? `QFD${++nQFD}` : `QF${++nQF}`;
  const S = crossOf(g);
  const lenM = g.spare ? 0 : Math.ceil(groupLenCm(g) / 100 * 1.1 + 1);
  const du = lenM ? r2(2 * lenM * amps * RHO / S / supply.voltage * 100) : 0;
  const iz = (wiring.iz || {})[S] || 0;                // допустимый длительный ток кабеля, А
  return { ...g, code, cable: `${wiring.mark || 'кабель'} ${g.cable || '3×2,5'}`, section: S, iz, lenM, du, cos,
    sockets: socks, lightsN: lights.length, kw, demand, amps, ampsDemand: r1(demand * 1000 / (supply.voltage * cos)), rating,
    outlets: socks.reduce((s, x) => s + (x.n || 1), 0), spares: socks.reduce((s, x) => s + (x.spare || 0), 0) };
});

export const PHASES = ['L1', 'L2', 'L3'].map(ph => {
  const gs = GROUPS.filter(g => g.phase === ph);
  const kw = r2(gs.reduce((s, g) => s + g.kw, 0)), demand = r2(gs.reduce((s, g) => s + g.demand, 0));
  return { phase: ph, groups: gs.map(g => g.id), kw, demand, amps: r1(demand * 1000 / supply.voltage), ampsMax: r1(kw * 1000 / supply.voltage) };
});

export const TOTAL = {
  kw: r2(GROUPS.reduce((s, g) => s + g.kw, 0)),
  demand: r2(GROUPS.reduce((s, g) => s + g.demand, 0)),
  limit: supply.phases * supply.kwPerPhase,
  outlets: SOCKETS.reduce((s, x) => s + (x.n || 1), 0),
  spares: SOCKETS.reduce((s, x) => s + (x.spare || 0), 0),
  lights: LIGHTS.length,
  lightKw: r2(LIGHTS.reduce((s, l) => s + (l.power || 0), 0) / 1000),
  cableM: GROUPS.reduce((s, g) => s + g.lenM, 0),
  cableBySection: GROUPS.reduce((m, g) => { if (g.lenM) m[g.section] = (m[g.section] || 0) + g.lenM; return m; }, {}),
};
TOTAL.kc = TOTAL.kw ? r2(TOTAL.demand / TOTAL.kw) : 0;
TOTAL.ampsMaxPhase = Math.max(...PHASES.map(p => p.amps));

/* Предупреждения: что проверить проектировщику. Пишутся по-русски для листа. */
const over = PHASES.filter(p => p.kw > supply.kwPerPhase);
export const WARNINGS = [
  ...PHASES.filter(p => p.demand > supply.kwPerPhase).map(p => `Фаза ${p.phase}: оценка одновременной нагрузки ${p.demand} кВт — больше ${supply.kwPerPhase} кВт на фазу`),
  ...(over.length ? [`Если включить всё сразу: ${over.map(p => `${p.phase} — ${String(p.kw).replace('.', ',')} кВт`).join(', ')} при ${supply.kwPerPhase} кВт на фазу. На утреннем разогреве включать кофемашину, бойлер и гриль по очереди, с интервалом 10–15 минут`] : []),
  ...GROUPS.filter(g => g.rating && g.amps > g.rating).map(g => `${g.id} ${g.name}: ток ${g.amps} А больше номинала ${g.breaker}`),
  ...SOCKETS.filter(s => s.kind !== 'power' && s.kw / (s.n || 1) * 1000 / supply.voltage > 16).map(s => `${s.id}: нагрузка на гнездо больше 16 А`),
  ...GROUPS.filter(g => g.du > 4).map(g => `${g.id}: падение напряжения ${g.du} % — проверить сечение`),
  ...GROUPS.filter(g => g.rating && g.iz && g.rating > g.iz).map(g => `${g.id}: автомат ${g.breaker} больше допустимого тока кабеля ${g.iz} А`),
];

export { supply, wiring, panelInput, lines };
