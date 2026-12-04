// Проверка размеров: node tests/razmery.test.mjs (из папки помещения или из корня репозитория).
// Печатает всё, что рассчитано из data/razmery.js, и ищет противоречия. Код выхода 1 — есть ошибки.
// Заодно строит все чертежи, чтобы убедиться, что они собираются без ошибок: как на сайте (см) и в режимах листов альбома (мм).
import * as G from '../js/geometry.js';
import { planF1, planF2, sectionA, sectionB, planBar, elevGuest, PAPER, basePlan } from '../js/plans.js';
import * as B from '../js/bar.js';
import { furniture } from '../data/mebel.js';
import { equipment } from '../data/oborudovanie.js';
import * as SH from '../js/sheets.js';
import * as E from '../js/engineering.js';
import { safetyPlan, evacMaket, safetyKeyPlan } from '../js/safety-sheets.js';   // листы СВН, ПС, ПЭ
import { vkAxo } from '../js/vk-schemes.js';                                      // схемы систем ВК
import { panelFront } from '../js/panel-sheet.js';                                // щит ЩР-1: вид спереди

const { D } = G;
let errors = 0, warns = 0;
const ok = (cond, msg) => { if (!cond) { errors++; console.log('ОШИБКА  ' + msg); } };
const warn = (cond, msg) => { if (!cond) { warns++; console.log('внимание ' + msg); } };

console.log('Рассчитано из data/razmery.js:');
const rows = [
  ['1 этаж: площадь с тамбуром, м²', G.m2(G.AREA1)],
  ['1 этаж: пол без лестницы', `${G.cm(G.FREE1.w)} × ${G.cm(G.FREE1.d)} = ${G.m2(G.FREE1.w*G.FREE1.d/1e4)} м²`],
  ['Тамбур', `${G.cm(G.VEST_X1 - G.VEST_X0)} × ${G.VEST_D}`],
  ['Лестница: подъём, см', G.R.toFixed(1)],
  ['Лестница: проступь прямого марша, см', G.D1S.toFixed(1)],
  ['Лестница: проступь верхнего марша, см', G.D2.toFixed(1)],
  ['2 этаж: длина зала', G.cm(G.LEN2)],
  ['2 этаж: перила второго света от левой стены (X)', G.cm(G.RAIL_X)],
  ['2 этаж: стенка склада от левой стены (X)', G.cm(G.STORE_X)],
  ['2 этаж: площадь всего, м²', G.m2(G.AREA2)],
  ['2 этаж: зал без склада, м²', G.m2(G.AREA2 - G.AREA_STORE)],
  ['Второй свет', `${G.cm(G.VOID.w)} × ${G.cm(G.VOID.d)}`],
  ['Проход у склада', `${G.PASSAGE.w} × ${G.PASSAGE.d}`],
  ['Бар: линия оборудования / зазор до правой стены', `${B.BAR_LEN.toFixed(1)} / ${(G.BACK_W - B.BAR_LEN).toFixed(1)}`],
  ['Бар: передняя кромка оборудования у стойки (Y)', G.cm(B.EQ_FRONT)],
  ['Гостевой бар X / Y', `${B.GUEST.x0.toFixed(1)}–${B.GUEST.x1.toFixed(1)} / ${G.cm(B.GUEST.yTop)}–${G.cm(B.GUEST.yBack)}`],
  ['Гостевой бар: проход за витриной / слева у лестницы', `${B.GUEST.vitAisle.toFixed(1)} / ${B.GUEST.passLeft.toFixed(1)}`],
];
for (const [k, v] of rows) console.log(`  ${k.padEnd(48)} ${v}`);
console.log('');

ok(G.VEST_X1 - G.VEST_X0 > 60, 'тамбур уже 60 см: проверьте «от левой стены до тамбура» и «от тамбура до правой стены»');
ok(D.vestibule.doorWidth <= G.VEST_X1 - G.VEST_X0, 'дверь шире тамбура');
ok(G.LOW_L < G.L1, 'стенка лестницы длиннее левой стены');
ok(G.RAIL_X > G.SW + 30, 'перила второго света почти у лестницы: проверьте «от перил до склада» и длину зала');
ok(G.RAIL_X < G.W1, 'перила второго света дальше правой стены 1 этажа: второй свет шире самого 1 этажа');
ok(G.STORE_Y < G.DEPTH2 - 60, 'склад занимает почти всю ширину зала');
ok(D.store.doorFrom + D.store.doorWidth <= D.store.alongFacade, 'дверь склада выходит за склад');
ok(G.STR_N >= 2, 'слишком мало ступеней прямого марша');
warn(G.R >= 15 && G.R <= 19, `подъём ступени ${G.R.toFixed(1)} см — обычно 15–19`);
warn(G.D1S >= 25, `проступь прямого марша ${G.D1S.toFixed(1)} см — обычно не меньше 25`);
warn(G.D2 >= 25, `проступь верхнего марша ${G.D2.toFixed(1)} см — обычно не меньше 25`);
warn(Math.abs(G.L1 - G.R1) <= 5, `левая и правая стены 1 этажа отличаются на ${Math.abs(G.L1 - G.R1)} см`);
warn(Math.abs(G.DEPTH2 - G.DEPTH2_FAR) <= 5, `торцы 2 этажа отличаются на ${Math.abs(G.DEPTH2 - G.DEPTH2_FAR)} см`);
warn(Math.abs(G.AREA1 - 17.2) / 17.2 < 0.1, `площадь 1 этажа ${G.m2(G.AREA1)} м² против 17,2 по объявлению`);
warn(Math.abs(G.AREA2 - 41.2) / 41.2 < 0.1, `площадь 2 этажа ${G.m2(G.AREA2)} м² против 41,2 по объявлению`);

warn(B.BAR_GAP >= 0, `оборудование бара (${B.BAR_LEN.toFixed(1)}) длиннее задней стены (${G.BACK_W}) на ${(-B.BAR_GAP).toFixed(1)} — показано на схеме, решает владелец`);
ok(B.BAR_GAP > -10, 'оборудование бара намного длиннее задней стены — проверьте длины в data/oborudovanie.js');
const GB = B.GUEST;
ok(GB.x0 > 0 && GB.x1 <= G.W1 + 0.01, 'гостевой бар не помещается между стенами');
ok(GB.yTop > G.Y_CUT, 'гостевой бар заходит в кладовку под лестницей');
ok(GB.vit.length < GB.length, 'витрина длиннее всего гостевого бара');
ok(GB.zones.every(z => z.x1 - z.x0 > 0), 'места на столешнице (касса, урна, выдача) не помещаются');
ok(GB.screen.x0 >= GB.x0 && GB.screen.x1 <= GB.vit.x0, 'LED-экран заходит на витрину или за край стойки');
ok(GB.screen.z0 > 0, 'LED-экран ниже пола');
warn(GB.passLeft >= 60, `проход за стойку слева, у лестницы, всего ${GB.passLeft.toFixed(1)} — бариста проходит только боком`);
warn(GB.vitAisle >= 80, `за витриной остаётся ${GB.vitAisle.toFixed(1)} — тесно`);
warn(Math.max(...B.BAR_ITEMS.map(i => i.h)) <= G.U_LOW, 'оборудование бара выше низа верхнего марша');

// мебель и оборудование 2 этажа: внутри зала, не в проёме второго света и лестницы, не друг на друге
const box = f => { const q = (f.rot || 0) % 180 === 0; const w = q ? f.w : f.d, d = q ? f.d : f.w; return { n: f.id + ' ' + f.name, x0: f.x - w/2, x1: f.x + w/2, y0: f.y - d/2, y1: f.y + d/2 }; };
const f2 = [...furniture, ...equipment].filter(f => f.floor === 2 && f.d).map(box);   // настенное (ТВ, неон) — не на полу
for (const b of f2) {
  ok(b.x0 >= 0 && b.x1 <= G.LEN2 && b.y0 >= 0 && b.y1 <= G.back2((b.x0 + b.x1) / 2), `${b.n}: выходит за стены 2 этажа`);
  ok(!(b.x0 < G.RAIL_X && b.y0 < G.FLIGHT_Y), `${b.n}: стоит над вторым светом или лестницей`);
}
for (let i = 0; i < f2.length; i++) for (let j = i + 1; j < f2.length; j++) {
  const a = f2[i], c = f2[j];
  ok(a.x1 <= c.x0 || c.x1 <= a.x0 || a.y1 <= c.y0 || c.y1 <= a.y0, `${a.n} и ${c.n} стоят друг на друге`);
}

// оборудование на столешницах стоит на своей опоре; рабочие столы 1 этажа не налезают на бар и стойку
for (const c of B.TOP_ITEMS) {
  const sp = c.support;
  ok(sp, `${c.id} ${c.name}: не найдено, на чём стоит (${c.on})`);
  if (sp) { const sx0 = sp.x0 ?? sp.x - sp.w/2, sx1 = sp.x1 ?? sp.x + sp.w/2, sy0 = sp.y0 ?? sp.y - sp.d/2, sy1 = sp.y1 ?? sp.y + sp.d/2;
    ok(c.x0 >= sx0 - 1 && c.x1 <= sx1 + 1 && c.y0 >= sy0 - 1 && c.y1 <= sy1 + 1, `${c.id} ${c.name}: свисает со столешницы ${c.on}`); }
}
const busy1 = [...B.BAR_ITEMS.map(i => ({ n: i.id, x0: i.x0, x1: i.x1, y0: i.y0, y1: i.y1 })),
  { n: 'стойка', x0: B.GUEST.x0, x1: B.GUEST.x1, y0: B.GUEST.yTop, y1: B.GUEST.vit.y1 }];
for (const t of B.TABLES1) for (const o of busy1)
  ok(t.x + t.w/2 <= o.x0 || o.x1 <= t.x - t.w/2 || t.y + t.d/2 <= o.y0 || o.y1 <= t.y - t.d/2, `${t.id} налезает на ${o.n}`);
console.log(`Нагрузка 1 этажа: ${B.LOAD1.kw} кВт; 380 В: ${B.LOAD1.v380.join(', ') || 'нет'}; вода ${B.LOAD1.water}, слив ${B.LOAD1.drain}`);

// электрика: щит, фазы, розетки внутри своего этажа
ok(E.TOTAL.demand <= E.TOTAL.limit, `расчётная мощность ${E.TOTAL.demand} кВт больше разрешённой ${E.TOTAL.limit} кВт`);
for (const p of E.PHASES) ok(p.demand <= E.supply.kwPerPhase, `фаза ${p.phase}: ${p.demand} кВт больше ${E.supply.kwPerPhase} кВт`);
for (const g of E.GROUPS) if (g.rating) ok(g.amps <= g.rating, `${g.id}: ток ${g.amps} А больше ${g.breaker}`);
for (const g of E.GROUPS) if (!g.spare) ok(g.lenM > 0 && g.du < 4, `${g.id}: длина ${g.lenM} м, падение ${g.du} %`);
for (const s of E.SOCKETS) {
  ok(E.GROUPS.some(g => g.id === s.group), `${s.id}: нет группы ${s.group}`);
  if (s.mount === 'outside') continue;
  const inVest = s.x >= G.VEST_X0 - 1 && s.x <= G.VEST_X1 + 1 && s.y >= -G.VEST_D - 1 && s.y <= 0;   // тамбур
  const inside = s.floor === 1 ? inVest || s.x >= -1 && s.x <= G.W1 + 1 && s.y >= -1 && s.y <= G.back1(s.x) + 2
                               : s.x >= -1 && s.x <= G.LEN2 + 1 && s.y >= -1 && s.y <= G.back2(s.x) + 2;
  ok(inside, `${s.id}: розетка вне своего этажа (${s.x}, ${s.y})`);
}
for (const l of E.LIGHTS) ok(E.LIGHT_LINES.filter(x => x.lights.includes(l.id)).length === 1, `${l.id}: светильник должен быть ровно в одной световой линии`);
for (const l of E.LIGHT_LINES) ok(E.SWITCHES.some(s => s.id === l.sw) && l.lights.every(id => E.LIGHTS.some(x => x.id === id)), `${l.id}: нет выключателя ${l.sw} или светильника из списка`);
ok(!E.UNROUTED.length, `розетки без пути по трассам кабеля: ${E.UNROUTED.join(', ')}`);
// спецификация и кабельный журнал сходятся с расчётом
ok(Object.values(E.OUTLET_SPEC).reduce((a, b) => a + b, 0) === E.TOTAL.outlets, `гнёзда по строкам спецификации (${JSON.stringify(E.OUTLET_SPEC)}) не дают в сумме ${E.TOTAL.outlets}`);
ok(E.JOURNAL.reduce((a, r) => a + r.lenM, 0) === E.TOTAL.cableM, 'кабельный журнал: сумма длин не равна общей длине кабеля');
for (const p of E.PHASES) ok(Math.abs(p.amps - E.GROUPS.filter(g => g.phase === p.phase).reduce((a, g) => a + g.ampsDemand, 0)) < 0.06, `фаза ${p.phase}: ток не равен сумме токов групп`);
// розетки на одной стене и высоте не накладываются; у правой стены розетка не попадает в объём витрины
const wallKey = q => q.y >= (q.floor === 1 ? G.back1(q.x) : G.DEPTH2) - 6 ? 'back' : q.y <= 6 && q.y >= -1 ? 'front' : q.x <= 6 ? 'left' : q.x >= (q.floor === 1 ? G.W1 : G.LEN2) - 6 ? 'right' : null;
const wallSocks = E.SOCKETS.filter(q => (!q.mount || q.mount === 'wall') && wallKey(q));
for (let i = 0; i < wallSocks.length; i++) for (let j = i + 1; j < wallSocks.length; j++) {
  const a = wallSocks[i], c = wallSocks[j];
  if (a.floor !== c.floor || wallKey(a) !== wallKey(c) || Math.abs(a.z - c.z) > 7) continue;
  const along = q => wallKey(q) === 'back' || wallKey(q) === 'front' ? q.x : q.y;
  ok(Math.abs(along(a) - along(c)) >= ((a.n || 1) + (c.n || 1)) * 3.5 + 2, `${a.id} и ${c.id}: блоки розеток накладываются на стене`);
}
for (const q of E.SOCKETS) if (q.floor === 1 && wallKey(q) === 'right' && q.z < GB.vit.legs + GB.vit.h)
  ok(q.y + (q.n || 1) * 3.5 < GB.vit.y0 || q.y - (q.n || 1) * 3.5 > GB.vit.y1, `${q.id}: розетка за корпусом витрины`);
// кабель у левой стены под нижним маршем не проходит сквозь марш
for (const l of E.lines) if (l.floor === 1) for (const q of l.points) if (q[0] < G.SW && q[1] > G.WIND_Y && q[1] < G.LOW_L)
  ok(q[2] <= G.soffitAt(q[1]) - 5, `трасса «${l.group}»: точка (${q}) выше низа нижнего марша ${G.soffitAt(q[1]).toFixed(0)}`);
console.log(`Электрика: Руст ${E.TOTAL.kw} кВт, Рр ${E.TOTAL.demand} из ${E.TOTAL.limit} кВт; фазы ${E.PHASES.map(p => `${p.phase} ${p.demand}`).join(', ')}; гнёзд ${E.TOTAL.outlets} (запасных ${E.TOTAL.spares}); провода ${E.TOTAL.cableM} м`);

for (const [name, f] of [['план 1 этажа', planF1], ['план 2 этажа', planF2], ['разрез А–А', sectionA], ['разрез Б–Б', sectionB], ['схема бара', planBar], ['гостевой бар спереди', elevGuest],
  ['ЭО 1 этажа', () => SH.elecPlan(1, 'eo')], ['ЭО 2 этажа', () => SH.elecPlan(2, 'eo')], ['ЭМ 1 этажа', () => SH.elecPlan(1, 'em')], ['ЭМ 2 этажа', () => SH.elecPlan(2, 'em')],
  ['однолинейная схема', SH.singleLine], ['ВК 1 этажа', SH.vkPlan1], ['ВК 2 этажа', SH.vkPlan2], ['развёртка бара', SH.barWall],
  ['гостевой бар сверху', SH.gbPlan], ['гостевой бар от бариста', SH.gbBack], ['гостевой бар разрез', SH.gbSection], ['мебель виды', () => SH.furnSheet('seats')], ['стеллаж и столы', () => SH.furnSheet('work')], ['вход и вывеска', SH.facadeSign], ['узел фрамуги', SH.transomNode],
  ['правая стена 1 этажа', SH.wallRight1], ['стена фасада 2 этажа', SH.wall2Front], ['задняя стена 2 этажа', SH.wall2Back], ['левая стена 2 этажа', SH.wall2Left], ['расстановка мебели 2 этажа', SH.furnPlan2],
  // 04.12.2026: новые чертежи — вызов без лишних аргументов
  ['видеонаблюдение 1 этажа', () => safetyPlan(1, 'svn')], ['видеонаблюдение 2 этажа', () => safetyPlan(2, 'svn')],
  ['извещатели 1 этажа', () => safetyPlan(1, 'ps')], ['извещатели 2 этажа', () => safetyPlan(2, 'ps')],
  ['план эвакуации ПЭ1', () => evacMaket('ПЭ1')], ['план эвакуации ПЭ2', () => evacMaket('ПЭ2')],
  ['ключевой план 1 этажа', () => safetyKeyPlan(1)], ['ключевой план 2 этажа', () => safetyKeyPlan(2)],
  ['схема системы В1', () => vkAxo('В1')], ['схемы систем К1, К1Н', () => vkAxo('К')], ['щит ЩР-1 спереди', () => panelFront()],
  ['подоснова 1 этажа', () => basePlan(1)], ['подоснова 2 этажа', () => basePlan(2)]]) {
  try { const svg = f(); ok(svg.startsWith('<svg') && !svg.includes('NaN') && !svg.includes('undefined'), `${name}: в чертеже NaN или undefined`); }
  catch (e) { ok(false, `${name}: не строится — ${e.message}`); }
}

// Чертежи в режимах листов альбома: как их вызывает docs/docs.js (масштаб листа, размеры в мм). Листы целиком — только в браузере.
PAPER.units = 'mm';
for (const [name, f] of [['АР-план 1 этажа', () => planF1({ album: true, scale: 25 })], ['АР-план 2 этажа', () => planF2({ album: true, scale: 40 })],
  ['АР-разрез А–А', () => sectionA({ scale: 50 })], ['АР-разрез Б–Б', () => sectionB({ scale: 50 })], ['ТХ-план бара', () => planBar({ album: true, scale: 20 })],
  ['ЭО 1 этажа, лист', () => SH.elecPlan(1, 'eo', { scale: 25 })], ['ЭО 2 этажа, лист', () => SH.elecPlan(2, 'eo', { scale: 40 })],
  ['ЭМ 1 этажа, лист', () => SH.elecPlan(1, 'em', { scale: 25 })], ['ЭМ 2 этажа, лист', () => SH.elecPlan(2, 'em', { scale: 40 })],
  ['однолинейная схема, лист', SH.singleLine], ['ВК 1 этажа, лист', SH.vkPlan1], ['ВК 2 этажа, лист', SH.vkPlan2],
  ['ТХ-развёртка бара', () => SH.barWall('tx', { scale: 20 })], ['ЭМ-развёртка бара', () => SH.barWall('em', { scale: 20 })],
  ['ЭМ-правая стена 1 этажа', () => SH.wallRight1('em', { scale: 25 })], ['ЭМ-стена фасада 2 этажа', () => SH.wall2Front('em', { scale: 40 })],
  ['ЭМ-задняя стена 2 этажа', () => SH.wall2Back('em', { scale: 40 })], ['ВК-задняя стена 2 этажа', () => SH.wall2Back('vk')],
  ['АИ-левая стена 2 этажа', () => SH.wall2Left('ai', { scale: 25 })], ['АИ-расстановка мебели', () => SH.furnPlan2({ scale: 40 })],
  ['АИ-мебель виды', () => SH.furnSheet('seats', { scale: 25 })], ['АИ-стеллаж и столы', () => SH.furnSheet('work', { scale: 20 })],
  ['гостевой бар сверху, лист', SH.gbPlan], ['гостевой бар разрез, лист', SH.gbSection], ['гостевой бар спереди, лист', elevGuest], ['гостевой бар от бариста, лист', SH.gbBack],
  ['АР-вход и вывеска', () => SH.facadeSign({ scale: 20 })], ['АР-узел фрамуги', () => SH.transomNode({ scale: 10 })],
  ['ВК-фрагмент В1', () => vkAxo('В1', { scale: 25, frag: true })], ['ВК-фрагмент К', () => vkAxo('К', { scale: 20, frag: true })],
  ['СВН 1 этажа, лист', () => safetyPlan(1, 'svn', { scale: 50 })], ['СВН 2 этажа, лист', () => safetyPlan(2, 'svn', { scale: 50 })],
  ['ПС 1 этажа, лист', () => safetyPlan(1, 'ps', { scale: 50, margin: 5 })], ['ПС 2 этажа, лист', () => safetyPlan(2, 'ps', { scale: 50, margin: 5 })],
  ['ПЭ-ключевой план 1 этажа', () => safetyKeyPlan(1, { scale: 100 })], ['ПЭ-ключевой план 2 этажа', () => safetyKeyPlan(2, { scale: 100 })],
  ['ПЭ1, лист', () => evacMaket('ПЭ1')], ['ПЭ2, лист', () => evacMaket('ПЭ2')], ['ЭМ-щит, лист', () => panelFront({ scale: 2.5 })],
  ['ключевой план 1 этажа, экспликация', () => basePlan(1, { scale: 100, roomStyle: 'key', margin: 2 })],
  ['ключевой план 2 этажа, экспликация', () => basePlan(2, { scale: 100, roomStyle: 'key', margin: 2 })]]) {
  try { const svg = f(); ok(svg.startsWith('<svg') && !svg.includes('NaN') && !svg.includes('undefined'), `${name} (альбом, мм): в чертеже NaN или undefined`); }
  catch (e) { ok(false, `${name} (альбом, мм): не строится — ${e.message}`); }
}
PAPER.units = 'cm';

console.log(errors ? `\nОшибок: ${errors}, замечаний: ${warns}` : `\nРазмеры согласованы${warns ? `, замечаний: ${warns}` : ''}. Чертежи строятся.`);
if (errors) process.exit(1);
