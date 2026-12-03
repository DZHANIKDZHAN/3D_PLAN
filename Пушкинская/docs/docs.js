/* Альбом эскизного проекта: листы A3 с рамкой и основной надписью (форма 3 ГОСТ Р 21.101).
   Все чертежи и таблицы строятся из data/ теми же функциями, что и сайт: правка данных меняет и альбом.
   Листы, комплекты (марки) и их порядок — в массиве SHEETS внизу. */
import { planF1, planF2, sectionA, sectionB, planBar, elevGuest } from '../js/plans.js';
import { elecPlan, singleLine, vkPlan1, vkPlan2, barWall, gbPlan, gbBack, gbSection, furnSheet, facadeSign, transomNode, legendSymbol } from '../js/sheets.js';
import { SOCKETS, LIGHTS, LIGHT_IDS, SWITCHES, GROUPS, PHASES, TOTAL, WARNINGS, PANEL, supply, wiring } from '../js/engineering.js';
import { BAR_ITEMS, GUEST, TABLES1 } from '../js/bar.js';
import { AREA1, AREA2, AREA_STORE, m2, H1, W2, D } from '../js/geometry.js';
import { barLine, counterTop, equipment } from '../data/oborudovanie.js';
import { furniture, models } from '../data/mebel.js';
import { fixtures, pipes } from '../data/santehnika.js';
import { partitions, newDoors, curtains, finishes } from '../data/otdelka.js';
import { NORMS, NOTES_EM, NOTES_EO, NOTES_VK, QUESTIONS, PROJECT } from './tekst.js';

const EQ_TV = equipment.find(e => e.kind === 'tv' && e.wall === 'flight') || { z0: 0 };
const OBJ = { code: 'ПУШ-2026', name: `${PROJECT.object}. ${PROJECT.address}`, stage: 'Э' };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n2 = v => String(Math.round(v * 100) / 100).replace('.', ',');
const hz = z => `${z >= 0 ? '+' : '−'}${(Math.abs(z) / 100).toFixed(3).replace('.', ',')}`;

/* ---------- блоки листа (мм от левого верхнего угла рабочего поля 385 × 277) ---------- */
const SCALES = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200];
function fig(svg, { x, y, w, h, title, cm = true, scale }){
  const m = svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/);
  const vw = +m[3], vh = +m[4], head = title ? 7 : 0;
  let W, H, N = scale;
  if (cm) {
    N = N || SCALES.find(s => vw * 10 / s <= w && vh * 10 / s <= h - head) || 200;
    W = vw * 10 / N; H = vh * 10 / N;
  } else { const k = Math.min(w / vw, (h - head) / vh); W = vw * k; H = vh * k; }
  const t = title ? `<div class="ftitle">${esc(title)}${cm ? ` <span>М 1:${N}</span>` : ''}</div>` : '';
  return `<div class="blk fig" style="left:${x}mm;top:${y}mm;width:${w}mm">${t}${svg.replace('<svg ', `<svg style="width:${W.toFixed(1)}mm;height:${H.toFixed(1)}mm" `)}</div>`;
}
const blk = (x, y, w, html, cls = '') => `<div class="blk ${cls}" style="left:${x}mm;top:${y}mm;width:${w}mm">${html}</div>`;
function table(head, rows, widths, cls = ''){
  const cg = widths ? `<colgroup>${widths.map(w => `<col style="width:${w}mm">`).join('')}</colgroup>` : '';
  return `<table class="tb ${cls}">${cg}<thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${
    rows.map(r => r.sub ? `<tr class="sub"><td colspan="${head.length}">${esc(r.sub)}</td></tr>` : `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
const notes = (title, items, start = 1) => `<h4>${esc(title)}</h4><ol class="nt" start="${start}">${items.map(i => `<li>${esc(i)}</li>`).join('')}</ol>`;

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
function socketRows(floor){
  return SOCKETS.filter(s => s.floor === floor).map(s => [s.id, `${s.n || 1}${s.spare ? ` (${s.spare} зап.)` : ''}${s.usb ? ` + ${s.usb} USB` : ''}`, hz(s.z),
    s.kind === 'power' ? '32 А, IP44' : s.ip44 ? 'IP44' : s.mount === 'outside' ? 'IP65' : 'IP20', s.group, s.for || s.users.join(', '), n2(s.kw)]);
}
function lightRows(floor){
  const r = LIGHTS.filter(l => l.floor === floor).map(l => [l.id, l.name, l.kind === 'cove' ? `${n2((l.x1 - l.x0) / 100)} м` : l.len ? `${l.len} см` : '1',
    l.power, l.mount === 'soffit' ? 'низ марша' : l.z ? hz(l.z) : 'потолок', 'гр.10', l.note || '']);
  return r.concat(SWITCHES.filter(s => s.floor === floor).map(s => [s.id, `${s.name}, ${s.keys} кл.`, '1', '—', hz(s.z), 'гр.10', s.to]));
}
function loadRows(){
  const rows = [];
  for (const s of SOCKETS) {
    const items = (s.src || []).map(id => [...barLine.items, ...counterTop, ...equipment, ...fixtures].find(i => i.id === id) || { id, name: s.users[0], power: s.kw });
    for (const it of items) rows.push([it.id, it.name + (it.model ? ` ${it.model}` : ''), n2(it.power ?? 0), '~230 В, 1ф', s.group, s.id, it.note ? it.note.slice(0, 60) : '']);
    if (s.load) rows.push(['—', `${s.for || 'розетки'} (резерв нагрузки)`, n2(s.load), '~230 В, 1ф', s.group, s.id, 'оценка']);
  }
  rows.push(['—', `Освещение: ${TOTAL.lights} светильников`, n2(TOTAL.lightKw), '~230 В, 1ф', 'гр.10', LIGHT_IDS, 'оценка по типовым светильникам']);
  return rows;
}
const len3 = pts => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0);

function specEM(){
  const g = GROUPS.filter(x => !x.spare);
  const cnt = f => GROUPS.filter(f).length;
  const sock = f => SOCKETS.filter(f).reduce((s, x) => s + (x.n || 1), 0);
  const kinds = {};
  for (const l of LIGHTS) { const k = `${l.name}|${l.power}`; kinds[k] = (kinds[k] || 0) + 1; }
  const cove = LIGHTS.filter(l => l.kind === 'cove').reduce((s, l) => s + (l.x1 - l.x0) / 100, 0);
  const cab = TOTAL.cableBySection;
  const ins = Math.ceil(TOTAL.cableM / 0.45 * 1.1);
  const mods = 3 + 4 + 2 * cnt(x => /диф/.test(x.rcd)) + cnt(x => !/диф/.test(x.rcd)) + 2;   // QF1, FV1, АВДТ по 2 модуля, KT1
  let p = 0; const P = () => String(++p);
  return [
    { sub: 'Щит ЩР-1 и аппараты' },
    [P(), `Щит распределительный навесной, металлический, IP31, не менее ${Math.ceil(mods / 12) * 12} модулей, с шинами N и PE и ГЗШ`, 'ЩР-1; ГОСТ IEC 61439-3-2015', 'шт.', '1', 'место — см. вопросы'],
    [P(), 'Главный автоматический выключатель 3P, C25 А, 6 кА', 'QF1; ГОСТ IEC 60898-1-2020', 'шт.', '1', 'номинал — по техусловиям'],
    [P(), 'Устройство защиты от импульсных перенапряжений классов I+II+III, 3P+N', 'FV1; ГОСТ IEC 61643-11-2013', 'шт.', '1', 'СП 6.13130.2025, п. 7.25'],
    ...[20, 16, 10].map(a => [P(), `Автоматический выключатель дифференциального тока (дифавтомат) 1P+N, C${a} А, 30 мА, тип A, 6 кА`, 'QFD; ГОСТ IEC 61009-1-2020', 'шт.', String(cnt(x => /диф/.test(x.rcd) && x.rating === a)), a === 10 ? 'в т. ч. освещение — СП 256, п. 10.13' : a === 16 ? 'в т. ч. резерв гр.13' : '']).filter(r => r[4] !== '0'),
    ...(cnt(x => !/диф/.test(x.rcd) && !x.spare) ? [[P(), 'Выключатель автоматический 1P, C10 А, 6 кА', 'QF; ГОСТ IEC 60898-1-2020', 'шт.', String(cnt(x => !/диф/.test(x.rcd) && !x.spare)), '']] : []),
    [P(), 'Реле времени астрономическое на DIN-рейку — вывеска', 'KT1', 'шт.', '1', ''],
    { sub: 'Розетки и выключатели (открытая установка)' },
    [P(), 'Розетка 2P+PE 16 А, открытой установки', 'ГОСТ 30988.1-2020', 'гнёзд', String(sock(s => !s.ip44 && s.kind !== 'power' && (!s.mount || s.mount === 'wall' || s.mount === 'rail'))), 'блоки по 1–4 гнезда'],
    [P(), 'Розетка 2P+PE 16 А, IP44, открытой установки', 'ГОСТ 30988.1-2020', 'гнёзд', String(sock(s => s.ip44)), 'у мойки и рабочих столов'],
    [P(), 'Розетка 2P+PE 32 А, IP44 (промышленная) или клеммная коробка', 'ГОСТ IEC 60309-2-2016', 'шт.', String(SOCKETS.filter(s => s.kind === 'power').length), 'кофемашина, по паспорту'],
    [P(), 'Блок розеток 2P+PE 16 А в мебель, 10 гнёзд', 'Р9', 'шт.', '1', 'в гостевом баре под кассой'],
    [P(), 'Блок встраиваемый в столешницу: 2 розетки 2P+PE + 2 USB', 'Р24', 'шт.', '1', 'большой стол'],
    [P(), 'Коробка уличная IP65 для подключения вывески', 'Р17', 'шт.', '1', ''],
    ...Object.entries(SWITCHES.reduce((m, s) => { m[s.keys] = (m[s.keys] || 0) + 1; return m; }, {})).map(([k, c]) => [P(), `Выключатель ${k}-клавишный, открытой установки`, '—', 'шт.', String(c), '']),
    { sub: 'Проводка' },
    ...Object.entries(cab).map(([s, m]) => [P(), `Ретро-кабель медный в общей оплётке 3×${String(s).replace('.', ',')} мм² (L, N, PE), исполнение нг(А)-HF`, 'ГОСТ 31565-2012', 'м', String(m), 'длина — оценка по трассам +10 %; ПУЭ 7.1.39']),
    [P(), 'Изолятор керамический (ролик) или скоба для открытой прокладки кабеля', '—', 'шт.', String(ins), 'шаг — в проекте (СП 76.13330.2016, п. 6.3.3)'],
    [P(), 'Коробка распаечная накладная с клеммными зажимами', '—', 'шт.', String(SOCKETS.length + SWITCHES.length + 6), 'оценка'],
    [P(), 'Труба изоляционная негорючая для прохода через стену и перекрытие, с заделкой', '—', 'компл.', '1', 'ПУЭ 2.1.58; проход на 2 этаж'],
    [P(), 'Проводник уравнивания потенциалов медный, жёлто-зелёный, 6 мм² и 4 мм²', '—', 'компл.', '1', 'основное и дополнительное уравнивание'],
    { sub: 'Светильники' },
    ...Object.entries(kinds).filter(([k]) => !/Подсветка/.test(k)).map(([k, c]) => { const [nm, pw] = k.split('|'); return [P(), `${nm}, ${pw} Вт`, '—', 'шт.', String(c), nm.includes('Эдисона') ? 'патрон, шнур, лампа LED-филамент' : '']; }),
    [P(), 'Лента светодиодная оранжевая в алюминиевом профиле, 10 Вт/м, с блоком питания', 'Л14, Л15', 'м', n2(cove), 'по верху длинных стен 2 этажа'],
  ];
}
function specVK(){
  const by = {};
  for (const p of pipes) { const k = `${p.sys}|${p.d}`; by[k] = (by[k] || 0) + len3(p.points) / 100; }
  const nm = { 'В1': 'Труба водопровода холодной воды', 'К1': 'Труба канализации самотёчной', 'К1н': 'Труба напорной канализации от насосной установки' };
  let p = 0; const P = () => String(++p);
  return [
    ...fixtures.filter(f => f.type !== 'riser').map(f => [P(), f.name, f.id, 'шт.', '1', (f.note || '').slice(0, 70)]),
    ...Object.entries(by).map(([k, m]) => { const [s, d] = k.split('|'); return [P(), `${nm[s]} ${s}, Ø${d}`, s, 'м', String(Math.ceil(m * 1.15)), 'длина — оценка +15 %']; }),
    [P(), 'Отверстие в площадке лестницы для стояка В1 и К1н, с гильзами и заделкой', '—', 'шт.', '1', 'в углу, согласовать'],
    [P(), 'Фасонные части, крепления, запорная арматура на ответвлениях', '—', 'компл.', '1', ''],
  ];
}
function specTX(){
  let p = 0; const P = () => String(++p);
  const desc = it => [it.power ? `${n2(it.power)} кВт` : '', it.water ? 'вода' : '', it.drain ? 'слив' : ''].filter(Boolean).join(', ');
  return [
    { sub: 'Линия бара у задней стены' },
    ...BAR_ITEMS.map(it => [it.id, `${it.name}, ${n2(it.length)}×${n2(it.depth)}×${n2(it.h)}`, it.model || '', 'шт.', '1', desc(it)]),
    { sub: 'Оборудование на столешницах' },
    ...counterTop.map(it => [it.id, it.name, it.model || '', 'шт.', '1', desc(it)]),
    { sub: 'Гостевой бар, залы и склад' },
    ['—', `Витрина кондитерская встраиваемая ${GUEST.vit.model}`, 'Carboma', 'шт.', '1', `${n2(GUEST.vit.power || 0.5)} кВт`],
    ...equipment.filter(e => e.kind !== 'load').map(e => [e.id, e.name, e.model || '', 'шт.', '1', desc(e)]),
  ];
}
function specAI(){
  const cnt = {};
  for (const f of furniture) {
    const k = f.type === 'table' ? `${f.name} ${f.w}×${f.d}${f.h ? `, h ${f.h}` : ''}` : f.type === 'shelf' ? `Стеллаж, глубина ${f.w}` : `${f.name}`;
    const key = `${k}|${f.model || ''}|${f.floor}`;
    cnt[key] = (cnt[key] || 0) + (f.type === 'shelf' ? f.d / 100 : 1);
  }
  let p = 0; const P = () => String(++p);
  return [
    [P(), `Гостевой бар: металлокаркас, лицевой лист графит/сталь, столешница под чёрный мрамор ${GUEST.length}×${GUEST.top.depth}×${GUEST.height}`, 'по чертежам листа АИ-2', 'шт.', '1', 'изготовление на заказ'],
    ...Object.entries(cnt).map(([k, c]) => { const [nm, model, fl] = k.split('|'); return [P(), `${nm} (${fl} этаж)`, model.slice(0, 60), nm.startsWith('Стеллаж') ? 'м' : 'шт.', n2(c), '']; }),
    ...curtains.map(c => [P(), `Шторы от пола до потолка, ${c.note}`, c.id, 'компл.', '1', 'по стене склада со стороны зала']),
  ];
}

/* ---------- листы ---------- */
const W = 385, Hh = 277, TB = 222;          // рабочее поле и верх зоны основной надписи
const SHEETS = [
  { set: null, title: 'Титульный лист', body: () => `
    <div class="title-page">
      <p class="tp-org">${esc(PROJECT.tenant)}</p>
      <p class="tp-obj">${esc(PROJECT.object)}</p>
      <p class="tp-addr">${esc(PROJECT.address)}</p>
      <h1>Эскизный проект</h1>
      <p class="tp-sub">Перепланировка, расстановка оборудования и мебели, электроснабжение, водоснабжение и канализация</p>
      <p class="tp-code">${OBJ.code}</p>
      <p class="tp-lease">к ${esc(PROJECT.lease)}</p>
      <div class="tp-sign">
        <div><b>СОГЛАСОВАНО</b><br>Арендодатель: ${esc(PROJECT.landlord)}<br>Генеральный директор<br><span class="ln s"></span> / <span class="ln m"></span> /<br>«___» ____________ 20___ г.&nbsp;&nbsp; М. П.</div>
        <div><b>УТВЕРЖДАЮ</b><br>Арендатор: ${esc(PROJECT.tenant)}<br>Генеральный директор<br><span class="ln s"></span> / ${esc(PROJECT.approverFull)} /<br>«___» ____________ 20___ г.&nbsp;&nbsp; М. П.</div>
      </div>
      <p class="tp-disc">${esc(DISCLAIMER)}</p>
      <p class="tp-year">2026</p>
    </div>` },
  { set: OBJ.code, title: 'Лист согласования', body: () => {
      const items = [
        'Перепланировка 2 этажа: новая стена П1 (санузел), новая дверь Д1 в склад шириной 90, шторы вдоль стены склада.',
        'Отверстие в площадке лестницы в углу у мойки — для труб воды и канализации и кабеля на 2 этаж.',
        'Трубы воды и напорной канализации открыто по задней стене 2 этажа на +0,100, в коробе над маршем.',
        'Открытая проводка ретро-кабелем на керамических изоляторах, без штробления стен; щит ЩР-1 и его место.',
        'Электроснабжение 3 фазы × 5 кВт = 15 кВт; расчётная нагрузка — по листу ЭМ-5.',
        'Вывеска «Coffee Exchange» на фасаде над входом; ввод питания сквозь стену над фрамугой.',
        'LED-дисплей во фрамуге над дверью изнутри — без сверления и без крепления к раме и стеклу.',
        'Крепление к стенам телевизоров, неоновой надписи «Coffee Exchange» над лестницей, светильников и стеллажей.',
        'Здание — выявленный объект культурного наследия (договор, п. 1.8): работы по фасаду, стенам и перекрытиям — после согласования с органом охраны наследия.',
      ];
      const signer = (role, org, name) => `<div class="ag-sign"><b>${role}</b><br>${esc(org)}<br>Генеральный директор<br><br>
        <span class="ln s"></span> / ${name ? esc(name) : '<span class="ln m"></span>'} /<br>«___» ____________ 20___ г.&nbsp;&nbsp;&nbsp; М. П.</div>`;
      return blk(0, 0, 385, `<h3>Лист согласования эскизного проекта</h3>
        <p class="ag-lead">Стороны ${esc(PROJECT.lease)} рассмотрели эскизный проект ${OBJ.code} (${esc(PROJECT.object)}, ${esc(PROJECT.address)}) в составе листов по ведомости и согласовывают решения, перечисленные ниже. Согласование эскиза не заменяет проектную документацию, согласования с надзорными органами и не изменяет условия договора аренды.</p>
        ${table(['№', 'Решение', 'Согласовано (подпись арендодателя)'], items.map((t, i) => [String(i + 1), t, '']), [10, 285, 90], 'f25 ag')}`, 'notes') +
        blk(0, 150, 200, `<h4>Замечания арендодателя</h4><div class="ag-lines"><span></span><span></span><span></span><span></span></div>`) +
        blk(0, 196, 100, signer('АРЕНДОДАТЕЛЬ', PROJECT.landlord, '')) + blk(105, 196, 100, signer('АРЕНДАТОР', PROJECT.tenant, PROJECT.approverFull));
    } },
  { set: OBJ.code, title: 'Общие данные', body: () => blk(0, 0, 190, `<h3>Ведомость листов</h3>${table(['Обозначение', 'Лист', 'Наименование'], SHEET_LIST(), [34, 12, 144], 'f25')}`) +
      blk(196, 0, 189, `<h3>Ведомость ссылочных документов</h3>${table(['Обозначение', 'Наименование'], NORMS.map(n => [n[0], n[1]]), [50, 139], 'f22')}`) },
  { set: OBJ.code, title: 'Общие указания', body: () => blk(0, 140, 190, notes('Исходные данные', [
        `Обмеры владельца от 27.11.2026, разметка и решения владельца 02–03.12.2026.`,
        `Площадь: 1 этаж ${m2(AREA1)} м², 2 этаж ${m2(AREA2)} м² (склад ${m2(AREA_STORE)} м²). Высота 1 этажа до пола 2 этажа ${H1} см, стены 2 этажа ${W2} см.`,
        `Электроснабжение: ${supply.phases} фазы × ${supply.kwPerPhase} кВт = ${TOTAL.limit} кВт, ~${supply.voltage}/400 В.`,
        `Ввод воды и канализации — на 2 этаже у торцевой стены (положение по фото).`,
        `Отделка: стены — ${finishes.find(f => f.surface === 'steny')?.note}, потолок — ${finishes.find(f => f.surface === 'potolok')?.note}.`,
      ]), 'notes') + blk(0, 0, 190, notes('Общие указания', [
        'Альбом — эскизный проект для обсуждения с собственником помещения и подрядчиками. Для производства работ нужен проект проектной организации (электроснабжение, водопровод и канализация, при необходимости — перепланировка).',
        'Размеры — в сантиметрах, высоты — в метрах от чистого пола своего этажа (+1,100). Размеры, не подтверждённые обмером, отмечены как оценка и уточняются по месту.',
        'Оси: X — вдоль фасада слева направо (от входа лицом внутрь), Y — вглубь от фасада.',
        'Оборудование, мощности и подключения — по данным владельца и карточкам производителей. Перед монтажом сверить с паспортами.',
        'Чертежи построены по одной модели с 3D: https://dzhanikdzhan.github.io/3D_PLAN/Пушкинская/',
        'Шрифты листов — экранные (IBM Plex). Отличие от шрифта по ГОСТ 2.304 допускается для эскиза.',
        'Пустые графы основной надписи (фамилии, подписи, даты, организация) заполняются от руки.',
      ]), 'notes') + blk(196, 0, 189, `<h3>Состав помещений</h3>${table(['№', 'Помещение', 'Площадь, м²', 'Примечание'], [
        ['1', 'Зал и бар 1 этажа, тамбур, лестница', m2(AREA1), ''],
        ['2', 'Зал 2 этажа', m2(AREA2 - AREA_STORE), 'включая второй свет'],
        ['3', 'Склад', m2(AREA_STORE), 'с санузлом за новой стеной П1'],
      ], [10, 85, 30, 64], 'f25')}<h3>Перепланировка</h3>${table(['Поз.', 'Что', 'Примечание'], [
        ...partitions.map(p => [p.id, `Новая стена, толщина ${p.t} см, ${p.room}`, p.entry]),
        ...newDoors.map(d => [d.id, `Новая дверь в склад, ширина ${d.width} см`, d.note]),
      ], [14, 70, 105], 'f25')}`) },
  { set: OBJ.code, title: 'Условные обозначения', body: () => {
      const L = [
        ['sock', 'Розетка 2P+PE открытой установки (ГОСТ 21.210, табл. 5, п. 8в)'], ['sockW', 'То же, IP44 (табл. 5, п. 10б)'],
        ['sockP', 'Розетка силовая 32 А, IP44 (кофемашина)'], ['sockB', 'Блок розеток в мебели или столешнице'],
        ['switch', 'Выключатель открытой установки (табл. 5, п. 2а; черточки — число клавиш)'], ['panel', 'Щит распределительный ЩР-1 (табл. 4, п. 5)'],
        ['cable', 'Кабели групп открыто на изоляторах: каждая группа — своя линия, на общем участке — параллельные линии с номерами групп (табл. 3, п. 2.1–2.2)'], ['cableL', 'Сеть освещения гр.10 (трасса — по месту)'],
        ['drop', 'Опуск и подъём проводки (табл. 3, п. 3.2 и 3.1)'], ['ceiling', 'Светильник светодиодный (табл. 7, п. 3); подвес и высота — в подписи'],
        ['edison', 'Лампа Эдисона в подвесном патроне (табл. 7, п. 15б)'],
        ['strip', 'Светильник линейный светодиодный (табл. 7, п. 6)'], ['track', 'Трековый светильник: шинопровод со спотами — дополнительный знак (п. 4.7)'], ['cove', 'Лента светодиодная в профиле — дополнительный знак (п. 4.7)'], ['tv', 'Телевизор на стене'],
        ['pB', 'В1 — водопровод хозяйственно-питьевой (ГОСТ 21.206)'], ['pK', 'К1 — канализация бытовая самотёчная'], ['pKn', 'К1н — канализация напорная от насосной установки'],
        ['pump', 'Насосная установка (сололифт)'], ['filt', 'Фильтр для воды'],
      ];
      const half = Math.ceil(L.length / 2), cell = ([k, t]) => `<tr><td class="sym">${legendSymbol(k)}</td><td>${esc(t)}</td></tr>`;
      return blk(0, 0, 190, `<h3>Условные обозначения</h3><table class="tb lgd">${L.slice(0, half).map(cell).join('')}</table>`) +
        blk(196, 0, 189, `<h3>&nbsp;</h3><table class="tb lgd">${L.slice(half).map(cell).join('')}</table>`) +
        blk(196, 140, 189, notes('Подписи у розеток', ['Р1·3 — номер розетки и число гнёзд в блоке.', 'гр.4 +1,100 — группа щита и высота центра розетки от чистого пола.', 'IP44 — влагозащищённое исполнение; 32 А — силовая розетка.']), 'notes');
    } },
  { set: OBJ.code, title: 'Решения для согласования и открытые вопросы', body: () => blk(0, 0, 385, notes('Что нужно решить до начала работ', [...QUESTIONS, ...WARNINGS]), 'notes two') },

  { set: 'АР', title: 'Обмерный план 1 этажа', body: () => fig(planF1(), { x: 0, y: 0, w: 260, h: TB, title: 'План 1 этажа' }) +
      blk(268, 0, 117, notes('Примечания', ['Размеры — по обмеру владельца 27.11.2026.', 'Кладовка под нижним маршем: часть стенки демонтируется для прохода к бару (см. размер «проход»).', 'Щит ЩР-1 — существующий, положение по фото.']), 'notes') },
  { set: 'АР', title: 'Обмерный план 2 этажа. Перепланировка', body: () => fig(planF2(), { x: 0, y: 0, w: 385, h: TB - 5, title: 'План 2 этажа' }) +
      blk(0, TB + 1, 198, notes('Перепланировка', [...partitions.map(p => `${p.id}: новая стена толщиной ${p.t} см от стенки склада до задней стены — ${p.room}. ${p.entry}.`),
        ...newDoors.map(d => `${d.id}: новый дверной проём в стенке склада, ширина ${d.width} см.`), ...curtains.map(c => `${c.id}: шторы от пола до потолка вдоль стены склада, два полотна встык у двери.`),
        ...equipment.filter(e => e.floor === 2 && (e.kind === 'neon' || e.kind === 'tv')).map(e => `${e.id}: ${e.name} — ${e.note}.`)]), 'notes') },
  { set: 'АР', title: 'Разрезы А–А и Б–Б', body: () => fig(sectionA(), { x: 0, y: 0, w: 255, h: TB, title: 'Разрез А–А' }) + fig(sectionB(), { x: 262, y: 0, w: 123, h: TB, title: 'Разрез Б–Б' }) },
  { set: 'АР', title: 'Вход: вывеска «Coffee Exchange» и LED-дисплей во фрамуге', body: () => fig(facadeSign(), { x: 0, y: 0, w: 225, h: TB, title: 'Фасад у входа' }) +
      fig(transomNode(), { x: 232, y: 0, w: 153, h: 96, title: 'Узел 1' }) +
      blk(232, 102, 153, notes('Вывеска «Coffee Exchange»', ['Объёмные световые буквы, оранжевые, 2 строки, около 175 × 70 см — оценка по фото владельца; над входом по центру остеклённого блока.',
        'Питание — гр.12 щита ЩР-1 через реле времени KT1; ввод — сквозь стену над фрамугой в уличную коробку IP65 (Р17) за буквами, не через раму.',
        'Крепление — к стене фасада. Размещение и вид согласовать с собственником здания и по местным правилам размещения вывесок.']) +
        notes('LED-дисплей во фрамуге', ['8 модулей 320 × 160 мм: 4 в длину, 2 в высоту — 128 × 32 см, почти во всё стекло фрамуги (стекло ~130 × 45 — оценка, замерить).',
        'Изнутри, в коробе за стеклом с зазором 1–2 см. Раму и стекло не сверлить и не нагружать: короб держится на распорной штанге между откосами, на опорах или держателях; монтажный скотч — только к откосу, не к стеклу.',
        'Питание — розетка Р18 (гр.12) на правом откосе тамбура; в коробе контроллер и блоки питания, вентиляционные отверстия, доступ изнутри.'], 4), 'notes small') },

  { set: 'АР', title: 'Вход: визуализация вывески и LED-дисплея', body: () =>
      blk(0, 0, 166, `<div class="ftitle">Визуализация владельца</div><img class="photo" src="img/vhod-vyveska.webp" alt="Фасад у входа: вывеска «Coffee Exchange» над дверью и LED-дисплей во фрамуге" style="width:166mm;height:221mm">`) +
      blk(176, 0, 209, notes('К визуализации', [
        'Фото фасада у входа с вывеской и дисплеем — как задумано владельцем (03.12.2026). Это иллюстрация, размеры — по листу «Вход: вывеска и LED-дисплей во фрамуге».',
        'Вывеска «Coffee Exchange»: оранжевые объёмные световые буквы в 2 строки над входом, по центру остеклённого блока.',
        'LED-дисплей во фрамуге над дверью: 8 модулей 320 × 160 мм (4 × 2), изнутри, в коробе; раму и стекло не сверлить.',
        'Остеклённый блок входа: дверь слева, узкое вертикальное окно справа, фрамуга над ними.',
        'Здание — выявленный объект культурного наследия: вид вывески и её место согласовать с арендодателем и органом охраны наследия.',
      ]), 'notes') },
  { set: 'ТХ', title: 'Расстановка оборудования бара', body: () => fig(planBar(), { x: 0, y: 0, w: 250, h: TB, title: 'Барная зона 1 этажа, вид сверху' }) +
      blk(256, 0, 129, notes('Примечания', ['Оборудование стоит вдоль задней стены под верхним маршем; порядок слева направо — как в спецификации ТХ.', `Проход бариста между линией бара и гостевым баром — ${Math.round(GUEST.front - GUEST.yBack)} см.`,
        'Рабочие столы Р1, Р2 — у левой стены, под нижним маршем.', 'Зазор за оборудованием для труб и вентиляции агрегатов — уточнить по паспортам (см. вопросы).']), 'notes') },
  { set: 'ТХ', title: 'Развёртка задней стены бара', body: () => fig(barWall(), { x: 0, y: 0, w: 268, h: TB, title: 'Задняя стена 1 этажа, вид из зала' }) +
      blk(276, 0, 109, notes('Что на стене', ['Розетки над столешницами — на +1,100, у пола — на +0,300.', 'Магистраль кабеля — на +2,000, спуски к розеткам вертикально.', `Телевизоры-меню 43″ — на раме у края марша, над баристами, низ ${hz(EQ_TV.z0)}; трековый свет за ними — по низу марша.`, 'Вода В1 после фильтра — вдоль стены на +0,150, отводы к ринзеру, кофемашине, льдогенератору, бойлеру.']), 'notes') },
  { set: 'ТХ', title: 'Спецификация оборудования', body: () => blk(0, 0, 385, table(['Поз.', 'Наименование и техническая характеристика', 'Тип, марка', 'Ед. изм.', 'Кол.', 'Подключение, примечание'], specTX(), [16, 140, 70, 16, 14, 129])) },

  { set: 'АИ', title: 'Мебель 2 этажа. Виды', body: () => fig(furnSheet(), { x: 0, y: 0, w: 385, h: TB - 4, title: 'Модели мебели: спереди, сбоку, сверху' }) },
  { set: 'АИ', title: 'Гостевой бар. Чертежи для изготовления', body: () =>
      fig(gbPlan(), { x: 0, y: 0, w: 165, h: 92, title: 'Вид сверху', scale: 20 }) + fig(gbSection(), { x: 172, y: 0, w: 80, h: 92, title: 'Разрез', scale: 20 }) +
      fig(elevGuest(), { x: 0, y: 96, w: 190, h: 124, title: 'Вид со стороны гостя', scale: 20 }) + fig(gbBack(), { x: 196, y: 96, w: 189, h: 124, title: 'Вид со стороны бариста', scale: 20 }) +
      blk(258, 0, 127, notes('Для изготовления', ['Каркас — металл, лицевой лист графит/сталь; столешница под чёрный мрамор, свес к гостю 10 см с оранжевой LED-подсветкой.', 'Со стороны бариста дверец нет: открытые полки на высотах ' + GUEST.inside.shelves.join(' и ') + ' см.',
        'Под отверстием урны — бак, вынимается со стороны бариста; рукав от отверстия до бака.', 'В нише кассы — полка под роутер и мини-ПК, блок из 10 розеток (Р9).', `Витрина Carboma отодвинута за лицевой лист: перед её нижним корпусом — металлический лист в одной плоскости со стойкой, без выступа; стекло витрины — на ${Math.round(GUEST.vit.y0 - GUEST.yTop)} см глубже края столешницы. Размеры ниши сверить по паспорту витрины.`, 'Высота стойки и толщина столешницы — оценка.']), 'notes small') },
  { set: 'АИ', title: 'Спецификация мебели', body: () => blk(0, 0, 385, table(['Поз.', 'Наименование и техническая характеристика', 'Тип, модель', 'Ед. изм.', 'Кол.', 'Примечание'], specAI(), [14, 150, 110, 16, 16, 79])) },

  { set: 'ЭО', title: 'План освещения 1 этажа', body: () => fig(elecPlan(1, 'eo'), { x: 0, y: 0, w: 200, h: 274, title: 'Освещение 1 этажа' }) +
      blk(206, 0, 179, `<h3>Светильники и выключатели</h3>${table(['Поз.', 'Наименование', 'Кол.', 'Вт', 'Высота', 'Гр.', 'Примечание'], lightRows(1), [11, 44, 12, 9, 15, 12, 76], 'f25')}` +
        `<div class="notes small" style="margin-top:6mm">${notes('Указания', NOTES_EO)}</div>`) },
  { set: 'ЭО', title: 'План освещения 2 этажа', body: () => fig(elecPlan(2, 'eo'), { x: 0, y: 0, w: 385, h: 130, title: 'Освещение 2 этажа' }) +
      blk(0, 134, 385, table(['Поз.', 'Наименование', 'Кол.', 'Вт', 'Высота', 'Гр.', 'Примечание'], lightRows(2), [12, 60, 16, 10, 18, 14, 255], 'f25')) },

  { set: 'ЭМ', title: 'Общие данные. Указания по монтажу и испытаниям', body: () => blk(0, 0, 385, notes('Общие указания', NOTES_EM), 'notes two') },
  { set: 'ЭМ', title: 'План розеток и силовых сетей 1 этажа', body: () => fig(elecPlan(1, 'em'), { x: 0, y: 0, w: 200, h: 274, title: 'Розетки и сети 1 этажа' }) +
      blk(206, 0, 179, `<h3>Розетки</h3>${table(['№', 'Гнёзд', 'Высота', 'IP', 'Гр.', 'Потребители', 'кВт'], socketRows(1), [11, 22, 15, 16, 12, 89, 12], 'f25')}`) },
  { set: 'ЭМ', title: 'План розеток и силовых сетей 2 этажа', body: () => fig(elecPlan(2, 'em'), { x: 0, y: 0, w: 385, h: 160, title: 'Розетки и сети 2 этажа' }) +
      blk(0, 164, 385, table(['№', 'Гнёзд', 'Высота', 'IP', 'Гр.', 'Потребители', 'кВт'], socketRows(2), [14, 34, 18, 18, 14, 270, 17], 'f25')) },
  { set: 'ЭМ', title: `Щит ${PANEL.id}. Однолинейная схема`, body: () => fig(singleLine(), { x: 0, y: 0, w: 385, h: TB - 12, cm: false }) },
  { set: 'ЭМ', title: 'Таблица электрических нагрузок', body: () => blk(0, 0, 268, `<h3>Потребители</h3>${table(['Поз.', 'Потребитель', 'Р, кВт', 'Сеть', 'Гр.', 'Розетка', 'Примечание'], loadRows(), [12, 86, 14, 22, 13, 15, 106], 'f22')}`) +
      blk(274, 0, 111, `<h3>Распределение по фазам</h3>${table(['Фаза', 'Группы', 'Руст', 'Рр', 'Iр, А'], [...PHASES.map(p => [p.phase, p.groups.join(', '), n2(p.kw), n2(p.demand), n2(p.amps)]), ['Итого', '', n2(TOTAL.kw), n2(TOTAL.demand), '']], [11, 52, 15, 15, 18], 'f25')}` +
        notes('Вывод', [`Расчётная мощность ${n2(TOTAL.demand)} кВт при разрешённой ${TOTAL.limit} кВт; самая загруженная фаза — ${n2(Math.max(...PHASES.map(p => p.demand)))} кВт при ${supply.kwPerPhase} кВт.`,
          ...WARNINGS, 'Кс — оценка эскиза; проектировщик принимает коэффициенты спроса по СП 256.1325800.2016.']), 'notes small') },
  { set: 'ЭМ', title: 'Спецификация оборудования, изделий и материалов', body: () => blk(0, 0, 385, table(['Поз.', 'Наименование и техническая характеристика', 'Тип, марка, обозначение документа', 'Ед. изм.', 'Кол.', 'Примечание'], specEM(), [12, 170, 50, 16, 16, 121], 'f25')) },

  { set: 'ВК', title: 'План водопровода и канализации 2 этажа', body: () => fig(vkPlan2(), { x: 0, y: 0, w: 385, h: 160, title: 'Вода и канализация 2 этажа' }) +
      blk(0, 166, 198, notes('Указания', NOTES_VK), 'notes small') },
  { set: 'ВК', title: 'Вода и канализация бара 1 этажа', body: () => fig(vkPlan1(), { x: 0, y: 0, w: 240, h: TB, title: 'Бар 1 этажа, вид сверху' }) +
      blk(246, 0, 139, notes('Под мойкой', ['Вода с 2 этажа приходит в угол над мойкой и сначала идёт в фильтр Ф, после фильтра — ко всему оборудованию бара.', 'Стоки мойки, ринзера, кофемашины и льдогенератора — в сололифт НС под мойкой; от него напорная К1н Ø32 вверх, на 2 этаж к стояку.', 'Нижнюю полку стола-мойки убрать или поднять под сололифт и фильтр.', 'Жироуловитель не ставится — решение владельца.']), 'notes') },
  { set: 'ВК', title: 'Спецификация водопровода и канализации', body: () => blk(0, 0, 385, table(['Поз.', 'Наименование и техническая характеристика', 'Обозначение', 'Ед. изм.', 'Кол.', 'Примечание'], specVK(), [12, 160, 30, 16, 16, 151])) },
];

/* номера листов внутри комплектов, «Листов» — на первом листе комплекта */
const codeOf = set => set === OBJ.code ? OBJ.code : `${OBJ.code}-${set}`;
const counts = {};
SHEETS.forEach(s => { if (s.set) { counts[s.set] = (counts[s.set] || 0) + 1; s.no = counts[s.set]; s.code = codeOf(s.set); } });
SHEETS.forEach(s => { if (s.set) { s.first = s.no === 1; s.total = counts[s.set]; } });
function SHEET_LIST(){
  const rows = []; let cur = null;
  for (const s of SHEETS) {
    if (!s.set) { rows.push([OBJ.code, '—', 'Титульный лист']); continue; }
    if (s.set !== cur) { cur = s.set; if (s.set !== OBJ.code) rows.push({ sub: { 'АР': 'Архитектурные решения (обмеры, перепланировка)', 'ТХ': 'Технологические решения (бар)', 'АИ': 'Интерьеры и мебель', 'ЭО': 'Электрическое освещение', 'ЭМ': 'Силовое электрооборудование', 'ВК': 'Водопровод и канализация' }[s.set] + ` — ${s.code}` }); }
    rows.push([s.code, String(s.no), s.title]);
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
    <div class="body">${s.body()}</div>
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
document.getElementById('print').addEventListener('click', () => print());
document.getElementById('count').textContent = `${SHEETS.length} листов A3`;
