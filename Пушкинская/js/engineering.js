/* Расчёт электрики для эскиза: мощность групп и фаз, ток, оценка одновременной нагрузки, длины кабелей
   по трассам, падение напряжения. Без 3D — используется сайтом, альбомом документов (docs/) и тестом.
   Данные — data/elektrika.js и потребители: оборудование, приборы ВК, камеры, вентилятор ВВ1 (data/ventilyaciya.js).
   Это оценка для обсуждения; группы, аппараты и сечения подтверждает проектировщик. */
import { supply, groups, points, panel, panelInput, wiring, lines, lightLines } from '../data/elektrika.js';
import { barLine, counterTop, equipment } from '../data/oborudovanie.js';
import { guestBar } from '../data/mebel.js';
import { fixtures } from '../data/santehnika.js';
import { cameras } from '../data/bezopasnost.js';
import { fans } from '../data/ventilyaciya.js';
import { H1 } from './geometry.js';

// всё, что может стоять в src у розетки: оборудование, приборы ВК, камеры видеонаблюдения (этап 7),
// вентиляторы (этап 8: ВВ1 — через коробку подключения kind 'box')
export const CONSUMERS = [...barLine.items, ...counterTop, ...equipment, ...fixtures, ...cameras, ...fans];
const kwOf = id => {
  if (id === 'витрина') return guestBar.vitrine.power || 0;
  const it = CONSUMERS.find(i => i.id === id);
  return it ? (it.power || 0) : 0;
};
const nameOf = id => {
  if (id === 'витрина') return `Витрина ${guestBar.vitrine.model}`;
  const it = CONSUMERS.find(i => i.id === id);
  return it ? `${it.name}${it.model ? ' ' + it.model : ''}` : id;
};
const r2 = v => Math.round(v * 100) / 100;
const r1 = v => Math.round(v * 10) / 10;

/* SOCKETS — все точки питания групп (type 'socket'): розетки и коробки подключения (kind 'box', у них нет гнёзд).
   Гнёзда (TOTAL.outlets, OUTLET_SPEC, GROUPS[].outlets) считаются без коробок; коробки — BOXES и TOTAL.boxes. */
export const SOCKETS = points.filter(p => p.type === 'socket').map(p => ({
  ...p, kw: r2((p.src || []).reduce((s, id) => s + kwOf(id), 0) + (p.load || 0)),
  users: (p.src || []).map(nameOf),
}));
const isBox = s => s.kind === 'box';
const nOf = s => isBox(s) ? 0 : (s.n || 1);           // гнёзд в точке
export const BOXES = SOCKETS.filter(isBox);
export const LIGHTS = points.filter(p => p.type === 'light');
export const LIGHT_IDS = (() => { const n = LIGHTS.map(l => Number(l.id.slice(1))).sort((a, b) => a - b); return n.length ? `Л${n[0]}–Л${n.at(-1)}${n.length < n.at(-1) - n[0] + 1 ? ` (${n.length} шт.)` : ''}` : '—'; })();
export const SWITCHES = points.filter(p => p.type === 'switch');
export const PANEL = { ...panel, ...points.find(p => p.type === 'panel') };

/* ---- длины кабелей по трассам data/elektrika.js (lines) ----
   Трассы превращаются в граф (узлы — изломы и точки ответвлений), от щита ищется кратчайший путь
   до каждой розетки. Кабель группы — объединение путей до её розеток. Z переводится в общий отсчёт
   от пола 1 этажа. Свет — дерево по прямоугольным расстояниям. Всё — оценка: +10 % на изгибы и разделку,
   у кабелей от щита и питания блоков выключателей — ещё 1 м (у световых линий — нет). */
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
function dijkstra(src){                 // кратчайшие пути по трассам от узла src
  const D = new Map([[src, 0]]), Pm = new Map(), todo = new Set([src]);
  while (todo.size) {
    let u = null, du = Infinity; for (const k of todo) if (D.get(k) < du) { du = D.get(k); u = k; }
    todo.delete(u);
    for (const [v, w] of ADJ.get(u)) if (du + w < (D.get(v) ?? Infinity)) { D.set(v, du + w); Pm.set(v, u); todo.add(v); }
  }
  return [D, Pm];
}
const [DIST, PREV] = dijkstra(P0);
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
const RISER_TOP = (() => { const l = lines.find(x => /стояк/.test(x.group)); return l ? NODES.get(key([l.points.at(-1)[0], l.points.at(-1)[1], zG(l.floor, l.points.at(-1)[2])])) : null; })();
/* ---- световые линии: каждая клавиша — свой кабель от выключателя к своим светильникам (data lightLines) ----
   Линия на том же этаже, что и выключатель, — дерево от выключателя; линия на другой этаж идёт от выключателя
   по трассе до верха стояка (via) и дальше деревом. Длины — оценка, как у розеточных групп. */
const posG = p => [p.x ?? p.x0, p.y, zG(p.floor, p.z ?? (p.floor === 2 ? 230 : 342))];
const swNode = id => { const s = SWITCHES.find(x => x.id === id); return s ? nearest(posG(s)) : [P0, 0]; };
const walkBack = (prev, k) => { const out = [k]; while (prev.has(k)) { k = prev.get(k); out.push(k); } return out.reverse(); };
const DJ = new Map();
const fromNode = k => { if (!DJ.has(k)) DJ.set(k, dijkstra(k)); return DJ.get(k); };
export const LIGHT_LINES = lightLines.map(l => {
  const sw = SWITCHES.find(s => s.id === l.sw), lights = l.lights.map(id => LIGHTS.find(x => x.id === id)).filter(Boolean);
  const floor = lights[0] ? lights[0].floor : sw.floor;
  const [k, kd] = swNode(l.sw);
  let via = null, viaCm = 0, origin = posG(sw);
  if (floor !== sw.floor && RISER_TOP) {
    const [D, Pm] = fromNode(k), rk = key(RISER_TOP);
    via = walkBack(Pm, rk).map(n => NODES.get(n)); viaCm = (D.get(rk) ?? 0) + kd; origin = RISER_TOP;
  }
  const tree = mstEdges([origin, ...lights.map(posG)]);
  const cm = viaCm + tree.reduce((sum, [p, q]) => sum + manh(p, q), 0);
  return { ...l, floor, swFloor: sw.floor, keyN: lightLines.filter(x => x.sw === l.sw).indexOf(l) + 1,
    power: lights.reduce((sum, x) => sum + (x.power || 0), 0), via, tree, cm, lenM: Math.ceil(cm / 100 * 1.1) };
});
export const lineOfLight = id => LIGHT_LINES.find(l => l.lights.includes(id))?.id || '';
/* сети освещения на планах ЭО: деревья всех световых линий этажа */
export const LIGHT_TREE = { 1: [], 2: [] };
for (const l of LIGHT_LINES) for (const [p, q] of l.tree) LIGHT_TREE[l.floor].push([p, q, l.id]);
/* питание блоков выключателей от щита: по одному кабелю гр.10 на блок */
export const LIGHT_FEEDS = SWITCHES.map(sw => {
  const [k, d] = swNode(sw.id), cm = (DIST.get(k) ?? 0) + d + P0d;
  return { sw: sw.id, floor: sw.floor, node: k, cm, lenM: Math.ceil(cm / 100 * 1.1 + 1) };
});
function groupLenCm(g){
  if (g.spare || g.lights) return 0;  // свет считается по кабелям: LIGHT_FEEDS и LIGHT_LINES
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
export const CABLES = [];              // { group, id, paths } — id различает кабели одной группы (световые линии)
for (const g of groups.filter(x => !x.spare)) {
  if (g.lights) {
    SWITCHES.forEach((sw, i) => CABLES.push({ group: g.id, id: i ? `${g.id}-${sw.id}` : g.id, sw: sw.id, paths: [pathTo(swNode(sw.id)[0])] }));
    for (const l of LIGHT_LINES) if (l.via) CABLES.push({ group: g.id, id: `${g.id}-${l.id}`, paths: [l.via] });
  } else {
    const targets = SOCKETS.filter(x => x.group === g.id).map(x => nearest([x.x, x.y, zG(x.floor, x.z)])[0]);
    CABLES.push({ group: g.id, id: g.id, paths: [...new Set(targets)].map(pathTo) });
  }
}
for (const c of CABLES) for (const p of c.paths) for (let i = 1; i < p.length; i++) {
  const e = edgeKeyOf(p[i - 1], p[i]);
  if (!EDGE_GROUPS.has(e)) EDGE_GROUPS.set(e, new Set());
  EDGE_GROUPS.get(e).add(c.id);
}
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
  const lenM = g.spare ? 0 : g.lights ? LIGHT_FEEDS.reduce((s, f) => s + f.lenM, 0) + LIGHT_LINES.reduce((s, l) => s + l.lenM, 0)
    : Math.ceil(groupLenCm(g) / 100 * 1.1 + 1);
  // свет: падение напряжения — по самой длинной цепи (питание блока выключателей + световая линия), а не по сумме кабелей
  const duLen = g.lights && LIGHT_LINES.length ? Math.max(...LIGHT_LINES.map(l => (LIGHT_FEEDS.find(f => f.sw === l.sw)?.lenM || 0) + l.lenM)) : lenM;
  const du = lenM ? r2(2 * duLen * amps * RHO / S / supply.voltage * 100) : 0;
  const iz = (wiring.iz || {})[S] || 0;                // допустимый длительный ток кабеля, А
  return { ...g, code, cable: `${wiring.mark || 'кабель'} ${g.cable || '3×2,5'}`, section: S, iz, lenM, du, cos,
    sockets: socks, lightsN: lights.length, duLen, kw, demand, amps, ampsDemand: r1(demand * 1000 / (supply.voltage * cos)), rating,
    outlets: socks.reduce((s, x) => s + nOf(x), 0), spares: socks.reduce((s, x) => s + (x.spare || 0), 0) };
});

export const PHASES = ['L1', 'L2', 'L3'].map(ph => {
  const gs = GROUPS.filter(g => g.phase === ph);
  const kw = r2(gs.reduce((s, g) => s + g.kw, 0)), demand = r2(gs.reduce((s, g) => s + g.demand, 0));
  return { phase: ph, groups: gs.map(g => g.id), kw, demand,
    amps: r1(gs.reduce((s, g) => s + g.ampsDemand, 0)),          // расчётный ток фазы — сумма Iр групп
    ampsMax: r1(gs.reduce((s, g) => s + g.amps, 0)) };            // если включить всё сразу — сумма Iуст групп
});

export const TOTAL = {
  kw: r2(GROUPS.reduce((s, g) => s + g.kw, 0)),
  demand: r2(GROUPS.reduce((s, g) => s + g.demand, 0)),
  limit: supply.phases * supply.kwPerPhase,
  outlets: SOCKETS.reduce((s, x) => s + nOf(x), 0),
  spares: SOCKETS.reduce((s, x) => s + (x.spare || 0), 0),
  boxes: BOXES.length,
  lights: LIGHTS.length,
  lightKw: r2(LIGHTS.reduce((s, l) => s + (l.power || 0), 0) / 1000),
  cableM: GROUPS.reduce((s, g) => s + g.lenM, 0),
  cableBySection: GROUPS.reduce((m, g) => { if (g.lenM) m[g.section] = (m[g.section] || 0) + g.lenM; return m; }, {}),
};
TOTAL.kc = TOTAL.kw ? r2(TOTAL.demand / TOTAL.kw) : 0;
/* гнёзда по строкам спецификации ЭМ: сумма должна равняться TOTAL.outlets (проверяет тест); коробки kind 'box' —
   не гнёзда, в спецификацию идут отдельной строкой по BOXES (TOTAL.boxes) */
const outletsOf = f => SOCKETS.filter(s => !isBox(s) && f(s)).reduce((s, x) => s + nOf(x), 0);
export const OUTLET_SPEC = {
  open: outletsOf(s => !s.ip44 && s.kind !== 'power' && !['counter', 'table', 'outside'].includes(s.mount)),   // обычные открытой установки
  ip44: outletsOf(s => s.ip44),
  power: outletsOf(s => s.kind === 'power'),
  counter: outletsOf(s => s.mount === 'counter'), table: outletsOf(s => s.mount === 'table'), outside: outletsOf(s => s.mount === 'outside'),
};
TOTAL.ampsMaxPhase = Math.max(...PHASES.map(p => p.amps));
export const MAIN_BREAKER = ((panel.input.find(i => i.code === 'QF1') || {}).spec || '').match(/C\d+/)?.[0] || 'C25';

/* ---- кабельный журнал: каждый кабель — откуда, куда, по каким отметкам идёт, длина ----
   Сумма длин строк равна TOTAL.cableM. Отметки — уровни горизонтальных участков трассы по этажам. */
const hzJ = z => `${z >= 0 ? '+' : '−'}${(Math.abs(z) / 100).toFixed(3).replace('.', ',')}`;
function levelsOf(paths){
  const lv = { 1: new Set(), 2: new Set() };
  for (const p of paths) for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i];
    if (Math.abs(a[2] - b[2]) > 1 || Math.hypot(b[0] - a[0], b[1] - a[1]) < 40) continue;
    const fl = a[2] >= H1 - 1 ? 2 : 1; lv[fl].add(Math.round(a[2] - (fl === 2 ? H1 : 0)));
  }
  return [1, 2].filter(f => lv[f].size).map(f => `${f} эт.: ${[...lv[f]].sort((x, y) => x - y).map(hzJ).join('; ')}`).join(' · ') || 'по месту';
}
export const JOURNAL = [];
for (const g of GROUPS) if (!g.spare) {
  const wire = g.cable.replace(/^.*?(\d)/, '$1');             // «3×2,5»
  if (g.lights) {
    for (const f of LIGHT_FEEDS) JOURNAL.push({ id: `${g.id}-${f.sw}`, group: g.id, wire, from: `${PANEL.id}, ${g.code}`, to: `${f.sw} — питание блока выключателей`,
      route: levelsOf([pathTo(f.node)]), lenM: f.lenM });
    for (const l of LIGHT_LINES) JOURNAL.push({ id: `${g.id}-${l.id}`, group: g.id, wire, from: `${l.sw}, клавиша ${l.keyN}`, to: l.lights.join(', '),
      route: l.via ? `${levelsOf([l.via])} — до верха стояка; дальше по стенам и потолку ${l.floor} этажа` : `по стене и потолку ${l.floor} этажа, по месту`, lenM: l.lenM });
  } else {
    const order = g.sockets.map(s => { const k = nearest([s.x, s.y, zG(s.floor, s.z)])[0]; return [s.id, DIST.get(k) ?? 0]; }).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    const c = CABLES.find(x => x.id === g.id);
    JOURNAL.push({ id: g.id, group: g.id, wire, from: `${PANEL.id}, ${g.code}`, to: order.join(' → '), route: levelsOf(c ? c.paths : []), lenM: g.lenM });
  }
}

/* Предупреждения: что проверить проектировщику. Пишутся по-русски для листа. */
const over = PHASES.filter(p => p.kw > supply.kwPerPhase);
export const WARNINGS = [
  ...PHASES.filter(p => p.demand > supply.kwPerPhase).map(p => `Фаза ${p.phase}: оценка одновременной нагрузки ${p.demand} кВт — больше ${supply.kwPerPhase} кВт на фазу`),
  ...(over.length ? [`Если включить всё сразу: ${over.map(p => `${p.phase} — ${String(p.kw).replace('.', ',')} кВт (${String(p.ampsMax).replace('.', ',')} А)`).join(', ')} при ${supply.kwPerPhase} кВт на фазу и главном автомате ${MAIN_BREAKER}. Кофемашина, бойлер и гриль стоят на разных фазах: включать их по очереди помогает только общей мощности (${String(TOTAL.kw).replace('.', ',')} кВт при ${TOTAL.limit} кВт). Фазу разгружает её собственная нагрузка: пока греется нагреватель, остальные потребители той же фазы на полную не включать.`] : []),
  ...GROUPS.filter(g => g.rating && g.amps > g.rating).map(g => `${g.id} ${g.name}: ток ${g.amps} А больше номинала ${g.breaker}`),
  ...SOCKETS.filter(s => s.kind !== 'power' && s.kw / (s.n || 1) * 1000 / supply.voltage > 16).map(s => `${s.id}: нагрузка на гнездо больше 16 А`),
  ...GROUPS.filter(g => g.du > 4).map(g => `${g.id}: падение напряжения ${g.du} % — проверить сечение`),
  ...GROUPS.filter(g => g.rating && g.iz && g.rating > g.iz).map(g => `${g.id}: автомат ${g.breaker} больше допустимого тока кабеля ${g.iz} А`),
];

export { supply, wiring, panelInput, lines };
