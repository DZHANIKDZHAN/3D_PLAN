/* Альбом эскизного проекта: листы A3 с рамкой и основной надписью (форма 3 ГОСТ Р 21.101).
   Все чертежи и таблицы строятся из data/ теми же функциями, что и сайт: правка данных меняет и альбом.
   Листы, комплекты (марки) и их порядок — в массиве SHEETS внизу. */
import { planF1, planF2, sectionA, sectionB, planBar, elevGuest, PAPER, Lc, ROOMS } from '../js/plans.js';
import { elecPlan, singleLine, vkPlan1, vkPlan2, barWall, gbPlan, gbBack, gbSection, furnSheet, facadeSign, transomNode, legendSymbol,
  wallRight1, wall2Front, wall2Back, wall2Left, furnPlan2 } from '../js/sheets.js';
import { BOXES, SOCKETS, LIGHTS, LIGHT_IDS, LIGHT_LINES, lineOfLight, SWITCHES, GROUPS, PHASES, TOTAL, WARNINGS, PANEL, JOURNAL, MAIN_BREAKER, OUTLET_SPEC, CONSUMERS, supply, wiring, lines as ELEC_LINES } from '../js/engineering.js';
import { BAR_ITEMS, GUEST, TABLES1 } from '../js/bar.js';
import { AREA1, AREA2, AREA_STORE, AREA_WC, AREA_HALL1, AREA_BAR1, AREA_STAIR1, m2, H1, W2, D, W1, LEN2, DEPTH2, back1, STORE_X, SW, FLIGHT_Y, LOW_L, Y_CUT, CLOSET_T, RAIL_H } from '../js/geometry.js';
import { barLine, counterTop, equipment } from '../data/oborudovanie.js';
import { furniture, models } from '../data/mebel.js';
import { fixtures, pipes } from '../data/santehnika.js';
import { partitions, newDoors, curtains, finishes } from '../data/otdelka.js';
import { NORMS, NOTES_EM, NOTES_EO, NOTES_VK, QUESTIONS, PROJECT } from './tekst.js';
import { safetyPlan, evacMaket, safetyKeyPlan, cameraRows, detectorRows, orderRows } from '../js/safety-sheets.js';   // листы СВН, ПС, ПЭ
import { NOTES_SVN, NOTES_PS, PS_WARNING, NOTES_PE_MAKE, notesPeWhere, NOTES_PE_LIST } from './tekst.js';
import { cameras as SAFE_CAMS, detectors as SAFE_DETS, extinguishers as SAFE_EXT, evacPlans as SAFE_PE, firstAid as SAFE_AID } from '../data/bezopasnost.js';   // лист согласования (W5)
import * as GEOM from '../js/geometry.js';            // экспликация и ключевые планы (W5): имена через GEOM., чтобы не трогать общий импорт
import * as PLANS from '../js/plans.js';              // basePlan, roomTagS, paperFs для ключевых планов листа {c.rooms}
import { panelFront, panelWireRows, panelDevRows, panelColorRows } from '../js/panel-sheet.js';   // лист {em.panel} (W4)
import { NOTES_PANEL } from './tekst.js';
import { vkAxo, vkRisers, vkInlet, vkOwner, vkOwnerName, vkWhat, vkFlat, vkZ, vkHz } from '../js/vk-schemes.js';   // листы ВК (W2)
import { VK_WARN, VK_HOW_B, VK_HOW_K, VK_NOTES_B, VK_NOTES_K, VK_NOTES_P1, VK_NOTES_P2, VK_NOTES_W2 } from './tekst.js';
import { NOTES_SL } from './tekst.js';                // примечания к однолинейной схеме {em.sl} (W1)
import { ovPlan, ovAxo, ovWall } from '../js/ov-sheets.js';   // листы ОВ (этап 8, 04.12.2026)
import { systems as OV_SYS, ducts as OV_DUCTS, grilles as OV_GR, fans as OV_FANS, valves as OV_VALVES, fittings as OV_FIT,
  outlets as OV_OUT, outsideGrilles as OV_OG } from '../data/ventilyaciya.js';
import { NOTES_OV, OV_HOW, OV_NOTES_AXO, OV_FIND, OV_NOTES_WALL, OV_NOTES_SPEC } from './tekst.js';

PAPER.units = 'mm';     // размеры на листах альбома — в миллиметрах (ГОСТ Р 21.101); сайт остаётся в сантиметрах

const EQ_TV = equipment.find(e => e.kind === 'tv' && e.wall === 'flight') || { z0: 0 };
const EQ_TVQ = equipment.find(e => e.kind === 'tv' && e.floor === 1 && e.wall === 'right') || { z0: 0 };
const EQ_TV2 = equipment.find(e => e.kind === 'tv' && e.floor === 2) || { z0: 0 };
const EQ_NEON = equipment.find(e => e.kind === 'neon') || { z0: 0 };
const OBJ = { code: 'Тверская 19', name: `${PROJECT.object}. ${PROJECT.address}`, stage: 'Э' };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n2 = v => String(Math.round(v * 100) / 100).replace('.', ',');
const hz = z => `${z >= 0 ? '+' : '−'}${(Math.abs(z) / 100).toFixed(3).replace('.', ',')}`;
const plural = (n, one, few, many) => n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;
const SIGN = equipment.find(e => e.kind === 'sign');   // вывеска на фасаде: размер согласован с управой

/* ---------- перекрёстные ссылки на листы ----------
   В текстах листов (docs.js, tekst.js) номер листа не пишется руками, а ставится плейсхолдер {ключ листа}:
   {em.load} → «ЭМ-N», {em.load:full} → «Тверская 19-ЭМ, лист N», лист общей части {c.rooms} → «Тверская 19, л. N».
   Номера берутся из порядка SHEETS, поэтому при перестановке листов ссылки не врут. Неизвестный ключ → «{??ключ}» и ошибка в консоли.
   R() применяется сам в notes(), table(), legend() и в заголовках fig(). */
function ref(key, form = ''){
  const s = SHEETS.find(x => x.key === key);
  if (!s || !s.set) { console.error(`ссылка на неизвестный лист: {${key}}`); return `{??${key}}`; }
  if (form === 'full') return `${s.code}, лист ${s.no}`;
  return s.set === OBJ.code ? `${OBJ.code}, л. ${s.no}` : `${s.set}-${s.no}`;
}
/* пункты норм, ещё не сверенные по полному тексту (раздел F задания), на листах — без номера пункта: документ называется,
   пункт — нет. Смысл данных не меняется; когда normy.md отметит документ «сверено», убрать его отсюда. */
const NO_CLAUSE = /(СП 48[46](?:\.1311500\.2020)?|ГОСТ 34698-2020|ГОСТ 32397-2020|СП 30\.13330\.2020|ГОСТ 21\.602-2016|ППР),?\s*(пп?\.\s*\d+(?:\.\d+)*(?:(?:,\s*|\s+и\s+)\d+(?:\.\d+)+)*(?:,\s*табл\.\s*\d+(?:,\s*поз\.\s*\d+)?)?)/g;
/* пункты, сверенные 04.12.2026 (поправки к разделу F задания; список — в normy.md): остаются с номером, если все номера пункта
   до «табл.» есть в списке. Пункт, которого в списке нет, срезается до названия документа — и у СП 30, и у ГОСТ 32397. */
const VERIFIED_CL = [
  [/^СП 486/, ['4.1', '4.4', '4.10']],
  [/^СП 484/, ['6.5.1', '6.6.9', '6.6.12', '6.6.26', '6.6.32', '6.6.35', '6.6.36', '6.6.37', '6.6.38', '6.6.39', '6.6.40', '6.6.41', '6.6.42']],
  [/^ГОСТ 34698/, ['3.7', '3.13', '4.1.2', '4.2.1.6', '4.2.1.8']],
  [/^ППР/, ['5', '16', '54', '60', '397', '400', '406', '407', '409']],
  // СП 30.13330.2020 (изм. 1–5): пункты, сверенные 04.12.2026 для листов ВК (W2)
  [/^СП 30/, ['8.12', '8.13', '8.14', '8.15', '11.5', '16.2', '17.3', '18.7', '18.8', '18.9', '18.10', '18.11', '18.12', '18.26', '18.32', '20.2', '20.7', '20.9', '20.11']],
  // ГОСТ 32397-2020: пункты, сверенные 04.12.2026 для щита ЩР-1 (листы ЭМ)
  // ГОСТ 21.602-2016: пункты, прочитанные 05.12.2026 для листов ОВ (полный текст — kontur-extern.ru, ред. от 25.11.2016)
  [/^ГОСТ 21\.602/, ['4.3', '4.5', '6.1.3', '6.1.9', '6.2.1', '6.2.2', '6.2.8']],
  [/^ГОСТ 32397/, ['6.2.14', '6.2.17', '6.2.19', '6.2.25', '6.3.7', '6.3.10', '6.3.12', '6.3.13', '6.4.1', '6.4.6', '6.4.9', '6.6.7', '6.6.9', '6.6.10', '6.7.1', '6.7.5', '6.7.7']],
];
const verifiedCl = (doc, cl) => {
  const v = VERIFIED_CL.find(([re]) => re.test(doc)), n = cl.replace(/,?\s*табл\..*$/, '').match(/\d+(?:\.\d+)*/g) || [];
  return !!v && n.length > 0 && n.every(x => v[1].includes(x));
};
const noClause = s => s.replace(NO_CLAUSE, (all, doc, cl) => verifiedCl(doc, cl) ? all : doc);
const R = str => noClause(String(str ?? '').replace(/\{([a-z]+\.[A-Za-z0-9]+)(:full)?\}/g, (_, k, f) => ref(k, f ? 'full' : '')));

/* ---------- блоки листа (мм от левого верхнего угла рабочего поля 385 × 277) ---------- */
const SCALES = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200];
const nfmt = v => String(v).replace('.', ',');
let CUR = '';                 // код текущего листа — для предупреждений в консоли
/* Чертёж на листе. scale — знаменатель масштаба N («М 1:N»), один и тот же N передаётся функции чертежа и сюда.
   units: 'cm' — viewBox в сантиметрах модели (на бумаге vw·10/N мм); 'mm' — viewBox в миллиметрах изделия или макета
   (vw/N мм: щит 1:2,5, макет плана эвакуации 1:2); 'fit' — вписать в рамку без масштаба (схемы). Старое cm:false = units:'fit'.
   Без scale масштаб подбирается, как раньше, но с предупреждением; если чертёж в масштабе не помещается в w × h — предупреждение. */
function fig(svg, { x, y, w, h, title, scale, units, cm = true } = {}){
  units ||= cm === false ? 'fit' : 'cm';
  const m = svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/);
  const head = title ? 8 : 0, k = units === 'mm' ? 1 : 10;
  let N = scale, W = w, H = h - head;
  if (!m) console.warn(`${CUR}: у чертежа «${title || ''}» нет viewBox`);
  else if (units === 'fit') { const vw = +m[3], vh = +m[4], s = Math.min(w / vw, (h - head) / vh); W = vw * s; H = vh * s; N = 0; }
  else {
    const vw = +m[3], vh = +m[4];
    if (!N) { N = SCALES.find(s => vw * k / s <= w && vh * k / s <= h - head) || 200; console.warn(`${CUR}: чертёж «${title || ''}» без масштаба — подобран М 1:${N}`); }
    W = vw * k / N; H = vh * k / N;
    if (W > w + 0.5 || H > h - head + 0.5) console.warn(`${CUR}: чертёж «${title || ''}» в М 1:${nfmt(N)} — ${W.toFixed(0)} × ${H.toFixed(0)} мм, рамка ${w} × ${h - head} мм: не помещается`);
  }
  const t = title ? `<div class="ftitle">${esc(R(title))}${N ? ` <span>М 1:${nfmt(N)}</span>` : ''}</div>` : '';
  return `<div class="blk fig" style="left:${x}mm;top:${y}mm;width:${w}mm">${t}${svg.replace('<svg ', `<svg style="width:${W.toFixed(1)}mm;height:${H.toFixed(1)}mm" `)}</div>`;
}
const blk = (x, y, w, html, cls = '') => `<div class="blk ${cls}" style="left:${x}mm;top:${y}mm;width:${w}mm">${html}</div>`;
function table(head, rows, widths, cls = ''){
  const cg = widths ? `<colgroup>${widths.map(w => `<col style="width:${w}mm">`).join('')}</colgroup>` : '';
  return `<table class="tb ${cls}">${cg}<thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${
    rows.map(r => r.sub ? `<tr class="sub"><td colspan="${head.length}">${esc(R(r.sub))}</td></tr>` : `<tr>${r.map(c => `<td>${esc(R(c))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
const notes = (title, items, start = 1) => `<h4>${esc(R(title))}</h4><ol class="nt" start="${start}">${items.map(i => `<li>${esc(R(i))}</li>`).join('')}</ol>`;

/* ---------- условные обозначения: у каждого листа свои, только то, что на нём есть ----------
   legend(['sock', 'cable', ['tv', 'Телевизор-меню на раме']]) — ключ знака legendSymbol() из js/sheets.js;
   текст — из LEG или свой (вторым элементом пары, или в extra: { ключ: 'текст' }). */
const LEG = {
  sock: 'Розетка 2P+PE открытой установки', sockW: 'Розетка 2P+PE, IP44', sockP: 'Розетка силовая 32 А, IP44',
  sockB: 'Блок розеток в мебели, в столешнице, на раме телевизоров, на тумбе киоска', sockOut: 'Коробка уличная IP65 для питания вывески',
  switch: 'Выключатель открытой установки; чёрточки — число клавиш (рисуется не больше трёх, точное число — в подписи)',
  panel: 'Щит распределительный', cable: 'Кабель группы открыто на изоляторах', cableL: 'Сеть освещения гр.10 (трасса — по месту)',
  drop: 'Опуск и подъём проводки', ceiling: 'Светильник светодиодный; подвес и высота — в подписи', edison: 'Лампа Эдисона в подвесном патроне',
  strip: 'Светильник линейный светодиодный', track: 'Трековый светильник: шинопровод со спотами (дополнительный знак)',
  cove: 'Лента светодиодная в профиле (дополнительный знак)', tv: 'Телевизор; LED-дисплей во фрамуге — тот же знак с подписью',
  pB: 'В1 — водопровод хозяйственно-питьевой', pK: 'К1 — канализация бытовая самотёчная', pKn: 'К1Н — канализация бытовая напорная от насосной установки',
  riser: 'Вертикальная труба между этажами: опуск В1, подъём К1Н', pump: 'Насосная установка (сололифт)', filt: 'Фильтр для воды',
  wallNew: 'Новая стена', dashed: 'Штриховой контур: демонтаж, балка, граница ската, предмет над головой или перед стеной',
  curt: 'Шторы', sec: 'Линия разреза', est: 'Размер со знаком ≈ (на экране — оранжевый) — оценка, уточнить по месту',
  cam: 'Камера видеонаблюдения Wi-Fi (дополнительный знак): линза — в сторону обзора',
  camSector: 'Сектор обзора камеры — условно (угол по объективу, длина сектора условная)',
  det: 'Извещатель пожарный дымовой точечный (ГОСТ 28130-89, табл. 4, п. 4.11); буква «А» — автономный: батарея и сирена в корпусе, без проводов (дополнение к знаку, пп. 1.2, 1.5)', beam: 'Балка перекрытия (над головой)',
  room: 'Номер помещения — по листу {c.rooms}', ctx: 'Оборудование и мебель — тонкий серый контур для ориентации', wallBg: 'Стены — подложка',
  wallAr: 'Стены существующие', outletB: 'Точка подключения воды В1', outletK: 'Точка подключения слива К1',
  lvl: 'Отметка, м, от ±0,000 = чистый пол 1 этажа', slope: 'Уклон трубы, i', dem: 'Демонтируемая часть стены',
  above: 'Элемент над плоскостью разреза (край перекрытия 2 этажа)', bundle: 'Кабели групп на общем участке — одна линия, номера групп — у линии',
  pePlan: 'План эвакуации на стене', ext: 'Огнетушитель', aid: 'Аптечка',
};
function legend(keys, extra = {}){
  const rows = keys.map(k => Array.isArray(k) ? k : [k, extra[k] ?? LEG[k]]).filter(([k, t]) => {
    if (t == null) console.error(`${CUR}: нет текста условного обозначения «${k}»`);
    return t != null;
  });
  return `<h3>Условные обозначения</h3><table class="tb lgd">${rows.map(([k, t]) => `<tr><td class="sym">${legendSymbol(k)}</td><td>${esc(R(t))}</td></tr>`).join('')}</table>`;
}

/* ---------- кому какие листы (таблица «Выдача комплектов» и поле to у листов) ---------- */
const TRADES = {
  build: 'Строителям и отделочникам', furn: 'Мебельщикам', elec: 'Электрикам', plumb: 'Сантехникам',
  equip: 'Поставщику оборудования и бариста', cctv: 'Монтажнику видеонаблюдения',
  fire: 'Пожарная безопасность: извещатели, огнетушители, планы эвакуации', sign: 'Изготовителю вывески и неона',
  vent: 'Вентиляция (монтажник)',
};
const SET_NAMES = {
  'АР': 'Архитектурные решения (обмеры, перепланировка)', 'ТХ': 'Технологические решения (бар)', 'АИ': 'Интерьеры и мебель',
  'ЭО': 'Электрическое освещение', 'ЭМ': 'Силовое электрооборудование', 'ВК': 'Водопровод и канализация',
  'ОВ': 'Отопление, вентиляция и кондиционирование (в эскизе — вытяжная система ОВ В1)',
  'СВН': 'Система видеонаблюдения', 'ПС': 'Автономные пожарные извещатели (не система пожарной сигнализации)', 'ПЭ': 'Планы эвакуации',
};
const EXTRA_SETS = ['СВН', 'ПЭ'];      // дополнительные марки (ГОСТ Р 21.101-2026, табл. В.1, прим. 1); ПС — основная марка

/* ---------- основная надпись, форма 3: 185 × 55 мм ---------- */
function stamp(sh){
  const L = (x1, y1, x2, y2, b) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${b ? 'b' : 't'}"/>`;
  const T = (x, y, s, f, a = 'middle', cls = '') => `<text x="${x}" y="${y}" font-size="${f}" text-anchor="${a}" class="${cls}">${esc(s)}</text>`;
  let o = `<svg class="stamp" viewBox="0 0 185 55" style="width:185mm;height:55mm">`;
  o += `<rect x="0" y="0" width="185" height="55" class="b fillw"/>`;
  for (let i = 1; i < 11; i++) o += L(0, i * 5, 65, i * 5, i === 6 || i === 5);
  for (const x of [10, 20, 30, 40]) o += L(x, 0, x, 30, true);
  for (const x of [55, 65]) o += L(x, 0, x, 55, true);
  o += L(20, 30, 20, 55, true) + L(40, 30, 40, 55, true);
  ['Изм.', 'Кол.уч', 'Лист', '№ док.', 'Подп.', 'Дата'].forEach((s, i) => { o += T([5, 15, 25, 35, 47.5, 60][i], 28.6, s, 2.3); });
  ['Разраб.', 'Пров.', '', 'Н. контр.', 'Утв.'].forEach((s, i) => { o += T(1.2, 33.6 + i * 5, s, 2.5, 'start'); });
  o += L(65, 15, 185, 15, true) + L(65, 25, 185, 25, true) + L(65, 40, 185, 40, true);
  o += L(135, 25, 135, 55, true) + L(150, 25, 150, 40, true) + L(165, 25, 165, 40, true) + L(135, 30, 185, 30, false);
  o += T(125, 10, sh.code, 5.2, 'middle', 'bold');
  o += T(125, 19, PROJECT.object, 3.2, 'middle', 'bold') + T(125, 23.2, PROJECT.address, 2.7);
  o += T(160, 48.6, PROJECT.tenant, 3);
  [[0, PROJECT.author], [4, PROJECT.approver]].forEach(([i, nm]) => { o += T(21, 33.6 + i * 5, nm, 2.5, 'start') + T(60, 33.6 + i * 5, PROJECT.date, 2.2); });
  const tl = wrap(sh.title, 30).slice(0, 4), ty = 47.5 - (tl.length - 1) * 2.1;
  tl.forEach((s, i) => { o += T(100, ty + i * 4.2, s, 3.2); });
  o += T(142.5, 28.6, 'Стадия', 2.3) + T(157.5, 28.6, 'Лист', 2.3) + T(175, 28.6, 'Листов', 2.3);
  o += T(142.5, 36.5, OBJ.stage, 3.6) + T(157.5, 36.5, sh.no, 3.6) + T(175, 36.5, sh.first ? sh.total : '', 3.6);
  return o + '</svg>';
}
function wrap(str, n){ const out = []; let c = ''; for (const w of String(str).split(' ')) { if (c && (c + ' ' + w).length > n) { out.push(c); c = w; } else c = c ? c + ' ' + w : w; } if (c) out.push(c); return out; }
function sideStrip(){
  const T = (x, y, s) => `<text x="${x}" y="${y}" font-size="2.3" text-anchor="middle" transform="rotate(-90 ${x} ${y})">${s}</text>`;
  let o = `<svg class="strip" viewBox="0 0 12 85" style="width:12mm;height:85mm"><rect x="0" y="0" width="12" height="85" class="b fillw"/>`;
  o += `<line x1="5" y1="0" x2="5" y2="85" class="b"/><line x1="0" y1="25" x2="12" y2="25" class="b"/><line x1="0" y1="60" x2="12" y2="60" class="b"/>`;
  o += T(3.3, 12.5, 'Взам. инв. №') + T(3.3, 42.5, 'Подп. и дата') + T(3.3, 72.5, 'Инв. № подл.');
  return o + '</svg>';
}
const DISCLAIMER = 'Эскизный документ для обсуждения. Не является проектной или рабочей документацией. Для производства работ нужен проект проектной организации.';

/* ---------- таблицы из данных ---------- */
const grpOf = id => GROUPS.find(g => g.id === id);
/* привязка розетки: на какой стене и сколько от угла, мм (по координатам из data/elektrika.js) */
function tieOf(s){
  const m = { counter: 'в гостевом баре, под кассой', table: 'в столешнице большого стола', rail: 'на тумбе киоска', flight: 'на раме ТВ-меню', outside: 'на фасаде, за вывеской' }[s.mount];
  if (m) return m;
  const backY = s.floor === 1 ? back1(s.x) : DEPTH2, farX = s.floor === 1 ? W1 : LEN2, r = v => String(Math.round(v * 10));
  if (s.y < -6) return `тамбур, правый откос, ${r(-s.y)} от зала`;
  if (s.y >= backY - 6) return `задняя стена, ${r(s.x)} от левой`;
  if (s.y <= 6) return `стена фасада, ${r(s.x)} от левой${s.floor === 2 && s.x > STORE_X ? ' (склад)' : ''}`;
  if (s.x <= 6) return `левая стена, ${r(s.y)} от фасада`;
  if (s.x >= farX - 6) return `${s.floor === 1 ? 'правая' : 'дальняя'} стена, ${r(s.y)} от фасада`;
  return 'по месту';
}
function socketRows(floor){
  // kind 'box' — коробка подключения (клеммная), не розетка: гнёзд нет (js/engineering.js, BOXES)
  return SOCKETS.filter(s => s.floor === floor).map(s => [s.id, s.kind === 'box' ? 'коробка' : `${s.n || 1}${s.spare ? ` (${s.spare} зап.)` : ''}${s.usb ? ` + ${s.usb} USB` : ''}`, hz(s.z),
    s.kind === 'box' ? '—' : s.kind === 'power' ? '32 А, IP44' : s.ip44 ? 'IP44' : s.mount === 'outside' ? 'IP65' : 'IP20', s.group, tieOf(s), s.for || s.users.join(', '), n2(s.kw)]);
}
/* световые линии: какая клавиша что включает */
function lineRows(){
  return LIGHT_LINES.map(l => [l.id, `${l.sw}, кл. ${l.keyN}`, l.name, l.lights.join(', '), l.power, `${l.floor} эт.`, l.lenM]);
}
/* ---------- W1 (листы ЭО и ЭМ, 04.12.2026): ведомость светильников, легенды и подписи планов ---------- */
/* светильники и выключатели этажа: длина линейных — в мм в наименовании; отметка — от чистого пола своего этажа */
function lightRowsW1(floor){
  const r = LIGHTS.filter(l => l.floor === floor).map(l => {
    const L = l.kind === 'cove' ? l.x1 - l.x0 : l.len;
    return [l.id, `${l.name}${L ? `, L = ${Math.round(L * 10)} мм` : ''}`, '1', String(l.power), l.mount === 'soffit' ? 'по низу марша' : l.z ? hz(l.z) : 'потолок', lineOfLight(l.id), l.note || ''];
  });
  return r.concat(SWITCHES.filter(s => s.floor === floor).map(s => [s.id, `${s.name}, ${s.keys} ${plural(s.keys, 'клавиша', 'клавиши', 'клавиш')}`, '1', '—', hz(s.z),
    LIGHT_LINES.filter(l => l.sw === s.id).map(l => l.id).join(', '), [s.spec, s.note].filter(Boolean).join('; ')]));
}
/* знаки светильников, которые есть на этаже (для легенды) */
const lightLegend = floor => [...new Set(LIGHTS.filter(l => l.floor === floor).map(l => l.kind))].filter(k => ['ceiling', 'edison', 'strip', 'track', 'cove'].includes(k));
/* знаки розеток, которые есть на этаже; коробки подключения (kind 'box') — своим знаком boxP */
function sockLegend(floor){
  const all = SOCKETS.filter(s => s.floor === floor), S = all.filter(s => s.kind !== 'box'), k = [];
  if (S.some(s => (!s.mount || s.mount === 'wall') && !s.ip44 && s.kind !== 'power')) k.push('sock');
  if (S.some(s => (!s.mount || s.mount === 'wall') && s.ip44 && s.kind !== 'power')) k.push('sockW');
  if (S.some(s => s.kind === 'power')) k.push('sockP');
  if (S.some(s => s.mount && s.mount !== 'wall' && s.mount !== 'outside')) k.push('sockB');
  if (S.some(s => s.mount === 'outside')) k.push('sockOut');
  if (all.some(s => s.kind === 'box')) k.push('boxP');
  return k;
}
const LEG_W1 = {
  cableG: 'Кабели групп открыто на изоляторах. Общий участок — одной линией, номера групп — у линии; засечка — открытая прокладка; отметка у номеров — участок не на основной высоте трассы',
  cableL: 'Сеть освещения одной линией (трасса — по месту): «гр.10» — питание блока выключателей от щита, «С1»… — световые линии от клавиш',
  drop: 'Подъём кабелей на 2 этаж (стрелка вверх) и приход с 1 этажа',
  sockE: 'Розетка на развёртке — вид спереди',
  sockEW: 'Розетка IP44 или силовая 32 А на развёртке (тип — в ведомости {em.list})',
  boxP: 'Коробка подключения (клеммная), не розетка — гнёзд нет; подпись «№ коробка»',
  boxE: 'Коробка подключения (клеммная) на развёртке, не розетка — гнёзд нет',
  lvlE: 'Отметка, м, от чистого пола своего этажа',
};
const legW1 = keys => legend(keys.map(k => LEG_W1[k] ? [k === 'lvlE' ? 'lvl' : k, LEG_W1[k]] : k));
/* расшифровка подписей — на примере первой подходящей точки из данных */
const EX_S = SOCKETS.find(s => (s.n || 1) > 1 && (!s.mount || s.mount === 'wall')) || SOCKETS[0];
const EX_L = LIGHTS.find(l => l.z && !l.len && l.kind !== 'cove') || LIGHTS[0], EX_SW = SWITCHES[0];
const SOCK_TAGS = [`${EX_S.id}·${EX_S.n || 1} — номер розетки и число гнёзд; «+USB» — с USB-разъёмами.`,
  `${EX_S.group} · ${hz(EX_S.z)} — группа щита ${PANEL.id} и высота центра розетки от чистого пола своего этажа, м; IP44 — влагозащищённая, 32 А — силовая, IP65 — уличная коробка.`,
  'Третья строка — где стоит розетка, если не на стене: в мебели, в столешнице, на раме ТВ, на тумбе киоска.'];
const LIGHT_TAGS = [`${EX_L.id} · ${lineOfLight(EX_L.id)} — номер светильника и световая линия (клавиша блока выключателей).`,
  `${EX_L.power} Вт · ${hz(EX_L.z)} — мощность и высота светильника от чистого пола своего этажа, м; «потолок» — на потолке, «по низу марша» — на нижней поверхности марша.`,
  ...(EX_SW ? [`${EX_SW.id} · ${EX_SW.keys} кл. / ${hz(EX_SW.z)} · ${(ids => ids.length > 2 ? `${ids[0]}–${ids.at(-1)}` : ids.join(', '))(LIGHT_LINES.filter(l => l.sw === EX_SW.id).map(l => l.id))} — блок выключателей: число клавиш, высота, какие линии включает.`] : [])];
function loadRows(){
  const raw = [];
  for (const s of SOCKETS) {
    const items = (s.src || []).map(id => CONSUMERS.find(i => i.id === id) || { id, name: s.users[0], power: s.kw });
    for (const it of items) raw.push({ id: it.id === 'витрина' ? (GUEST.vit.id || '—') : it.id, name: it.name + (it.model ? ` ${it.model}` : ''), kw: it.power ?? 0, group: s.group, sock: s.id, note: it.note ? it.note.split(';')[0] : '' });
    if (s.load) raw.push({ id: '—', name: `${s.for || 'розетки'} (резерв нагрузки)`, kw: s.load, group: s.group, sock: s.id, note: 'оценка' });
  }
  // одинаковые потребители подряд (камеры, телевизоры-меню, киоски) — одной строкой с количеством: таблица помещается над штампом
  const grp = [];
  for (const r of raw) { const g = grp.at(-1); if (g && r.id !== '—' && g[0].id !== '—' && g[0].name === r.name && g[0].kw === r.kw && g[0].group === r.group) g.push(r); else grp.push([r]); }
  const span = l => l.length > 2 ? `${l[0]}–${l.at(-1)}` : l.join(', ');
  const rows = grp.map(g => {
    if (g.length === 1) return [g[0].id, g[0].name, n2(g[0].kw), '~230 В, 1ф', g[0].group, g[0].sock, g[0].note];
    const cam = SAFE_CAMS.some(c => c.id === g[0].id), notes = [...new Set(g.map(r => r.note).filter(Boolean))];
    return [span(g.map(r => r.id)), `${g[0].name}, ${g.length} шт.`, n2(g.reduce((a, r) => a + r.kw, 0)), '~230 В, 1ф', g[0].group, span([...new Set(g.map(r => r.sock))]),
      cam ? `по ${n2(g[0].kw)} кВт; Wi-Fi, питание через адаптер 12 В; места — лист {svn.plan}` : notes[0] || ''];
  });
  rows.push(['—', `Освещение: ${TOTAL.lights} светильников`, n2(TOTAL.lightKw), '~230 В, 1ф', 'гр.10', LIGHT_IDS, 'оценка по типовым светильникам']);
  return rows;
}
const len3 = pts => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0);

function specEM(){
  const g = GROUPS.filter(x => !x.spare);
  const cnt = f => GROUPS.filter(f).length;
  const sock = f => SOCKETS.filter(f).reduce((s, x) => s + (x.n || 1), 0);
  const kinds = {};
  for (const l of LIGHTS) { const k = `${l.name}${l.ip44 ? ', IP44' : ''}|${l.power}`; kinds[k] = (kinds[k] || 0) + 1; }
  const lineM = id => { const l = ELEC_LINES.find(x => x.group === id); return l ? len3(l.points) / 100 : 0; };
  const pipeM = Math.ceil(lineM('Р9') + lineM('Р25') + 2 + 1);         // защита кабеля: к блоку Р9, к киоску 2 этажа, стояк на площадке до +2,000 от неё (2 м) и обход стояков В1/К1Н в углу (≈1 м)
  const meter = PANEL.input.find(i => i.code === 'PI1');
  const cove = LIGHTS.filter(l => l.kind === 'cove').reduce((s, l) => s + (l.x1 - l.x0) / 100, 0);
  const cab = TOTAL.cableBySection;
  const ins = Math.ceil(TOTAL.cableM / 0.45 * 1.1);
  const mods = 3 + 4 + GROUPS.filter(x => /диф/.test(x.rcd)).reduce((a, x) => a + (x.modules || 2), 0) + cnt(x => !/диф/.test(x.rcd)) + 2;   // QF1, FV1, АВДТ по 2 модуля (компактный — x.modules), KT1
  const narrow = x => /диф/.test(x.rcd) && x.modules === 1;                 // компактный дифавтомат в 1 модуль (гр.15, оценка)
  let p = 0; const P = () => String(++p);
  return [
    { sub: 'Щит ЩР-1 и аппараты' },
    [P(), `Щит распределительный навесной, металлический, IP31, не менее ${Math.ceil(mods * 1.2 / 12) * 12} модулей, с шинами N и PE (шина PE — главная заземляющая шина)`, 'ЩР-1; ГОСТ IEC 61439-3-2015', 'шт.', '1', `занято ${mods} модулей без счётчика, запас 20 %; место щита — см. вопросы`],
    ...(meter ? [[P(), `${meter.name}, ${meter.spec}`, meter.code, 'шт.', '1', `${meter.note}; в щите или отдельно — по месту учёта`]] : []),
    [P(), 'Главный автоматический выключатель 3P, C25 А, 6 кА', 'QF1; ГОСТ IEC 60898-1-2020', 'шт.', '1', 'номинал — по техусловиям'],
    [P(), 'Устройство защиты от импульсных перенапряжений классов I+II+III, 3P+N', 'FV1; ГОСТ IEC 61643-11-2013', 'шт.', '1', 'СП 6.13130.2025, п. 7.25'],
    ...[20, 16, 10].map(a => [P(), `Автоматический выключатель дифференциального тока (дифавтомат) 1P+N, C${a} А, 30 мА, тип A, 6 кА`, 'QFD; ГОСТ IEC 61009-1-2020', 'шт.', String(cnt(x => /диф/.test(x.rcd) && x.rating === a && !narrow(x))), a === 10 ? 'в т. ч. освещение — СП 256.1325800.2016, п. 10.13' : a === 16 ? 'в т. ч. резерв гр.13' : '']).filter(r => r[4] !== '0'),
    ...[...new Set(GROUPS.filter(narrow).map(x => x.rating))].map(a => [P(), `Дифавтомат 1P+N компактный, шириной 1 модуль, C${a} А, 30 мА, тип A`, `${GROUPS.filter(x => narrow(x) && x.rating === a).map(x => x.code).join(', ')}; ГОСТ IEC 61009-1-2020`, 'шт.', String(cnt(x => narrow(x) && x.rating === a)), `${GROUPS.filter(x => narrow(x) && x.rating === a).map(x => x.id).join(', ')}; ширина — оценка, сверить с паспортом`]),
    ...(cnt(x => !/диф/.test(x.rcd) && !x.spare) ? [[P(), 'Выключатель автоматический 1P, C10 А, 6 кА', 'QF; ГОСТ IEC 60898-1-2020', 'шт.', String(cnt(x => !/диф/.test(x.rcd) && !x.spare)), '']] : []),
    [P(), 'Реле времени астрономическое на DIN-рейку — линия гр.12', 'KT1', 'шт.', '1', 'вывеска и LED-дисплей над дверью'],
    { sub: 'Розетки и выключатели (открытая установка)' },
    [P(), 'Розетка 2P+PE 16 А, открытой установки', 'ГОСТ 30988.1-2020', 'гнёзд', String(OUTLET_SPEC.open), 'блоки по 1–4 гнезда; Р10 — на раме телевизоров'],
    [P(), 'Розетка 2P+PE 16 А, IP44, открытой установки', 'ГОСТ 30988.1-2020', 'гнёзд', String(OUTLET_SPEC.ip44), 'у мойки, ринзера, рабочих столов и под мойкой'],
    [P(), 'Розетка 2P+PE 32 А, IP44 (промышленная) или клеммная коробка', 'ГОСТ IEC 60309-2-2016', 'шт.', String(SOCKETS.filter(s => s.kind === 'power').length), 'кофемашина, по паспорту'],
    [P(), `Блок розеток 2P+PE 16 А в мебель, ${OUTLET_SPEC.counter} гнёзд`, 'Р9', 'шт.', '1', 'в гостевом баре под кассой'],
    [P(), 'Блок встраиваемый в столешницу: 2 розетки 2P+PE + 2 USB', 'Р24', 'шт.', '1', 'большой стол'],
    [P(), 'Коробка уличная IP65 для подключения вывески', 'Р17', 'шт.', '1', ''],
    ...(TOTAL.boxes ? [[P(), 'Коробка подключения (клеммная) открытой установки, с клеммными зажимами', BOXES.map(b => b.id).join(', '), 'шт.', String(TOTAL.boxes), BOXES.map(b => b.for || '').filter(Boolean).join('; ')]] : []),
    ...SWITCHES.map(sw => [P(), `${sw.name} ${sw.id}: ${sw.spec}`, sw.id, 'компл.', '1', `${sw.keys} ${plural(sw.keys, 'клавиша', 'клавиши', 'клавиш')}; ${sw.note}`]),
    { sub: 'Проводка' },
    ...Object.entries(cab).map(([s, m]) => [P(), `Ретро-кабель медный в общей оплётке 3×${String(s).replace('.', ',')} мм² (L, N, PE), исполнение нг(А)-HF`, 'ГОСТ 31565-2012', 'м', String(m), 'длина — оценка по трассам +10 %; ПУЭ 7.1.39']),
    [P(), 'Изолятор керамический (ролик) или скоба для открытой прокладки кабеля', '—', 'шт.', String(ins), 'шаг — в проекте (СП 76.13330.2016, п. 6.3.3)'],
    [P(), 'Коробка распаечная накладная с клеммными зажимами', '—', 'шт.', String(SOCKETS.length + SWITCHES.length + 6), 'оценка'],
    [P(), 'Кабель медный 3×2,5 мм² для наружной прокладки — участок гр.12 к вывеске', '—', 'м', '2', 'тип — по проекту; в трубе с заделкой'],
    [P(), 'Труба изоляционная негорючая для прохода через стену и перекрытие, с заделкой', '—', 'компл.', '5', 'ПУЭ 2.1.58; проходы: на 2 этаж (площадка), стена склада — гр.9 и питание БВ2, стена санузла — линия С8, фасадная стена к вывеске'],
    [P(), 'Труба стальная тонкостенная или короб для защиты кабеля у пола и на путях гостей', '—', 'м', String(pipeM), 'к блоку Р9 под кассой, к киоску 2 этажа по низу перил, на площадке лестницы до +2,000 от площадки и у стояков В1/К1Н в левом заднем углу (+2,000, ближе 250 мм к трубам — ПУЭ 2.1.56); длина — оценка'],
    [P(), 'Проводник уравнивания потенциалов медный, жёлто-зелёный, 6 мм² и 4 мм²', '—', 'компл.', '1', 'основное и дополнительное уравнивание'],
    { sub: 'Светильники' },
    ...Object.entries(kinds).filter(([k]) => !/Подсветка/.test(k)).map(([k, c]) => { const [nm, pw] = k.split('|'); return [P(), `${nm}, ${pw} Вт`, '—', 'шт.', String(c), nm.includes('Эдисона') ? 'патрон, шнур, лампа LED-филамент' : nm.includes('IP44') ? 'санузел' : '']; }),
    [P(), 'Лента светодиодная оранжевая в алюминиевом профиле, 10 Вт/м, с блоком питания', 'Л14, Л15', 'м', n2(cove), 'по верху длинных стен 2 этажа'],
  ];
}
function specVK(){
  const by = {};
  for (const p of pipes) { const k = `${p.sys}|${p.d}`; by[k] = (by[k] || 0) + len3(p.points) / 100; }
  const nm = { 'В1': 'Труба водопровода холодной воды', 'К1': 'Труба канализации самотёчной', 'К1Н': 'Труба напорной канализации от насосной установки' };
  let p = 0; const P = () => String(++p);
  /* W2: строки ниже — из данных: привязки стояков и зазор до кабельного стояка (elektrika, группа «стояк…»), длина короба
     (над площадкой и маршем — W1, опуск — от верха стояков до мойки, с шагом 0,5 м), гильзы — по трубам, пересекающим стену П1,
     воронки — по приборам со сливом drain:true (СП 30.13330.2020, п. 18.12) */
  const ris = vkRisers(), rc = ELEC_LINES.find(l => /стояк/.test(l.group))?.points[0];
  const cab = rc && ris.length ? Math.min(...ris.map(r => Math.hypot(r.x - rc[0], r.y - rc[1]))) : null;
  const hole = ris.map(r => `${r.id} Ø${r.d} — ${mmS(r.x)} мм от левой стены и ${mmS(back1(r.x) - r.y)} мм от задней`).join('; ');
  const sink = BAR_ITEMS.find(i => i.sink), top = ris.length ? Math.max(...ris.map(r => r.zTop)) : H1;
  const boxM = Math.ceil((W1 + top - (sink?.h || 0)) / 50) / 2;
  const p1 = partitions.find(q => q.floor === 2);
  const thru = p1 ? pipes.filter(q => q.floor === 2 && q.points.some((a, i) => i > 0 && (a[0] - p1.x) * (q.points[i - 1][0] - p1.x) < 0)) : [];
  const gap = [...new Set(pipes.filter(q => q.floor === 1 && q.sys === 'К1').map(q => vkOwner(1, q.points[0][0], q.points[0][1])).filter(o => o && o.drain === true))];
  return [
    ...fixtures.filter(f => f.type !== 'riser').map(f => [P(), f.name, f.id, 'шт.', '1', f.note || '']),
    ...Object.entries(by).map(([k, m]) => { const [s, d] = k.split('|'); return [P(), `${nm[s]} ${s}, Ø${d}`, s, 'м', String(Math.ceil(m * 1.15)), 'длина — оценка +15 %']; }),
    [P(), `Отверстие в площадке лестницы для ${ris.map(r => r.id).join(' и ')}, с гильзами и заделкой`, '—', 'шт.', '1',
      `${hole}${cab !== null ? `; кабельный стояк — отдельно, ≈${mmS(cab)} мм от труб` : ''}; согласовать (СП 30.13330.2020, пп. 11.5, 18.10)`],
    [P(), `Короб съёмный из негорючих материалов для ${ris.map(r => r.sys).join(' и ')}: над площадкой и верхним маршем, с опуском до мойки; люки у ревизий и арматуры`, '—', 'м', n2(boxM), 'длина — оценка; марш не сужать (СП 30.13330.2020, п. 18.9)'],
    ...(thru.length ? [[P(), `Гильзы для прохода ${thru.map(q => `${q.sys} Ø${q.d}`).join(' и ')} через новую стену ${p1.id}, с заделкой`, '—', 'шт.', String(thru.length), `${p1.room || ''} (СП 30.13330.2020, п. 11.5)`]] : []),
    ...(gap.length ? [[P(), 'Воронка приёмная с сифоном для слива оборудования, разрыв струи не менее 20 мм от верха воронки', '—', 'шт.', String(gap.length), `по одной у ${gap.map(o => o.id).join(', ')} (СП 30.13330.2020, п. 18.12)`]] : []),
    [P(), `Смеситель и сифон мойки бара ${sink?.id || ''}`, '—', 'компл.', '1', 'в комплекте стола не подтверждены — уточнить'],
    [P(), 'Фасонные части, крепления, запорная арматура на вводе и на ответвлениях', '—', 'компл.', '1', 'по проекту ВК; на схемах не показаны'],
  ];
}
/* W2: точки подключения приборов обоих этажей (лист {vk.spec}): отводы В1 — верх отвода (ось), сливы К1 — лоток начала,
   выход НС — ось К1Н. Привязки, мм, от внутренних граней: 1 этаж — от левой стены, 2 этаж — от дальней; и от задней стены. */
function vkConnRows(){
  const rows = [], pump = fixtures.find(f => f.type === 'pump');
  const tie = (floor, x, y) => `${floor === 2 ? `${mmS(LEN2 - x)} от дальней` : `${mmS(x)} от левой`}, ${mmS((floor === 2 ? GEOM.back2 : back1)(x) - y)} от задней`;
  const add = (floor, q, pt, who) => rows.push([String(floor), who, `${q.sys} Ø${q.d}`, tie(floor, pt[0], pt[1]), vkHz(vkZ(q, pt))]);
  const whoOf = (floor, q, pt) => { const o = vkOwner(floor, pt[0], pt[1]); return o ? `${o.id} ${vkOwnerName(o)}` : vkWhat(q); };
  for (const floor of [2, 1]) {
    for (const q of pipes) if (q.floor === floor && q.sys === 'В1' && vkFlat(q)) add(floor, q, q.points.at(-1), whoOf(floor, q, q.points.at(-1)));
    for (const q of pipes) if (q.floor === floor && q.sys === 'К1') add(floor, q, q.points[0], whoOf(floor, q, q.points[0]));
    if (pump) for (const q of pipes) if (q.floor === floor && q.sys === 'К1Н' && pump.floor === floor
      && Math.abs(q.points[0][0] - pump.x) <= pump.w / 2 + 1 && Math.abs(q.points[0][1] - pump.y) <= pump.d / 2 + 1) add(floor, q, q.points[0], `${pump.id} ${vkOwnerName(pump)}, выход`);
  }
  const inl = vkInlet();
  if (inl) rows.push([String(inl.f.floor), `${inl.f.id} — ${inl.f.name.toLowerCase()} (сущ.)`, 'В1, К1', `≈${tie(inl.f.floor, inl.f.x, inl.f.y)}`, '—']);
  return rows;
}
/* W2: тексты знаков листов ВК, которых нет в LEG */
const VK_LEG = { vkExist: 'Существующий ввод и стояки здания — тонкой линией (ГОСТ 21.601-2011, п. 6.2.3)', vkFrag: 'Граница фрагмента — фрагмент показан крупнее на этом листе' };
const VK_CTX = 'Площадка и ступени верхнего марша, оборудование бара — тонкий серый контур для ориентации';
/* W5: размеры в текстах листов АР, ТХ, АИ — в миллиметрах (данные в см); общие примечания к разрезам АР-3, АР-4 */
const mmS = v => String(Math.round(v * 10));
/* LED-дисплей во фрамуге (О25, kind 'transom'): число модулей, модуль, раскладка и габарит — из data/oborudovanie.js (листы {ar.entry}, {ar.visual}) */
const LED_TR = equipment.find(e => e.kind === 'transom');
const modW = n => `${n} ${plural(n, 'модуль', 'модуля', 'модулей')}`;
const ledText = () => { const e = LED_TR; if (!e?.module) return null;
  return { mods: `${modW(e.cols * e.rows)} ${mmS(e.module.w)} × ${mmS(e.module.h)} мм`, cols: e.cols, rows: e.rows,
    size: `${mmS(e.module.w * e.cols)} × ${mmS(e.module.h * e.rows)} мм`, less: e.cols > 1 ? `${modW(e.cols - 1)} в длину (${mmS(e.module.w * (e.cols - 1))} мм)` : '' }; };
const SEC_NOTES = () => ['Размеры — в миллиметрах; отметки — в метрах от ±0,000 = чистый пол 1 этажа.',
  'Высоты — по обмерам владельца 27.11 и 02.12.2026; со знаком ≈ — оценка, уточнить по месту.', 'Линии разрезов — на листе {ar.p2}.',
  `Номера помещений — по листу {c.rooms}.`];
function specTX(){
  let p = 0; const P = () => String(++p);
  const desc = it => [it.power ? `${n2(it.power)} кВт` : '', (it.water || it.sink) ? 'вода' : '', (it.drain || it.sink) ? 'слив' : ''].filter(Boolean).join(', ');
  // C-16: внутри подгруппы — по номеру позиции (О1, О2, … О10), а не по порядку в данных; размеры — в мм
  const no = r => +String(r[0]).replace(/\D/g, '') || 1e9, byNo = rows => rows.sort((a, b) => no(a) - no(b));
  return [
    { sub: 'Линия бара у задней стены' },
    ...byNo(BAR_ITEMS.map(it => [it.id, `${it.name}, ${mmS(it.length)}×${mmS(it.depth)}×${mmS(it.h)} мм`, it.model || '', 'шт.', '1', desc(it)])),
    { sub: 'Оборудование на столешницах' },
    ...byNo(counterTop.map(it => [it.id, it.name, it.model || '', 'шт.', '1', desc(it)])),
    { sub: 'Гостевой бар, вход, залы и склад' },
    ...byNo([[GUEST.vit.id || '—', `Витрина кондитерская встраиваемая, ≈${mmS(GUEST.vit.length)}×${mmS(GUEST.vit.depth)}×≈${mmS(GUEST.vit.legs + GUEST.vit.h)} мм (длина уточняется)`, GUEST.vit.model, 'шт.', '1', `${n2(GUEST.vit.power || 0.5)} кВт`],
      ...equipment.map(e => [e.id, e.name, e.model || '', 'шт.', '1', desc(e)])]),
  ];
}
function specAI(){
  const cnt = {}, ids = {};
  for (const f of furniture) {
    const k = f.type === 'table' ? `${f.name} ${mmS(f.w)}×${mmS(f.d)}${f.h ? `, h ${f.hEst ? '≈' : ''}${mmS(f.h)}` : ''} мм` : f.type === 'shelf' ? `Стеллаж, глубина ${mmS(f.w)} мм, h ≈${mmS(f.h || 200)} мм` : `${f.name}`;
    const key = `${k}|${f.model || ''}|${f.floor}`;
    cnt[key] = (cnt[key] || 0) + (f.type === 'shelf' ? f.d / 100 : 1);
    (ids[key] ||= []).push(f.id);
  }
  let p = 0; const P = () => String(++p);
  return [
    [P(), `Гостевой бар ${mmS(GUEST.length)}×${mmS(GUEST.top.depth)}, h ≈${mmS(GUEST.height)} мм (габарит стойки): металлокаркас, лицевой лист графит/сталь; столешница под чёрный мрамор ≈${mmS(GUEST.vit.x0 - GUEST.x0)}×${mmS(GUEST.top.depth)}×≈${mmS(GUEST.top.thickness)} мм; ниша под витрину ≈${mmS(GUEST.vit.length)}×${mmS(GUEST.vit.depth)} мм (длина уточняется)`, 'по чертежам листа {ai.guest}', 'шт.', '1', 'изготовление на заказ; высота и толщина столешницы — оценка'],
    ...Object.entries(cnt).map(([k, c]) => { const [nm, model, fl] = k.split('|'); return [P(), `${nm} (${fl} этаж)`, model, nm.startsWith('Стеллаж') ? 'м' : 'шт.', n2(c), `поз. ${ids[k].join(', ')}${/≈/.test(nm) ? '; высота — оценка' : ''}`]; }),
    [P(), 'Подушка в круглое окно, чтобы сидеть на окне', 'по размеру окна', 'шт.', '1', 'после замера окна'],
    ...curtains.map(c => [P(), `Шторы от пола до потолка, ${c.note}`, c.id, 'компл.', '1', 'по стене склада со стороны зала']),
  ];
}

/* ---------- комплект ОВ (этап 8, 04.12.2026): спецификация, расходы по решёткам, участки воздуховода ----------
   Всё — из data/ventilyaciya.js; позиции — те же, что на планах {ov.plan} и схеме {ov.axo}. Длины — по оси трассы +10 %.
   Отвод — каждая внутренняя точка участка, где трасса поворачивает больше чем на 5°. Гильзы — по участкам, пересекающим стену П1. */
const ovAbs = (fl, q) => [q[0], q[1], q[2] + (fl === 2 ? H1 : 0)];
const ovLen = d => len3(d.points);
/* список обозначений: подряд идущие номера (3 и больше) — диапазоном, как sheetRanges(): «ВР1, ВР4–ВР6», «В1.2–В1.5, В1.7, В1.8» */
function ovIdsS(l){
  const p = l.map(id => { const m = String(id).match(/^(.*?)(\d+)$/); return m ? { id, pre: m[1], n: +m[2] } : { id, pre: id, n: NaN }; }), out = [];
  for (let i = 0; i < p.length; i++) {
    let j = i; while (j + 1 < p.length && p[j + 1].pre === p[i].pre && p[j + 1].n === p[j].n + 1) j++;
    out.push(j - i >= 2 ? `${p[i].id}–${p[j].id}` : p.slice(i, j + 1).map(q => q.id).join(', ')); i = j;
  }
  return out.join(', ');
}
const OV_ROLE = { branch: 'ветка', trunk: 'общий участок', riser: 'стояк', outlet: 'отвод в отверстие' };
function ovWhere(d){
  const wc = OV_GR.find(g => /санузел/.test(g.place || '') && g.floor === d.floor && g.x === d.points[0][0] && g.y === d.points[0][1]);
  if (wc) return `ветка санузла: от ${wc.id} по потолку, сквозь стену ${partitions.find(p => p.floor === 2)?.id || ''}, вдоль стены склада к фасаду`;
  if (d.role === 'riser') return 'стояк в углу второго света над входом, с 1 этажа на 2 этаж';
  if (d.role === 'outlet') { const o = OV_OUT.find(q => q.floor === d.floor && Math.abs(q.x - d.points.at(-1)[0]) < 1); return `отвод от тройника в отверстие ${o?.id || ''}`; }
  if (d.floor === 1) return `ветка бара: от ${ovIdsS(OV_GR.filter(g => g.floor === 1).map(g => g.id))} под маршем, над ТВ-меню, к стояку`;
  // вентилятор — на этом участке, только если его центр лежит на отрезке участка (по x, y и по высоте), а не в общей точке тройника
  const onSeg = (f, a, b) => [0, 1].every(k => Math.abs(f[k] - a[k]) < 1 && Math.abs(f[k] - b[k]) < 1) && Math.min(a[2], b[2]) <= f[2] && f[2] <= Math.max(a[2], b[2]);
  const fan = OV_FANS.find(f => f.floor === d.floor && d.points.some((q, i) => i && onSeg([f.x, f.y, f.z], d.points[i - 1], q)));
  if (fan) return `спуск у отверстий: вентилятор ${fan.id}, клапан ${OV_VALVES.find(v => Math.abs(v.x - fan.x) < 1 && Math.abs(v.y - fan.y) < 1)?.id || ''}`;
  if (d.role === 'trunk') return 'по стене с круглым окном под потолком';
  return 'от стояка у перил к тройнику';
}
const ovZ = d => { const z = d.points.map(q => q[2]), a = Math.max(...z), b = Math.min(...z), f = v => `${d.floor === 1 && v >= H1 ? hz(v - H1) + ' (2 эт.)' : hz(v)}`;
  return a - b < .5 ? f(a) : `${f(a)} … ${f(b)}`; };
function ovSectionRows(){
  return OV_DUCTS.map(d => { const r = OV_ROLE[d.role] || d.role, w = ovWhere(d);
    return [d.id, String(d.d), String(d.flow), `${w.startsWith(r.split(' ')[0]) ? '' : r + ', '}${d.floor} эт.; ${w}`, ovZ(d), n2(Math.round(ovLen(d)) / 100)]; });
}
function ovGrilleRows(){
  const r = OV_GR.map(g => [g.id, `${g.floor} эт.`, g.place || '', g.size, `${hz(g.z)}${g.face === 'up' ? ', вверх' : ''}`, String(g.flow)]);
  r.push(['Итого', '', '', '', '', String(OV_GR.reduce((a, g) => a + g.flow, 0))]);
  return r;
}
function specOV(){
  let p = 0; const P = () => String(++p);
  const bySize = {}; for (const g of OV_GR) (bySize[g.size] ||= []).push(g);
  const byD = {}; for (const d of OV_DUCTS) { (byD[d.d] ||= { m: 0, ids: [] }).m += ovLen(d) / 100; byD[d.d].ids.push(d.id); }
  const bends = {};
  for (const d of OV_DUCTS) for (let i = 1; i < d.points.length - 1; i++) {
    const a = ovAbs(d.floor, d.points[i - 1]), b = ovAbs(d.floor, d.points[i]), c = ovAbs(d.floor, d.points[i + 1]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
    const cos = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v) || 1);
    if (cos < Math.cos(5 * Math.PI / 180)) bends[d.d] = (bends[d.d] || 0) + 1;
  }
  const fit = {}; for (const f of OV_FIT) { const k = `${f.type}|${(f.note || '').split(':')[0]}`; fit[k] = (fit[k] || 0) + 1; }
  const FIT_NAME = { tee: 'Тройник', split: 'Тройник «штаны»', reducer: 'Переход' };
  const p1 = partitions.find(q => q.floor === 2);
  const thru = p1 ? OV_DUCTS.filter(d => d.floor === 2 && d.points.some((a, i) => i > 0 && (a[0] - p1.x) * (d.points[i - 1][0] - p1.x) < 0)) : [];
  return [
    { sub: 'Оборудование' },
    ...OV_FANS.map(f => [P(), `${f.name}; ≈${f.flow} м³/ч, ≈${n2(f.power)} кВт, ~${f.voltage} В — оценка`, f.id, 'шт.', '1', `питание — коробка ${f.socket}, ${f.group} щита ${PANEL.id}; ${(f.note || '').split(';')[0]}`]),
    ...OV_VALVES.map(v => [P(), v.name, v.id, 'шт.', '1', (v.note || '').split(':')[0]]),
    ...OV_FANS.map(f => [P(), `Вставка гибкая виброизолирующая Ø${f.d}`, `к ${f.id}`, 'шт.', '2', 'по паспорту вентилятора']),
    { sub: 'Решётки' },
    ...Object.entries(bySize).map(([sz, l]) => [P(), `Решётка вытяжная ${sz} мм с регулятором расхода, для круглого воздуховода`, ovIdsS(l.map(g => g.id)), 'шт.', String(l.length), `расход, м³/ч: ${l.map(g => `${g.id} — ${g.flow}`).join(', ')}; оценка`]),
    [P(), 'Решётка наружная с жалюзи на отверстие в фасаде, по Ø отверстия', OV_OG.map(g => g.id).join(', '), 'шт.', String(OV_OG.length), 'на отверстиях Отв1, Отв2; вид и цвет — согласовать'],
    { sub: 'Воздуховоды и фасонные части' },
    ...Object.entries(byD).map(([d, v]) => [P(), `Воздуховод круглый из оцинкованной стали Ø${d}`, ovIdsS(v.ids), 'м', n2(Math.ceil(v.m * 1.1 * 2) / 2), 'длина — оценка +10 %; окраска — в цвет потолка (вопрос владельцу)']),
    ...Object.entries(bends).map(([d, c]) => [P(), `Отвод круглый Ø${d}, угол — по месту`, '—', 'шт.', String(c), 'оценка по трассе']),
    ...Object.entries(fit).map(([k, c]) => { const [t, nm] = k.split('|'); return [P(), t === 'reducer' ? nm.charAt(0).toUpperCase() + nm.slice(1) : `${FIT_NAME[t] || t}: ${nm}`, '—', 'шт.', String(c), t === 'reducer' && /отверст/.test(nm) ? 'Ø отверстия — замерить' : '']; }),
    ...(thru.length ? [[P(), `Гильза для прохода воздуховода ${thru.map(d => `Ø${d.d}`).join(', ')} через стену ${p1.id}, с заделкой негорючим материалом`, '—', 'шт.', String(thru.length), p1.room || '']] : []),
    [P(), 'Крепления: хомуты с резиновой вставкой, шпильки, кронштейны вентилятора к стене', '—', 'компл.', '1', 'по месту'],
    [P(), 'Герметизация стыков воздуховодов; заделка зазора в отверстиях фасада', '—', 'компл.', '1', 'по месту'],
  ];
}
/* знаки листов ОВ (js/ov-sheets.js, legendSymbol в js/sheets.js) */
const OV_LEG = {
  ovDuct: 'Воздуховод круглый в масштабе; подпись — участок, Ø, мм, отметка оси, расход, м³/ч',
  ovDuctS: 'Воздуховод на схеме — одна толстая основная линия',
  ovRiser: 'Вертикальный участок воздуховода (стояк, подъём, спуск)',
  ovGrille: 'Решётка вытяжная ВР; размер, мм, отметка, расход, м³/ч',
  ovGrilleS: 'Решётка вытяжная; стрелка — вход воздуха',
  ovFan: 'Вентилятор канальный ВВ1',
  ovValve: 'Клапан обратный КО',
  ovOut: 'Выход в существующее отверстие в фасаде и наружная решётка НР; стрелка — выброс',
  ovHole: 'Существующее отверстие: место и Ø — оценка, найти и замерить',
  ovFlow: 'Направление движения воздуха',
  ovZone: 'Автономный извещатель ИП (лист {ps.plan}) и зона 1 м без решёток (СП 484.1311500.2020, п. 6.6.32)',
};

/* ---------- листы ---------- */
const W = 385, Hh = 277, TB = 222;          // рабочее поле и верх зоны основной надписи
/* Запись листа: set — марка комплекта (null — титул), key — ключ для ссылок {key}, title — наименование (как в штампе),
   scale — строка для графы «Масштаб» ведомости ('1:25', '1:20; 1:10', 'без масштаба'; нет — «—»), s.N — первое N из неё,
   to — кому выдаётся: 'all' (общие листы — всем) или массив ключей TRADES (+ 'landlord'), body(s) — содержимое листа. */
const WIP = () => blk(0, 0, 385, '<p class="wip">в работе</p>');
/* ---------- листы безопасности СВН-1, ПС-1, ПЭ-1…ПЭ-3 (раскладка — разделы D1–D4 задания; чертежи — js/safety-sheets.js) ---------- */
function svnSheet(s){
  const gid = SOCKETS.find(x => (x.src || []).some(id => /^ВН/.test(id)))?.group || '';
  return fig(safetyPlan(2, 'svn', { scale: s.N }), { x: 0, y: 0, w: 275, h: 140, title: 'Видеонаблюдение 2 этажа', scale: s.N }) +
    fig(safetyPlan(1, 'svn', { scale: s.N }), { x: 281, y: 0, w: 104, h: 150, title: 'Видеонаблюдение 1 этажа', scale: s.N }) +
    blk(0, 146, 85, legend([['cam', 'Камера Wi-Fi (дополнительный знак); линза — в сторону обзора'], ['camSector', 'Сектор обзора — условно'], 'sock',
      ['cable', `Кабель ${gid} открыто на изоляторах`], 'panel', 'beam', 'room'])) +
    blk(91, 146, 294, `<h3>Камеры видеонаблюдения</h3>${table(['Поз.', 'Этаж, помещение', 'Место установки', 'Отметка, м', 'Что видно', 'Направление, наклон', 'Питание', 'Примечание'],
      cameraRows(), [11, 24, 82, 16, 55, 30, 44, 32], 'tight f25')}`) +
    blk(0, 222, 195, notes('Указания', NOTES_SVN), 'notes small');
}
/* ПС-1: планы с полем 5 мм (привязки внутри помещений), чтобы под ними поместились «внимание», таблица и указания */
function psSheet(s){
  return fig(safetyPlan(2, 'ps', { scale: s.N, margin: 5 }), { x: 0, y: 0, w: 256, h: 122, title: 'Извещатели 2 этажа', scale: s.N }) +
    fig(safetyPlan(1, 'ps', { scale: s.N, margin: 5 }), { x: 292, y: 0, w: 93, h: 135, title: 'Извещатели 1 этажа', scale: s.N }) +
    blk(0, 124, 286, `<div class="warnbox">${esc(R(PS_WARNING))}</div>`) +
    blk(0, 147, 286, table(['Поз.', 'Этаж, помещение, место', 'Установка', 'Отметка места, м', 'Привязка, мм', 'Примечание'],
      detectorRows(), [11, 48, 32, 17, 46, 132], 'tight f25')) +
    blk(292, 138, 93, legend(['det', 'beam', 'room'])) +
    blk(0, 214, 195, notes('Указания', NOTES_PS), 'notes small');
}
/* ПЭ-1, ПЭ-2: макет 600 × 400 мм в М 1:2 и указания; в тексте плана — короткий адрес (для звонка 101/112) */
function peSheet(id, s){
  const o = { object: PROJECT.object, address: PROJECT.address.replace(/^г\.\s*Москва,\s*/, '').replace(/,\s*нежилое.*$/, ''), code: OBJ.code };
  return fig(evacMaket(id, o), { x: 0, y: 0, w: 300, h: 209, units: 'mm', scale: s.N, title: 'Макет: уменьшено в 2 раза, печатать 600 × 400 мм' }) +
    blk(306, 0, 79, notes('Как изготовить', NOTES_PE_MAKE), 'notes small') +
    blk(0, 213, 195, notes('Где повесить', notesPeWhere(id)), 'notes small');
}
function peListSheet(s){
  return fig(safetyKeyPlan(1, { scale: s.N }), { x: 0, y: 0, w: 80, h: 82, title: '1 этаж', scale: s.N }) +
    fig(safetyKeyPlan(2, { scale: s.N }), { x: 86, y: 0, w: 140, h: 82, title: '2 этаж', scale: s.N }) +
    blk(232, 0, 153, legend(['pePlan', 'ext', 'aid', ['exitSign', 'Знак E22 «Указатель выхода» над дверью выхода'], 'room'])) +
    blk(0, 88, 385, `<h3>Что напечатать и установить</h3>${table(['№', 'Изделие', 'Размер, мм', 'Требования', 'Место установки', 'Отметка, м', 'Кол.', 'Примечание'],
      orderRows(), [8, 72, 24, 86, 105, 20, 12, 58], 'tight f25')}`) +
    blk(0, 210, 195, notes('Указания', NOTES_PE_LIST), 'notes small');
}
const SHEETS = [
  { set: null, key: 'title', title: 'Титульный лист', body: s => `
    <div class="title-page">
      <p class="tp-org">${esc(PROJECT.tenant)}</p>
      <p class="tp-obj">${esc(PROJECT.object)}</p>
      <p class="tp-addr">${esc(PROJECT.address)}</p>
      <h1>Эскизный проект</h1>
      <p class="tp-sub">Перепланировка, оборудование и мебель, электроснабжение и освещение, водоснабжение и канализация, вытяжная вентиляция, видеонаблюдение, автономные пожарные извещатели, планы эвакуации</p>
      <p class="tp-code">${OBJ.code}</p>
      <p class="tp-lease">к ${esc(PROJECT.leaseDat)}</p>
      <div class="tp-sign">
        <div><b>СОГЛАСОВАНО</b><br>Арендодатель: ${esc(PROJECT.landlord)}<br>Генеральный директор<br><span class="ln s"></span> / <span class="ln m"></span> /<br>«___» ____________ 20___ г.&nbsp;&nbsp; М. П.</div>
        <div><b>УТВЕРЖДАЮ</b><br>Арендатор: ${esc(PROJECT.tenant)}<br>Генеральный директор<br><span class="ln s"></span> / ${esc(PROJECT.approverFull)} /<br>«___» ____________ 20___ г.&nbsp;&nbsp; М. П.</div>
      </div>
      <p class="tp-disc">${esc(DISCLAIMER)}</p>
      <p class="tp-year">2026</p>
    </div>` },
  { set: OBJ.code, key: 'c.data', title: 'Общие данные', to: 'all', body: s =>
      blk(0, 0, 200, `<h3>Ведомость листов</h3>${table(['Обозначение', 'Лист', 'Наименование', 'Масштаб'], SHEET_LIST(), [34, 10, 126, 30], 'tight f25')
        .replace('<table ', '<table style="line-height:1.12" ')}<p class="lstnote">Все листы — формат А3.</p>`) +
      blk(206, 0, 179, `<h3>Ведомость основных комплектов</h3>${table(['Обозначение', 'Наименование', 'Примечание'], SET_ROWS(), [34, 85, 60], 'tight f25')}` +
        `<h3 style="margin-top:5mm">Выдача комплектов</h3>${table(['Кому', 'Листы'], ISSUE_ROWS(), [62, 117], 'tight f25')}`) },
  { set: OBJ.code, key: 'c.notes', title: 'Общие указания. Ведомость ссылочных документов', to: 'all', body: s =>
      blk(0, 0, 195, `<h3>Ведомость ссылочных документов</h3>${table(['Обозначение', 'Наименование'], NORMS.map(n => [n[0], n[1]]), [52, 143], 'f22')}`) +
      blk(206, 0, 179, notes('Общие указания', [
        'Альбом — эскизный проект для обсуждения с собственником помещения и подрядчиками. Для производства работ нужен проект проектной организации (электроснабжение, водопровод и канализация, вентиляция, при необходимости — перепланировка).',
        `Размеры на чертежах — в миллиметрах. Отметки и высоты установки — в метрах от чистого пола своего этажа (+1,100); на разрезах, схемах ВК и схеме ОВ — от ±0,000 = чистый пол 1 этажа, пол 2 этажа — ${hz(H1)}. Размер со знаком ≈ (на экране — оранжевый) — оценка, уточняется по месту.`,
        'Оси: X — вдоль фасада слева направо (от входа лицом внутрь), Y — вглубь от фасада.',
        'Оборудование, мощности и подключения — по данным владельца и карточкам производителей. Перед монтажом сверить с паспортами.',
        'На листах каждого раздела показано только то, что нужно этому разделу. Стены, лестница и оборудование других разделов — тонкой серой подложкой без подписей. Условные обозначения — на каждом листе, только для показанного на нём.',
        `Номера помещений ${ROOMS[0].n}–${ROOMS.at(-1).n} — по листу {c.rooms}.`,
        'Чертежи построены по одной модели с 3D: https://dzhanikdzhan.github.io/3D_PLAN/Пушкинская/',
        'Шрифты листов — экранные (IBM Plex), для эскиза.',
        'Подписи и графы «Пров.», «Н. контр.» основной надписи заполняются от руки.',
      ]) + notes('Исходные данные', [
        `Обмеры владельца от 27.11.2026 и 02.12.2026, разметка и решения владельца 02–03.12.2026; решения владельца 04.12.2026 (видеонаблюдение, вентиляция ${OV_SYS[0]?.mark || 'ОВ В1'}).`,
        `Места отверстий в фасаде ${OV_OUT.map(o => o.id).join(', ')} — по фото фасада (оценка), замерить.`,
        `Площадь: 1 этаж ${m2(AREA1)} м², 2 этаж ${m2(AREA2)} м² (склад ${m2(AREA_STORE)} м²). Высота 1 этажа до пола 2 этажа ${H1} см, стены 2 этажа ${W2} см.`,
        `Электроснабжение: ${supply.phases} фазы × ${supply.kwPerPhase} кВт = ${TOTAL.limit} кВт, ~${supply.voltage}/400 В.`,
        `Ввод воды и канализации — на 2 этаже у торцевой стены (положение по фото).`,
        `Отделка: цвет стен — ${finishes.find(f => f.surface === 'steny')?.note}, цвет потолка — ${finishes.find(f => f.surface === 'potolok')?.note}.`,
      ]), 'notes') },
  /* c.rooms — временно: экспликация и перепланировка перенесены сюда с «Общих указаний»; ключевые планы и ведомость отделки — по D7 задания */
  { set: OBJ.code, key: 'c.rooms', title: 'Экспликация помещений. Ведомость отделки. Ключевые планы', scale: '1:100', to: 'all', body: s => {
      const p1 = partitions[0], rows = [];
      const note = r => r.floor === 1 && r.short === 'зал' ? `${Lc(W1 - SW, 0)} × ${Lc(FLIGHT_Y, 0)} мм, до края верхнего марша`
        : r.floor === 1 && r.short === 'бар' ? 'оборудование у задней стены' : r.floor === 1 && r.short === 'лестница' ? 'под маршем — рабочие столы'
        : r.floor === 2 && r.short === 'зал' ? 'без второго света и лестницы' : p1 && r.short === p1.room ? `за новой стеной ${p1.id}, ${p1.entry}; в осях стен` : '';
      for (const f of [1, 2]) {
        for (const r of ROOMS.filter(x => x.floor === f)) rows.push([String(r.n), r.name, m2(r.area), note(r)]);
        rows.push(['', `Итого ${f} этаж`, m2(f === 1 ? AREA1 : AREA2), f === 2 ? 'номера помещений — на планах {ar.p1}, {ar.p2}' : '']);
      }
      // D7: ведомость отделки — строка на помещение; отделка зоны помещения, иначе 'all'; нет записи — «не выбран» оранжевым
      const NONE = 'не выбран — решает владелец';
      const fin = (r, surf) => { const f = finishes.find(x => x.surface === surf && r.zone && x.zone === r.zone) || finishes.find(x => x.surface === surf && x.zone === 'all');
        return f ? [f.material, f.note].filter(Boolean).join(', ') : NONE; };
      const finRows = ROOMS.map(r => [String(r.n), fin(r, 'potolok'), fin(r, 'steny'), fin(r, 'pol'), `${r.short}, ${r.floor} этаж`]);
      const keyPlan = f => PLANS.basePlan(f, { scale: 100, roomStyle: 'key', margin: 2, title: `Ключевой план ${f} этажа` });
      return fig(keyPlan(1), { x: 0, y: 0, w: 70, h: 82, title: '1 этаж', scale: 100 }) + fig(keyPlan(2), { x: 76, y: 0, w: 135, h: 66, title: '2 этаж', scale: 100 }) +
        blk(217, 0, 168, `<h3>Ведомость отделки помещений</h3>${table(['№ пом.', 'Потолок', 'Стены', 'Пол', 'Примечание'], finRows, [16, 45, 45, 30, 32], 'f25')
          .replaceAll(`<td>${NONE}</td>`, `<td class="q">${NONE}</td>`)}`) +
        blk(0, 88, 200, `<h3>Экспликация помещений</h3>${table(['№', 'Помещение', 'Площадь, м²', 'Примечание'], rows, [10, 85, 30, 75], 'f25')}`) +
        blk(217, 86, 168, `<h3>Перепланировка</h3>${table(['Поз.', 'Что', 'Примечание'], [
          ['Дм1', `Демонтаж части стенки кладовки, 1 этаж, ≈ ${Lc(LOW_L - Y_CUT, 0)} мм, толщина ${Lc(CLOSET_T, 0)} мм`, 'проход к бару; до работ проверить, что стенка не несёт марш'],
          ...partitions.map(p => [p.id, `Новая стена, толщина ${Lc(p.t, 0)} мм, ${p.room}`, p.entry]),
          ...newDoors.map(d => [d.id, `Новая дверь в склад, ширина ${Lc(d.width, 0)} мм, в ${Lc(d.from, 0)} мм от фасада`, d.note]),
          ...curtains.map(c => [c.id, 'Шторы от пола до потолка вдоль стены склада', c.note]),
        ], [14, 70, 84], 'f25')}`);
    } },
  { set: OBJ.code, key: 'c.agree', title: 'Лист согласования', to: ['landlord'], body: s => {
      // всё, что можно, — из данных: размеры перепланировки, отметки трасс, зазор кабелей от труб, номера камер, извещателей, ПЭ
      const p1 = partitions.find(p => p.floor === 2), d1 = newDoors[0], c1 = curtains[0];
      const idr = l => l.length > 2 ? `${l[0].id}–${l.at(-1).id}` : l.map(x => x.id).join(', ');
      const vert = pipes.filter(p => p.floor === 1 && p.points.some(q => q[2] > H1));          // опуск В1 и подъём К1Н через площадку
      const dOf = sys => (vert.find(p => p.sys === sys) || pipes.find(p => p.sys === sys) || {}).d;
      const rc = ELEC_LINES.find(l => /стояк/.test(l.group))?.points[0];
      const gap = rc && vert.length ? Math.min(...vert.map(p => { const q = p.points.find(t => t[2] > H1); return Math.hypot(q[0] - rc[0], q[1] - rc[1]); })) : null;
      // отметка трассы системы на 2 этаже — по самому длинному горизонтальному участку её труб (вертикальные отводы к приборам не в счёт)
      const runZ = sys => { let best = -1, z = null; for (const p of pipes.filter(q => q.floor === 2 && q.sys === sys)) for (let i = 1; i < p.points.length; i++) {
        const a = p.points[i - 1], b = p.points[i]; if (Math.abs(a[2] - b[2]) < .5) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; z = a[2]; } } } return z; };
      const zRuns = ['В1', 'К1Н'].map(sys => [sys, runZ(sys)]).filter(([, z]) => z != null).map(([sys, z]) => `${sys} — на ${hz(z)}`).join(', ');
      const camGrp = [...new Set(SAFE_CAMS.map(c => SOCKETS.find(x => x.id === c.socket)?.group).filter(Boolean))].join(', ');
      const nCam = SAFE_CAMS.length;
      const items = [
        `Перепланировка: на 1 этаже — демонтаж части стенки кладовки под нижним маршем Дм1 (≈ ${Lc(LOW_L - Y_CUT, 0)} мм, толщина ${Lc(CLOSET_T, 0)} мм); на 2 этаже — новая стена ${p1 ? `${p1.id} (${p1.room})` : ''}, новая дверь ${d1 ? `${d1.id} в склад шириной ${Lc(d1.width, 0)} мм` : ''}, шторы ${c1 ? c1.id : ''} вдоль стены склада (листы {ar.p1}, {ar.p2}).`,
        `Отверстие в площадке лестницы в углу у мойки — для труб воды В1 Ø${dOf('В1')} и канализации К1Н Ø${dOf('К1Н')} (в гильзах) и отдельно${gap ? `, в ${Lc(gap, 0)} мм от труб,` : ''} — для кабелей на 2 этаж в трубе (листы {vk.p1}, {em.p1}).`,
        `Трубы В1 и К1Н открыто по задней стене зала 2 этажа${zRuns ? ` (${zRuns} от пола 2 этажа)` : ''}, над верхним маршем и площадкой — в коробе, через площадку — вниз к мойке (листы {vk.p2}, {vk.wall2}). Трасса К1Н у стены обеденного зала — на решении проектировщика (лист {c.questions}).`,
        'Открытая проводка ретро-кабелем на керамических изоляторах, без штробления стен.',
        `Щит ${PANEL.id}: ${GROUPS.length} ${plural(GROUPS.length, 'группа', 'группы', 'групп')}${camGrp ? `, в том числе ${camGrp} — розетки камер видеонаблюдения` : ''}; место щита согласовать (лист {em.panel}).`,
        `Электроснабжение ${supply.phases} фазы × ${supply.kwPerPhase} кВт = ${TOTAL.limit} кВт; расчётная нагрузка — по листу {em.load}.`,
        `Видеонаблюдение: ${nCam} ${plural(nCam, 'камера', 'камеры', 'камер')} Wi-Fi (${idr(SAFE_CAMS)}) на стенах и под балками; у каждой — розетка 230 В${camGrp ? ` новой группы ${camGrp}` : ''} щита ${PANEL.id} (лист {svn.plan}).`,
        `Автономные дымовые пожарные извещатели ${idr(SAFE_DETS)} — на потолке и на нижней плоскости марша (лист {ps.plan}); система пожарной сигнализации — по отдельному проекту.`,
        `Планы эвакуации ${idr(SAFE_PE)}, огнетушители ${idr(SAFE_EXT)} и аптечка${SAFE_AID.length > 1 ? ` ${idr(SAFE_AID)}` : ''} — крепление к стенам (листы {pe.1}, {pe.2}, {pe.list}).`,
        `Вытяжная вентиляция ${OV_SYS[0]?.mark || 'ОВ В1'}: воздуховоды открыто под потолком 2 этажа и под верхним маршем, стояк в углу второго света; выход — в существующие отверстия фасада ${OV_SYS[0]?.outlets.join(', ') || ''}, на них наружные решётки ${OV_OG.map(g => g.id).join(', ')} (листы {ov.plan}, {ov.wall}).`,
        'Вывеска «Coffee Exchange» на фасаде над входом; ввод питания сквозь стену над фрамугой (лист {ar.entry}).',
        'LED-дисплей во фрамуге над дверью изнутри — без сверления и без крепления к раме и стеклу.',
        'Крепление к стенам телевизоров, неоновой надписи «Coffee Exchange» над лестницей, светильников и стеллажей; рама телевизоров-меню — к перекрытию и боковине верхнего марша.',
        'Здание — выявленный объект культурного наследия (договор, п. 1.8): работы по фасаду, стенам и перекрытиям — после согласования с органом охраны наследия.',
      ];
      const signer = (role, org, name) => `<div class="ag-sign"><b>${role}</b><br>${esc(org)}<br>Генеральный директор<br><br>
        <span class="ln s"></span> / ${name ? esc(name) : '<span class="ln m"></span>'} /<br>«___» ____________ 20___ г.&nbsp;&nbsp;&nbsp; М. П.</div>`;
      // таблица — на всю ширину до штампа (низ ≤ 218 мм); замечания — три строки под ней слева; подписи — внизу слева, где штампа нет
      return blk(0, 0, 385, `<h3>Лист согласования эскизного проекта</h3>
        <p class="ag-lead">Стороны ${esc(PROJECT.leaseGen)} рассмотрели эскизный проект ${OBJ.code} (${esc(PROJECT.object)}, ${esc(PROJECT.address)}) в составе листов по ведомости и согласовывают решения, перечисленные ниже. Согласование эскиза не заменяет проектную документацию, согласования с надзорными органами и не изменяет условия договора аренды.</p>
        ${table(['№', 'Решение', 'Согласовано (подпись арендодателя)'], items.map((t, i) => [String(i + 1), t, '']), [10, 290, 85], 'f25 ag')}`, 'notes') +
        blk(0, 192, 198, `<h4>Замечания арендодателя</h4><div class="ag-lines"><span></span><span></span><span></span></div>`) +
        blk(0, 228, 97, signer('АРЕНДОДАТЕЛЬ', PROJECT.landlord, '')) + blk(101, 228, 97, signer('АРЕНДАТОР', PROJECT.tenant, PROJECT.approverFull));
    } },
  { set: OBJ.code, key: 'c.questions', title: 'Решения для согласования и открытые вопросы', to: 'all', body: s => {
    // три группы (C-5): кому решать; нумерация сквозная, предупреждения расчёта электрики — к подрядчикам
    const by = k => QUESTIONS.filter(q => q.to === k).map(q => q.text), L = by('landlord'), O = by('owner'), Tr = [...by('trades'), ...WARNINGS];
    return blk(0, 0, 385, notes('Согласовать с арендодателем', L) + notes('Решить владельцу', O, L.length + 1) +
      notes('Предупреждения подрядчикам', Tr, L.length + O.length + 1), 'notes two'); } },

  { set: 'АР', key: 'ar.p1', title: 'Обмерный план 1 этажа. Демонтаж', scale: '1:25', to: ['build'], body: s => fig(planF1({ album: true, scale: s.N }), { x: 0, y: 0, w: 200, h: 277, title: 'План 1 этажа', scale: s.N }) +
      blk(206, 0, 179, legend(['wallAr', 'dem', 'above', 'dashed', 'room']) + notes('Примечания', [
        'Размеры — в миллиметрах, по обмерам владельца 27.11 и 02.12.2026; со знаком ≈ — оценка.',
        `Дм1: часть стенки кладовки под нижним маршем (≈ ${Lc(LOW_L - Y_CUT, 0)} мм, толщина ${Lc(CLOSET_T, 0)} мм) демонтируется для прохода к бару — см. размер «проход»; до работ проверить, что стенка не несёт марш.`,
        `Щит ${PANEL.id} — существующий, положение по фото; новые группы — лист {em.panel}.`,
        `Высота от пола 1 этажа до пола 2 этажа — ${Lc(H1, 0)} мм; под верхним маршем — от ${Lc(GEOM.U_LOW, 0)} мм у его начала до ${Lc(GEOM.U_HIGH, 0)} мм у правой стены (разрезы — листы {ar.secA}, {ar.secB}).`,
        'Оборудование бара — лист {tx.plan}; мебель и инженерия на этом листе не показаны.',
        `Номера помещений ${roomRange(1)} — по листу {c.rooms}.`]), 'notes') },
  { set: 'АР', key: 'ar.p2', title: 'Обмерный план 2 этажа. Перепланировка', scale: '1:40', to: ['build', 'furn'], body: s => fig(planF2({ album: true, scale: s.N }), { x: 0, y: 0, w: 385, h: 193, title: 'План 2 этажа', scale: s.N }) +
      blk(0, 197, 95, legend(['wallAr', 'wallNew', 'dashed', 'curt', 'sec', 'est', 'room']), 'notes small') +
      blk(100, 197, 98, notes('Перепланировка', [...partitions.map(p => `${p.id}: новая стена толщиной ${Lc(p.t, 0)} мм от стенки склада до задней стены — ${p.room}. ${p.entry[0].toUpperCase() + p.entry.slice(1)}.`),
        ...newDoors.map(d => `${d.id}: новый дверной проём в стенке склада, ширина ${Lc(d.width, 0)} мм, в ${Lc(d.from, 0)} мм от стены фасада.`),
        ...curtains.map(c => `${c.id}: шторы от пола до потолка вдоль стены склада, два полотна встык у двери${c.splitAt ? ` ${c.splitAt}` : ''}.`)]) +
        notes('Примечания', [
          'Размеры — в миллиметрах, по обмерам владельца 27.11 и 02.12.2026; со знаком ≈ — оценка.',
          `Высота стен 2 этажа ${Lc(W2, 0)} мм, потолок в углублении ${Lc(GEOM.P.ceil, 0)} мм, низ балок ${Lc(GEOM.BEAM_Z, 0)} мм — от пола 2 этажа; склад — ${Lc(D.store.heightLow, 0)} мм у фасада, ${Lc(D.store.heightHigh, 0)} мм в высокой части (справочно).`,
          'Линии разрезов А–А, Б–Б — листы {ar.secA}, {ar.secB}. Мебель — лист {ai.plan2}.',
          `Номера помещений ${roomRange(2)} — по листу {c.rooms}.`], partitions.length + newDoors.length + curtains.length + 1), 'notes small') },
  { set: 'АР', key: 'ar.secA', title: 'Разрез А–А', scale: '1:50', to: ['build'], body: s => fig(sectionA({ scale: s.N }), { x: 0, y: 0, w: 385, h: 176, title: 'Разрез А–А', scale: s.N }) +
      blk(0, 180, 198, notes('Примечания', SEC_NOTES()), 'notes') + blk(206, 180, 179, legend(['lvl', 'est']), 'notes small') },
  { set: 'АР', key: 'ar.secB', title: 'Разрез Б–Б', scale: '1:50', to: ['build'], body: s => fig(sectionB({ scale: s.N }), { x: 0, y: 0, w: 200, h: 277, title: 'Разрез Б–Б', scale: s.N }) +
      blk(206, 0, 179, legend(['lvl', 'est']) + notes('Примечания', SEC_NOTES()), 'notes') },
  { set: 'АР', key: 'ar.entry', title: 'Вход: вывеска «Coffee Exchange» и LED-дисплей во фрамуге', scale: '1:20; 1:10', to: ['build', 'sign', 'elec'], body: s => fig(facadeSign({ scale: 20 }), { x: 0, y: 0, w: 250, h: 218, title: 'Фасад у входа', scale: 20 }) +
      fig(transomNode({ scale: 10 }), { x: 256, y: 0, w: 129, h: 110, title: 'Узел 1', scale: 10 }) +
      blk(256, 112, 129, notes('Вывеска «Coffee Exchange»', [`Объёмные световые буквы, оранжевые, 2 строки, в габарите ${mmS(SIGN.w)} × ${mmS(SIGN.h)} мм (длина × высота) — размер ${SIGN.sizeNote}. Над входом по центру остеклённого блока, низ ${hz(SIGN.z0)} — оценка.`,
        'Питание — гр.12 щита ЩР-1 через реле времени KT1; ввод — сквозь стену над фрамугой в уличную коробку IP65 (Р17) за буквами, не через раму.',
        'Крепление — к стене фасада; место крепления и вид согласовать с собственником здания и органом охраны объектов культурного наследия.',
        'Фасад у входа — условно; размеры блока входа и низ вывески — оценка по фото владельца, замерить до заказа.']), 'notes small') +
      blk(0, 222, 198, notes('LED-дисплей во фрамуге', [`${(L => L ? `${L.mods}: ${L.cols} в длину, ${L.rows} в высоту — ${L.size}, во всю ширину фрамуги. ` : '')(ledText())}Стекло фрамуги по оценке ${mmS(D.vestibule.glazingWidth - 2 * D.vestibule.frame)} × ${mmS(D.vestibule.transomHeight)} мм: края дисплея закроет рама; замерить до заказа${ledText()?.less ? `, запасной вариант — ${ledText().less}` : ''}.`,
        'Изнутри, в коробе за стеклом с зазором 10–20 мм (узел 1). Раму и стекло не сверлить и не нагружать: короб держится на распорной штанге между откосами, на опорах или держателях; монтажный скотч — только к откосу, не к стеклу.',
        'Питание — розетка Р18 (гр.12) на правом откосе тамбура; в коробе контроллер и блоки питания, вентиляционные отверстия, доступ изнутри.'], 5), 'notes small') },

  { set: 'АР', key: 'ar.visual', title: 'Вход: визуализация вывески и LED-дисплея', to: ['sign'], body: s =>
      blk(0, 0, 166, `<div class="ftitle">Визуализация владельца</div><img class="photo" src="img/vhod-vyveska-2.webp" alt="Фасад у входа: вывеска «Coffee Exchange» над дверью и LED-дисплей во фрамуге" style="width:166mm;height:221mm">`) +
      blk(176, 0, 209, notes('К визуализации', [
        'Фото фасада у входа с вывеской и дисплеем — как задумано владельцем (визуализация от 04.12.2026). Это иллюстрация, размеры — по листу {ar.entry}.',
        `Вывеска «Coffee Exchange»: оранжевые объёмные световые буквы в 2 строки над входом, по центру остеклённого блока. На визуализации вывеска в согласованном размере ${mmS(SIGN.w)} × ${mmS(SIGN.h)} мм — делать по нему.`,
        `LED-дисплей во фрамуге над дверью: ${(L => L ? `${L.mods} (${L.cols} × ${L.rows}), ` : '')(ledText())}изнутри, в коробе; раму и стекло не сверлить.`,
        'Остеклённый блок входа: дверь слева, узкое вертикальное окно справа, фрамуга над ними.',
        'Здание — выявленный объект культурного наследия: вид вывески и её место согласовать с арендодателем и органом охраны наследия.',
      ]), 'notes') },

  { set: 'ТХ', key: 'tx.plan', title: 'Расстановка оборудования бара', scale: '1:20', to: ['equip', 'elec', 'plumb', 'furn'], body: s => fig(planBar({ album: true, scale: s.N }), { x: 0, y: 0, w: 250, h: 218, title: 'Барная зона 1 этажа, вид сверху', scale: s.N }) +
      blk(256, 0, 129, notes('Примечания', ['Размеры — в миллиметрах. Оборудование стоит вдоль задней стены под верхним маршем; позиции — по спецификации {tx.spec}.', `Проход бариста между линией бара и гостевым баром — ${mmS(GUEST.front - GUEST.yBack)} мм.`,
        'Подписи, которые не помещаются на предмете, вынесены на выноски.',
        'Рабочие столы РС1, РС2 — у левой стены, под нижним маршем (виды — лист {ai.work}).', 'Блок выключателей освещения БВ1 — на левой стене за блендером, рядом со щитом (лист {eo.p1}).',
        `Щит ${PANEL.id} — контуром на выноске за стеной (лист {em.panel}); его место у мойки — в вопросах, лист {c.questions}.`,
        'Зазор за оборудованием для труб и вентиляции агрегатов — уточнить по паспортам (лист {c.questions}).']), 'notes') },
  { set: 'ТХ', key: 'tx.wall', title: 'Развёртка задней стены бара: оборудование', scale: '1:20', to: ['equip', 'elec', 'plumb'], body: s => fig(barWall('tx', { scale: s.N }), { x: 0, y: 0, w: 268, h: 218, title: 'Задняя стена 1 этажа, вид из зала', scale: s.N }) +
      blk(276, 0, 109, notes('Что на стене', [`Телевизоры-меню 43″ — на раме у края марша, над баристами, низ ${hz(EQ_TV.z0)}.`, 'Оборудование — по спецификации {tx.spec}; высоты — от чистого пола 1 этажа.',
        'Оборудование на рабочих столах у левой стены (блендер, запайка) на эту развёртку не попадает — см. план бара {tx.plan}.',
        'Розетки и кабели на этой стене — лист {em.wallBar}; вода и канализация — лист {vk.p1}.']), 'notes') },
  { set: 'ТХ', key: 'tx.spec', title: 'Спецификация оборудования', to: ['equip', 'elec', 'plumb'], body: s => blk(0, 0, 385, table(['Поз.', 'Наименование и техническая характеристика', 'Тип, марка', 'Ед. изм.', 'Кол.', 'Подключение, примечание'], specTX(), [16, 140, 70, 16, 14, 129])) },

  { set: 'АИ', key: 'ai.plan2', title: 'План расстановки мебели 2 этажа', scale: '1:40', to: ['furn', 'build'], body: s => fig(furnPlan2({ scale: s.N }), { x: 0, y: 0, w: 385, h: 176, title: 'Расстановка мебели 2 этажа: позиции и привязки', scale: s.N }) +
      blk(0, 180, 198, notes('Примечания', ['Размеры — в миллиметрах. Позиции — по спецификации {ai.spec} и {tx.spec}.', 'Размеры вдоль стен — цепочкой: от лестницы или перил до стенки склада.',
        'Трубы воды и канализации — по задней стене за диванами и креслами (лист {vk.p2}).', 'Оборудование и сантехника — тонким серым контуром, номера — серым: только для ориентации.',
        'Перепланировка (новая стена, дверь склада, шторы) — лист {ar.p2}.', 'Стеллаж и высоты столиков — оценка, модели не выбраны.']) +
        legend(['wallAr', 'wallNew', 'curt', 'ctx']), 'notes small') },
  { set: 'АИ', key: 'ai.seats', title: 'Мебель 2 этажа. Виды', scale: '1:25', to: ['furn'], body: s => fig(furnSheet('seats', { scale: s.N }), { x: 0, y: 0, w: 385, h: 218, title: 'Модели мебели: спереди, сбоку, сверху', scale: s.N }) },
  { set: 'АИ', key: 'ai.work', title: 'Стеллаж склада и рабочие столы 1 этажа. Виды', scale: '1:20', to: ['furn'], body: s => fig(furnSheet('work', { scale: s.N }), { x: 0, y: 0, w: 385, h: 218, title: 'Стеллаж склада и рабочие столы 1 этажа: спереди, сбоку, сверху', scale: s.N }) },
  { set: 'АИ', key: 'ai.guest', title: 'Гостевой бар. Чертежи для изготовления', scale: '1:20', to: ['furn', 'elec'], body: s =>
      fig(gbPlan(), { x: 0, y: 0, w: 165, h: 96, title: 'Вид сверху', scale: 20 }) + fig(gbSection(), { x: 172, y: 0, w: 80, h: 96, title: 'Разрез', scale: 20 }) +
      fig(elevGuest(), { x: 0, y: 100, w: 190, h: 124, title: 'Вид со стороны гостя', scale: 20 }) + fig(gbBack(), { x: 196, y: 100, w: 189, h: 118, title: 'Вид со стороны бариста', scale: 20 }) +
      blk(258, 0, 127, notes('Для изготовления', ['Размеры — в миллиметрах. Каркас — металл, лицевой лист графит/сталь; столешница под чёрный мрамор, свес к гостю с оранжевой LED-подсветкой.', 'Со стороны бариста дверец нет: открытые полки на высотах ' + GUEST.inside.shelves.map(mmS).join(' и ') + ' мм.',
        'Под отверстием урны — бак, вынимается со стороны бариста; рукав от отверстия до бака.', 'В нише кассы — полка под роутер и мини-ПК, блок из 10 розеток (Р9); там же блок питания подсветки свеса и LED-экрана стойки.', `Витрина Carboma отодвинута за лицевой лист: перед её нижним корпусом — металлический лист в одной плоскости со стойкой, без выступа; стекло витрины — на ${mmS(GUEST.vit.y0 - GUEST.yTop)} мм глубже края столешницы. Размеры ниши сверить по паспорту витрины.`, 'Высота стойки и толщина столешницы — оценка.']), 'notes small') },
  { set: 'АИ', key: 'ai.neon', title: 'Неоновая надпись на левой стене 2 этажа', scale: '1:25', to: ['sign', 'elec'], body: s => fig(wall2Left('ai', { scale: s.N }), { x: 0, y: 0, w: 320, h: 218, title: 'Левая стена над лестницей, вид из зала поверх перил второго света', scale: s.N }) +
      blk(0, 222, 198, notes('Неоновая надпись', [`Надпись «Coffee Exchange» в 2 строки, оранжевый гибкий неон на акриле, ${mmS(EQ_NEON.w)} × ${mmS(EQ_NEON.h)} мм — оценка; на дистанционных держателях к стене.`, `Низ надписи ${hz(EQ_NEON.z0)} от пола 2 этажа — выше перил второго света (≈${hz(RAIL_H)}, оценка): видна сидящим в зале; над ступенями лестницы — выше голов идущих.`, 'Питание — розетка Р28 (гр.8) на левой стене рядом с надписью, блок питания у розетки; доступ со стремянки с лестницы. Кабели — лист {em.p2}.', 'Крепление к стене согласовать с собственником здания (лист {c.agree}).']), 'notes small') },
  { set: 'АИ', key: 'ai.spec', title: 'Спецификация мебели', to: ['furn'], body: s => blk(0, 0, 385, table(['Поз.', 'Наименование и техническая характеристика', 'Тип, модель', 'Ед. изм.', 'Кол.', 'Примечание'], specAI(), [12, 150, 110, 15, 15, 83])) },

  { set: 'ЭО', key: 'eo.p1', title: 'План освещения 1 этажа', scale: '1:25', to: ['elec'], body: s => fig(elecPlan(1, 'eo', { scale: s.N }), { x: 0, y: 0, w: 200, h: 277, title: 'Освещение 1 этажа', scale: s.N }) +
      blk(206, 0, 179, legW1([...lightLegend(1), 'switch', 'panel', 'cableL', 'drop', 'room', 'ctx']) +
        notes('Подписи', LIGHT_TAGS) +
        notes('Примечания', ['Размеры — в миллиметрах: от граней стен до центров светильников и концов трека; блок выключателей — цепочкой по стене.',
          'Светильники, выключатели и световые линии — ведомость на листе {eo.list}; указания по освещению — там же.',
          `Щит ${PANEL.id} и розетки — лист {em.p1}; оборудование бара — серым контуром для ориентации.`], 1), 'notes small') },
  { set: 'ЭО', key: 'eo.p2', title: 'План освещения 2 этажа', scale: '1:40', to: ['elec'], body: s => fig(elecPlan(2, 'eo', { scale: s.N }), { x: 0, y: 0, w: 385, h: 176, title: 'Освещение 2 этажа', scale: s.N }) +
      blk(0, 180, 195, legW1([...lightLegend(2), 'switch', 'cableL', 'drop', 'room', 'ctx']), 'notes small') +
      blk(206, 180, 179, notes('Подписи и примечания', [...LIGHT_TAGS.slice(0, 2), 'Размеры — в миллиметрах: от граней стен и перил второго света до центров светильников; лента — от угла по стене.',
        'Ведомость светильников и световых линий — лист {eo.list}.']), 'notes small') },
  { set: 'ЭО', key: 'eo.list', title: 'Ведомость светильников и выключателей. Световые линии', to: ['elec'], body: s =>
      blk(0, 0, 195, `<h3>Светильники и выключатели 1 этажа</h3>${table(['Поз.', 'Наименование', 'Кол.', 'Р, Вт', 'Отметка, м', 'Линия', 'Примечание'], lightRowsW1(1), [12, 66, 10, 12, 20, 14, 61], 'f25')}` +
        `<h3 style="margin-top:4mm">Светильники и выключатели 2 этажа</h3>${table(['Поз.', 'Наименование', 'Кол.', 'Р, Вт', 'Отметка, м', 'Линия', 'Примечание'], lightRowsW1(2), [12, 66, 10, 12, 20, 14, 61], 'f25')}`) +
      blk(206, 0, 179, `<h3>Световые линии: какая клавиша что включает (все — гр.10)</h3>${table(['Линия', 'Клавиша', 'Что включает', 'Светильники', 'Р, Вт', 'Этаж', 'Кабель, м'], lineRows(), [13, 22, 50, 38, 12, 14, 30], 'f25')}` +
        `<div class="notes small" style="margin-top:4mm">${notes('Указания', NOTES_EO)}</div>`) },

  { set: 'ЭМ', key: 'em.data', title: 'Общие данные. Указания по монтажу и испытаниям', to: ['elec'], body: s => blk(0, 0, 385, notes('Общие указания', NOTES_EM), 'notes small two') },
  { set: 'ЭМ', key: 'em.p1', title: 'План розеток и силовых сетей 1 этажа', scale: '1:25', to: ['elec', 'cctv'], body: s => fig(elecPlan(1, 'em', { scale: s.N }), { x: 0, y: 0, w: 200, h: 277, title: 'Розетки и сети 1 этажа', scale: s.N }) +
      blk(206, 0, 179, legW1([...sockLegend(1), 'cableG', 'drop', 'panel', 'room', 'ctx']) +
        notes('Подписи у розеток', SOCK_TAGS) +
        notes('Примечания', [`Трассы: ${wiring.runs}.`, 'Размеры — в миллиметрах, от углов стен до центров розеток. Привязки розеток задней стены бара — лист {em.wallBar}; правой стены — лист {em.wallRight}.',
          'Ведомость розеток с потребителями — лист {em.list}; состав каждого кабеля — кабельный журнал {em.journal}.', 'Потребители розеток — серым контуром с номером позиции: смотреть совместно с листами {tx.plan} и {em.sl}.']), 'notes small') },
  { set: 'ЭМ', key: 'em.p2', title: 'План розеток и силовых сетей 2 этажа', scale: '1:40', to: ['elec', 'cctv'], body: s => fig(elecPlan(2, 'em', { scale: s.N }), { x: 0, y: 0, w: 385, h: 176, title: 'Розетки и сети 2 этажа', scale: s.N }) +
      blk(0, 180, 195, legW1([...sockLegend(2), 'cableG', 'drop', 'room', 'ctx']), 'notes small') +
      blk(206, 180, 179, notes('Подписи и примечания', [SOCK_TAGS[1], 'Размеры — в миллиметрах, от углов стен; розетки в мебели — от ближней стены. Развёртки стен — лист {em.walls2}.',
        'Ведомость розеток — лист {em.list}; кабели с 1 этажа поднимаются в левом заднем углу по площадке лестницы.',
        ...BOXES.filter(b => b.floor === 2).map(b => `${b.id} — коробка подключения (клеммная, не розетка): ${b.for || ''}, ${b.group}; трасса воздуховода — лист {ov.plan}.`)]), 'notes small') },
  { set: 'ЭМ', key: 'em.list', title: 'Ведомость розеток и выводов', to: ['elec'], body: s =>
      blk(0, 0, 195, `<h3>Розетки 1 этажа</h3>${table(['№', 'Гнёзд', 'Отметка, м', 'IP', 'Гр.', 'Привязка, мм', 'Потребители', 'Р, кВт'], socketRows(1), [10, 16, 17, 14, 12, 50, 62, 14], 'f25')}`) +
      blk(206, 0, 179, `<h3>Розетки 2 этажа</h3>${table(['№', 'Гнёзд', 'Отметка, м', 'IP', 'Гр.', 'Привязка, мм', 'Потребители', 'Р, кВт'], socketRows(2), [10, 15, 16, 13, 12, 45, 55, 13], 'f25')}` +
        `<div class="notes small" style="margin-top:3mm">${notes('Примечания', ['Отметка — центр розетки от чистого пола своего этажа. Привязка — от угла, названного в строке, до центра розетки.', 'Р, кВт — мощность подключённых потребителей (таблица нагрузок {em.load}).'])}</div>`) },
  { set: 'ЭМ', key: 'em.wallBar', title: 'Развёртка задней стены бара: розетки', scale: '1:20', to: ['elec'], body: s => fig(barWall('em', { scale: s.N }), { x: 0, y: 0, w: 268, h: 218, title: 'Задняя стена бара, вид из зала', scale: s.N }) +
      blk(274, 0, 111, legW1(['sockE', 'sockEW', 'cableG', 'drop', 'lvlE', 'ctx']) +
        notes('Примечания', ['Вид из зала: слева — левая стена (щит, подъём кабелей на 2 этаж), справа — правая стена. Размеры под чертежом — в миллиметрах, от левой стены до центров розеток.',
          SOCK_TAGS[0], 'Под подписью розетки — группа и высота центра от чистого пола.', 'Кабели — на изоляторах по стене, спуски к розеткам вертикально; номера групп — у линии.',
          'Оборудование — серым контуром с номером позиции (лист {tx.wall}); план — лист {em.p1}.']), 'notes small') },
  { set: 'ЭМ', key: 'em.wallRight', title: 'Развёртка правой стены 1 этажа: розетки', scale: '1:25', to: ['elec'], body: s => fig(wallRight1('em', { scale: s.N }), { x: 0, y: 0, w: 268, h: 218, title: 'Правая стена 1 этажа, вид из зала', scale: s.N }) +
      blk(274, 0, 111, legW1(['sockE', 'cableG', 'lvlE', 'ctx']) +
        notes('Примечания', ['Вид из зала: слева — задняя стена и линия бара, справа — фасад. Размеры под чертежом — в миллиметрах, от задней стены до центров розеток.',
          `Телевизор очереди заказов — низ ${hz(EQ_TVQ.z0)}; розетка за ним — питание телевизора.`, 'Розетка витрины — в проходе бариста сразу за витриной; от её спуска кабель к блоку Р9 под кассой идёт у пола в трубе вдоль задней стенки витрины (участок подписан отметкой у линии).',
          'Кабели групп — по стене, спуски к розеткам вертикально.', 'Оборудование — серым контуром с номером позиции; план — лист {em.p1}.']), 'notes small') },
  { set: 'ЭМ', key: 'em.walls2', title: 'Развёртки стен 2 этажа: розетки', scale: '1:40', to: ['elec'], body: s => fig(wall2Front('em', { scale: s.N }), { x: 0, y: 0, w: 385, h: 92, title: 'Стена фасада, вид из зала', scale: s.N }) +
      fig(wall2Back('em', { scale: s.N }), { x: 0, y: 94, w: 385, h: 124, title: 'Задняя стена, вид из зала', scale: s.N }) +
      blk(0, 222, 95, legW1(['sockE', ...(BOXES.some(b => b.floor === 2) ? ['boxE'] : []), ['cableG', 'Кабели групп на изоляторах, номера групп — у линии'], 'lvlE', 'ctx']), 'notes small') +
      blk(100, 222, 95, notes('Примечания', ['Высоты — от пола 2 этажа. Размеры — в миллиметрах, цепочкой вдоль стены.', `Кабель за телевизором — кронштейн с вылетом не менее 60 мм.`, 'Мебель и оборудование у стен — серым контуром (лист {ai.plan2}); трубы — лист {vk.p2}.',
        ...BOXES.filter(b => b.floor === 2).map(b => `${b.id} — коробка подключения (клеммная, не розетка): ${b.for || ''}, ${b.group}; трасса воздуховода — лист {ov.plan}.`)]), 'notes small') },
  { set: 'ЭМ', key: 'em.sl', title: `Щит ${PANEL.id}. Однолинейная схема`, scale: 'без масштаба', to: ['elec'], body: s => fig(singleLine(), { x: 0, y: 0, w: 385, h: 211, units: 'fit' }) +
      blk(0, 213, 195, notes('Примечания', NOTES_SL), 'notes small') },
  /* em.panel (W4): вид спереди М 1:2,5 слева; справа — схема сборки, цвета жил, аппараты, порядок сборки; под видом — «Внимание».
     Всё из js/panel-sheet.js и NOTES_PANEL (docs/tekst.js); высоты блоков подобраны под 2 строки цветов и 1-строчные строки таблиц. */
  { set: 'ЭМ', key: 'em.panel', title: `Щит ${PANEL.id}. Общий вид и схема сборки`, scale: '1:2,5', to: ['elec'], body: s =>
      fig(panelFront({ scale: s.N }), { x: 0, y: 0, w: 136, h: 247, title: 'Вид спереди без дверцы', scale: s.N, units: 'mm' }) +
      blk(0, 248, 200, notes('Внимание: решить до сборки', NOTES_PANEL.warn), 'notes small two') +
      blk(142, 0, 243, `<h4>${esc(R(`Схема сборки: что куда подключить. Однолинейная схема — лист {em.sl}`))}</h4>` +
        table(['Цепь', 'Откуда', 'Фаза L', 'N', 'PE', 'Жилы × мм²', 'Маркировка'], panelWireRows(), [38, 28, 41, 39, 35, 30, 32], 'f25 tight').replace('<table ', '<table style="line-height:1.1" ') +
        `<p class="tnote">${esc(R(`Цвета жил: ${panelColorRows().map(([k, v]) => `${k} — ${v}`).join(', ')} (ГОСТ Р 50462-2009, пп. 5.2.2, 5.2.3, 5.3.2, 5.3.3; ПУЭ 1.1.29); какой фазе какой цвет — решение эскиза.`))}</p>` +
        `<h4 style="margin-top:2.5mm">${esc(`Аппараты щита ${PANEL.id}`)}</h4>` +
        table(['Поз.', 'Наименование, тип', 'Iн, А', 'Хар-ка', 'IΔn, мА', 'Тип УДТ', 'Полюса', 'Мод.', 'Кол.'], panelDevRows(), [52, 96, 11, 13, 15, 15, 15, 13, 13], 'f25 tight').replace('<table ', '<table style="line-height:1.1" ') +
        `<div class="notes small two" style="margin-top:2.5mm">${notes('Порядок сборки и проверка', NOTES_PANEL.build)}</div>`) },
  { set: 'ЭМ', key: 'em.load', title: 'Таблица электрических нагрузок', to: ['elec'], body: s => blk(0, 0, 268, `<h3>Потребители</h3>${table(['Поз.', 'Потребитель', 'Р, кВт', 'Сеть', 'Гр.', 'Розетка', 'Примечание'], loadRows(), [12, 86, 14, 22, 13, 15, 106], 'f25')}`) +
      blk(274, 0, 111, `<h3>Распределение по фазам</h3>${table(['Фаза', 'Группы', 'Руст', 'Рр', 'Iр, А', 'Iуст, А'], [...PHASES.map(p => [p.phase, p.groups.join(', '), n2(p.kw), n2(p.demand), n2(p.amps), n2(p.ampsMax)]), ['Итого', '', n2(TOTAL.kw), n2(TOTAL.demand), '', '']], [10, 41, 14, 14, 15, 17], 'f25')}` +
        notes('Вывод', [`Расчётная мощность ${n2(TOTAL.demand)} кВт при разрешённой ${TOTAL.limit} кВт; самая загруженная фаза — ${n2(Math.max(...PHASES.map(p => p.demand)))} кВт при ${supply.kwPerPhase} кВт.`,
          `Iр — расчётный ток фазы (сумма токов групп с учётом Кс и cos φ), Iуст — если включить всё сразу; главный автомат — ${MAIN_BREAKER}.`,
          'Кс — оценка эскиза; проектировщик принимает коэффициенты спроса по СП 256.1325800.2016.', 'Предупреждения и открытые вопросы по электрике — лист {c.questions}.']), 'notes small') },
  { set: 'ЭМ', key: 'em.journal', title: 'Кабельный журнал. Уравнивание потенциалов', to: ['elec'], body: s => blk(0, 0, 385, `<h3>Кабельный журнал: каждый кабель — от аппарата до потребителей</h3>${table(['Кабель', 'Откуда', 'Куда — по порядку от щита', 'Жилы × мм²', 'Трасса: этаж и отметки горизонтальных участков', 'Длина, м'],
        [...JOURNAL.map(r => [r.id, r.from, r.to, r.wire, r.route, String(r.lenM)]), ['Итого', '', '', '', `ретро-кабель нг(А)-HF: ${Object.entries(TOTAL.cableBySection).map(([s, m]) => `3×${String(s).replace('.', ',')} — ${m} м`).join(', ')}`, String(TOTAL.cableM)]], [24, 36, 84, 20, 199, 22], 'f25')}
        <div style="width:240mm;margin-top:4mm"><h3>Присоединения к системе уравнивания потенциалов</h3>${table(['Что присоединяется', 'Проводник', 'Куда'], [
          ['Корпус щита ЩР-1, металлические трубы на вводе (если есть)', 'медь, не менее 6 мм²', 'шина PE щита ЩР-1 (ГЗШ) — основная система'],
          [`Линия бара: ${BAR_ITEMS.map(i => i.id).join(', ')} — мойка, холодильные столы, тумба, льдогенератор`, 'медь 4 мм²', 'шина PE щита ЩР-1 — дополнительная система'],
          [`Рабочие столы ${TABLES1.map(t => t.id).join(', ')}`, 'медь 4 мм²', 'то же'],
          ['Металлокаркас гостевого бара', 'медь 4 мм²', 'то же'],
          ['Рама телевизоров-меню у края марша', 'медь 4 мм²', 'то же'],
        ], [130, 40, 70], 'f25')}<p class="tnote">Состав и сечения — предложение эскиза по ПУЭ 1.7.83, 7.1.88 и ГОСТ Р 50571.5.54-2024, пп. 544.1, 544.2; уточняет проектировщик. Длины журнала — оценка по трассам с запасом 10 %; у кабелей от щита — ещё 1 м на разделку.</p></div>`) },
  { set: 'ЭМ', key: 'em.spec', title: 'Спецификация оборудования, изделий и материалов', to: ['elec'], body: s => blk(0, 0, 385, table(['Поз.', 'Наименование и техническая характеристика', 'Тип, марка, обозначение документа', 'Ед. изм.', 'Кол.', 'Примечание'], specEM(), [12, 170, 50, 16, 16, 121], 'f25')) },

  { set: 'ВК', key: 'vk.p2', title: 'План водопровода и канализации 2 этажа', scale: '1:40', to: ['plumb'], body: s => fig(vkPlan2(), { x: 0, y: 0, w: 385, h: 101, title: 'Вода и канализация 2 этажа', scale: 40 }) +
      blk(0, 104, 196, `<div class="warnbox" style="margin-bottom:2mm">${esc(R(VK_WARN))}</div>` + notes('Указания', NOTES_VK) + notes('К плану', VK_NOTES_P2, NOTES_VK.length + 1), 'notes small') +
      blk(204, 104, 181, legend(['pB', 'pK', 'pKn', 'riser', 'outletB', 'outletK', 'slope', 'vkExist', ['ctx', 'Мебель у задней стены — тонкий серый контур (за ней идут трубы)'], 'room'], VK_LEG)) },
  { set: 'ВК', key: 'vk.p1', title: 'Вода и канализация бара 1 этажа. План', scale: '1:20', to: ['plumb'], body: s => fig(vkPlan1(), { x: 0, y: 0, w: 268, h: 131, title: 'Бар 1 этажа, вид сверху', scale: 20 }) +
      blk(274, 0, 111, legend(['pB', 'pK', 'pKn', 'riser', 'outletB', 'outletK', 'slope', 'pump', 'filt', 'ctx'], VK_LEG)) +
      blk(0, 135, 196, notes('Бар 1 этажа', VK_NOTES_P1), 'notes small') },
  /* ВК-3, ВК-4: схемы систем (ГОСТ 21.601-2011, пп. 6.2.1–6.2.9) — js/vk-schemes.js; «Как это работает» — простыми словами */
  { set: 'ВК', key: 'vk.axoB', title: 'Схема системы В1', scale: '1:50; 1:25', to: ['plumb'], body: s => fig(vkAxo('В1'), { x: 0, y: 0, w: 300, h: 118, title: 'В1', scale: 50 }) +
      blk(306, 0, 79, legend(['pB', 'filt', 'lvl', 'vkExist', 'vkFrag', ['ctx', VK_CTX]], VK_LEG)) +
      fig(vkAxo('В1', { scale: 25, frag: true }), { x: 0, y: 124, w: 160, h: 94, title: 'Фрагмент 1. Бар 1 этажа', scale: 25 }) +
      blk(166, 124, 219, notes('Как это работает', VK_HOW_B), 'notes') +
      blk(0, 222, 196, notes('Примечания', VK_NOTES_B), 'notes small') },
  { set: 'ВК', key: 'vk.axoK', title: 'Схемы систем К1, К1Н', scale: '1:50; 1:20', to: ['plumb'], body: s => fig(vkAxo('К'), { x: 0, y: 0, w: 300, h: 116, title: 'К1, К1Н', scale: 50 }) +
      blk(306, 0, 79, legend(['pK', 'pKn', 'pump', 'lvl', 'slope', 'vkExist', 'vkFrag', ['ctx', VK_CTX]], VK_LEG)) +
      fig(vkAxo('К', { scale: 20, frag: true }), { x: 0, y: 122, w: 86, h: 96, title: 'Фрагмент 2. Под мойкой', scale: 20 }) +
      blk(92, 122, 293, notes('Как это работает', VK_HOW_K) + `<div class="warnbox" style="margin-top:3mm">${esc(R(VK_WARN))}</div>`, 'notes') +
      blk(0, 222, 196, notes('Примечания', VK_NOTES_K), 'notes small') },
  { set: 'ВК', key: 'vk.wall2', title: 'Развёртка задней стены 2 этажа: трасса В1, К1Н', scale: '1:40', to: ['plumb', 'build'], body: s => fig(wall2Back('vk'), { x: 0, y: 0, w: 385, h: 111, title: 'Задняя стена 2 этажа, вид из зала', scale: 40 }) +
      blk(0, 116, 196, notes('Примечания', VK_NOTES_W2), 'notes small') +
      blk(204, 116, 181, legend(['pB', 'pK', 'pKn', 'outletB', 'outletK', 'lvl', 'slope', 'vkExist', 'wallNew', ['ctx', 'Мебель у стены, площадка и ступени — тонкий серый контур']], VK_LEG)) },
  { set: 'ВК', key: 'vk.spec', title: 'Спецификация водопровода и канализации', to: ['plumb'], body: s => blk(0, 0, 385, table(['Поз.', 'Наименование и техническая характеристика', 'Обозначение', 'Ед. изм.', 'Кол.', 'Примечание'], specVK(), [12, 160, 30, 16, 16, 151]) +
      `<h4 style="margin-top:4mm">Точки подключения приборов</h4><div style="width:196mm">${table(['Этаж', 'Прибор', 'Система, Ø', 'Привязка, мм', 'Отметка'], vkConnRows(), [12, 64, 24, 70, 26], 'f22')}<p class="tnote">Отметки — от ±0,000 = чистый пол 1 этажа: у В1 — верх отвода к прибору (ось трубы), у К1 — лоток начала слива, у К1Н — ось. Привязки — от внутренних граней стен: на 1 этаже — от левой, на 2 этаже — от дальней торцевой; и от задней стены. Со знаком ≈ — по фото, уточнить на месте.</p></div>`) },

  /* ОВ-1…ОВ-4 (этап 8, 04.12.2026): одна общая вытяжная система ОВ В1 (решение владельца). Чертежи — js/ov-sheets.js,
     тексты — docs/tekst.js (NOTES_OV, OV_HOW, OV_NOTES_AXO, OV_FIND, OV_NOTES_WALL, OV_NOTES_SPEC). Однолинейная схема
     вентиляции — {ov.axo} (ГОСТ 21.602-2016, пп. 6.2.1, 6.2.2); однолинейная схема щита с гр.15 — {em.sl}. */
  { set: 'ОВ', key: 'ov.plan', title: 'План вентиляции 1 и 2 этажа. Система ОВ В1', scale: '1:50', to: ['vent', 'build', 'elec'], body: s =>
      fig(ovPlan(2, { scale: s.N }), { x: 0, y: 0, w: 274, h: 150, title: 'Вентиляция 2 этажа: ОВ В1', scale: s.N }) +
      fig(ovPlan(1, { scale: s.N }), { x: 280, y: 0, w: 105, h: 150, title: 'Вентиляция 1 этажа: ОВ В1', scale: s.N }) +
      // под указаниями — знаки серой подосновы в две колонки (справа над штампом место только до 218 мм)
      blk(0, 152, 196, notes('Указания', NOTES_OV) + `<div style="display:flex;gap:4mm;margin-top:2mm"><div style="width:96mm">${
        legend(['beam', ['above', 'Край перекрытия 2 этажа (над планом 1 этажа)']]).replace(/<h3>[^<]*<\/h3>/, '<h4>Подоснова — тонким серым</h4>')}</div><div style="width:96mm">${
        legend(['room', 'ctx']).replace(/<h3>[^<]*<\/h3>/, '<h4>&nbsp;</h4>')}</div></div>`, 'notes small') +
      // условные обозначения — в две колонки: справа над штампом место только до 218 мм
      blk(202, 152, 90, legend(['ovDuct', 'ovRiser', 'ovGrille', 'ovFan', 'ovValve'], OV_LEG), 'notes small') +
      blk(295, 152, 90, legend(['ovOut', 'ovFlow', 'ovZone', 'est'], OV_LEG).replace(/<h3>[^<]*<\/h3>/, '<h3>&nbsp;</h3>'), 'notes small') },
  { set: 'ОВ', key: 'ov.axo', title: 'Схема системы ОВ В1 (однолинейная)', scale: '1:50', to: ['vent'], body: s =>
      fig(ovAxo({ scale: s.N }), { x: 0, y: 0, w: 262, h: 142, title: 'Схема системы ОВ В1', scale: s.N }) +
      blk(268, 0, 117, legend(['ovDuctS', 'ovGrilleS', 'ovFan', 'ovValve', 'ovOut', 'ovFlow', 'lvl', ['ctx', 'Стена фасада у отверстий — тонкий серый контур'], 'est'], OV_LEG) + notes('Примечания', OV_NOTES_AXO), 'notes small') +
      blk(0, 146, 196, notes('Как это работает', OV_HOW), 'notes') },
  { set: 'ОВ', key: 'ov.wall', title: 'Стена фасада 2 этажа у отверстий: как найти отверстия, ОВ В1', scale: '1:25', to: ['vent', 'build'], body: s =>
      fig(ovWall({ scale: s.N }), { x: 0, y: 0, w: 262, h: 170, title: 'Стена фасада 2 этажа у отверстий, вид из зала', scale: s.N }) +
      blk(268, 0, 117, notes('Как найти отверстия изнутри', OV_FIND), 'notes small') +
      blk(0, 174, 96, legend(['ovDuct', 'ovFlow', 'ovGrilleS', 'ovFan', 'ovValve', 'ovHole', ['lvl', 'Отметка, м, от чистого пола 2 этажа'], 'beam',
        ['ctx', 'Окно, перила, мебель у стены и коробка Р35 — тонкий серый контур для ориентации'], 'est'], OV_LEG), 'notes small') +
      blk(100, 174, 96, notes('Примечания', OV_NOTES_WALL), 'notes small') },
  { set: 'ОВ', key: 'ov.spec', title: 'Спецификация вентиляции. Расходы воздуха', to: ['vent'], body: s =>
      blk(0, 0, 385, table(['Поз.', 'Наименование и техническая характеристика', 'Тип, марка, обозначение', 'Ед. изм.', 'Кол.', 'Примечание'], specOV(), [12, 150, 40, 16, 16, 151], 'f25') +
        `<div style="display:flex;gap:6mm;margin-top:4mm"><div style="width:196mm"><h4>Решётки: расход воздуха (оценка)</h4>${table(['Поз.', 'Этаж', 'Место', 'Размер, мм', 'Отметка, м', 'м³/ч'], ovGrilleRows(), [14, 12, 96, 22, 32, 20], 'f25 tight')}` +
        `<div class="notes small" style="margin-top:2mm">${notes('Примечания', OV_NOTES_SPEC)}</div></div>` +
        `<div style="width:183mm"><h4>Участки воздуховода</h4>${table(['Участок', 'Ø, мм', 'м³/ч', 'Что это', 'Отметки оси, м', 'Длина, м'], ovSectionRows(), [15, 12, 12, 88, 40, 16], 'f25 tight')}</div></div>`) },

  { set: 'СВН', key: 'svn.plan', title: 'План видеонаблюдения 1 и 2 этажа. Розетки питания камер', scale: '1:50', to: ['cctv', 'elec'], body: svnSheet },
  { set: 'ПС', key: 'ps.plan', title: 'План автономных дымовых пожарных извещателей 1 и 2 этажа', scale: '1:50', to: ['fire'], body: psSheet },
  { set: 'ПЭ', key: 'pe.1', title: 'План эвакуации 1 этажа. Макет для печати', scale: '1:2 к печати 600 × 400', to: ['fire'], body: s => peSheet('ПЭ1', s) },
  { set: 'ПЭ', key: 'pe.2', title: 'План эвакуации 2 этажа. Макет для печати', scale: '1:2 к печати 600 × 400', to: ['fire'], body: s => peSheet('ПЭ2', s) },
  { set: 'ПЭ', key: 'pe.list', title: 'Что напечатать и установить: планы эвакуации, огнетушители, аптечка', scale: '1:100', to: ['fire', 'build'], body: peListSheet },
];

/* номера листов внутри комплектов, «Листов» — на первом листе комплекта */
const codeOf = set => set === OBJ.code ? OBJ.code : `${OBJ.code}-${set}`;
const counts = {};
SHEETS.forEach(s => { if (s.set) { counts[s.set] = (counts[s.set] || 0) + 1; s.no = counts[s.set]; s.code = codeOf(s.set); } });
SHEETS.forEach(s => { if (s.set) { s.first = s.no === 1; s.total = counts[s.set]; } });
const scaleN = str => { const m = /1:(\d+(?:,\d+)?)/.exec(str || ''); return m ? +m[1].replace(',', '.') : undefined; };
SHEETS.forEach(s => { s.N = scaleN(s.scale); });
{ const seen = new Set();                       // ключи листов должны быть уникальны — иначе ссылки {key} врут
  for (const s of SHEETS) { if (!s.key) console.error(`лист без ключа: ${s.title}`); else if (seen.has(s.key)) console.error(`ключ листа повторяется: ${s.key}`); seen.add(s.key); } }
const roomRange = floor => { const n = ROOMS.filter(r => r.floor === floor).map(r => r.n); return n.length > 1 ? `${n[0]}–${n.at(-1)}` : String(n[0] ?? ''); };
function SHEET_LIST(){
  const rows = []; let cur = null;
  for (const s of SHEETS) {
    if (!s.set) { rows.push([OBJ.code, '—', s.title, '—']); continue; }
    if (s.set !== cur) { cur = s.set; if (s.set !== OBJ.code) rows.push({ sub: `${SET_NAMES[s.set] || s.set} — ${s.code}` }); }
    rows.push([s.code, String(s.no), s.title, s.scale || '—']);
  }
  return rows;
}
/* ведомость основных комплектов: одна строка на марку, в порядке альбома */
function SET_ROWS(){
  return [...new Set(SHEETS.map(s => s.set))].filter(k => k && k !== OBJ.code).map(k => [codeOf(k), SET_NAMES[k] || k,
    `${counts[k]} ${plural(counts[k], 'лист', 'листа', 'листов')}${EXTRA_SETS.includes(k) ? '; дополнительная марка (ГОСТ Р 21.101-2026, табл. В.1, прим. 1)' : ''}`]);
}
/* номера листов подряд сжимаются в диапазон «ЭМ-a…ЭМ-b», два подряд — через запятую; листы общей части — «Тверская 19, л. a…b, c» */
function sheetRanges(list){
  const out = [];
  for (const set of [...new Set(list.map(s => s.set))]) {
    const nos = list.filter(s => s.set === set).map(s => s.no), lab = n => set === OBJ.code ? String(n) : `${set}-${n}`, parts = [];
    for (let i = 0; i < nos.length; i++) {
      let j = i; while (j + 1 < nos.length && nos[j + 1] === nos[j] + 1) j++;
      parts.push(j === i ? lab(nos[i]) : `${lab(nos[i])}${j === i + 1 ? ', ' : '…'}${lab(nos[j])}`); i = j;
    }
    out.push(set === OBJ.code ? `${OBJ.code}, л. ${parts.join(', ')}` : parts.join(', '));
  }
  return out.join('; ');
}
/* «Выдача комплектов»: арендодателю — весь альбом; остальным — листы с их ключом в to и общие листы (to: 'all') */
function ISSUE_ROWS(){
  const rows = [['Арендодателю', 'весь альбом']];
  for (const [k, name] of Object.entries(TRADES)) {
    const list = SHEETS.filter(s => s.set && (s.to === 'all' || (Array.isArray(s.to) && s.to.includes(k))));
    if (list.some(s => s.to !== 'all')) rows.push([name, sheetRanges(list)]);
  }
  return rows;
}

/* ---------- сборка страницы ---------- */
const root = document.getElementById('album');
const toc = document.getElementById('toc');
SHEETS.forEach((s, i) => { s.id = 'l' + (i + 1); });
root.innerHTML = SHEETS.map(s => `
  <div class="a3wrap" data-id="${s.id}"><section class="a3" id="${s.id}" aria-label="${esc((s.code || OBJ.code) + ' ' + s.title)}">
    <div class="frame"></div>
    ${s.set ? `<div class="side">${sideStrip()}</div>` : ''}
    <div class="body">${(CUR = s.set ? (s.set === OBJ.code ? `${OBJ.code}, л. ${s.no}` : `${s.set}-${s.no}`) : 'титул', s.body(s))}</div>
    ${s.set ? `<div class="disc">${esc(DISCLAIMER)}</div><div class="tb3">${stamp(s)}</div>` : ''}
    <div class="fmt">Формат А3</div>
  </section></div>`).join('');
toc.innerHTML = SHEETS.map(s => `<li><a href="#${s.id}">${esc(s.set ? `${s.code}, лист ${s.no}` : 'Титул')}</a> — ${esc(s.title)}</li>`).join('');

/* экран: лист вписывается в ширину; нажатие — крупно с прокруткой вбок */
const MM = 96 / 25.4;
function fit(){
  const w = root.clientWidth;                              // ширина без полей страницы
  for (const wr of document.querySelectorAll('.a3wrap')) {
    const k = wr.classList.contains('zoom') ? 1 : Math.min(1, w / (420 * MM));
    wr.style.setProperty('--k', k);
  }
}
root.addEventListener('click', e => {
  if (e.target.closest('a')) return;
  const wr = e.target.closest('.a3wrap'); if (!wr) return;
  wr.classList.toggle('zoom'); fit();
});
addEventListener('resize', fit); fit();
/* печать. iPhone и iPad (там любой браузер — Safari внутри) печатают не на A3 из @page, а на бумагу из настроек
   телефона, и ужимают лист не больше чем вдвое — метка wk-ios включает в docs.css уменьшение листа только для печати.
   GestureEvent есть только в Safari; maxTouchPoints > 0 отделяет iPhone и iPad от Mac. На экране метка ничего не меняет. */
if ('GestureEvent' in window && navigator.maxTouchPoints > 0) document.documentElement.classList.add('wk-ios');
document.getElementById('print').addEventListener('click', () => {
  // шрифты ещё грузятся — дождаться, иначе строки таблиц выйдут другой высоты
  if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => print(), () => print());
  else print();
});
const nSh = SHEETS.length;
document.getElementById('count').textContent = `${nSh} ${plural(nSh, 'лист', 'листа', 'листов')} A3`;
