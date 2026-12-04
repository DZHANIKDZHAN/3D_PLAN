/* Карточки предметов для прогулки: что это, размеры, сколько потребляет, куда подключено.
   Без 3D — берёт данные из data/ через js/engineering.js и js/bar.js, безопасность — из data/bezopasnost.js;
   3D-модули вешают карточку на предмет (userData.info), а js/app.js показывает её, когда центральная точка
   в прогулке смотрит на предмет. Карточка: { title, rows: [[подпись, значение], …] }.
   Вентиляция — из data/ventilyaciya.js: система «ОВ В1» (не путать с водопроводом «В1»), всё — оценка эскиза. */
import { SOCKETS, GROUPS, PHASES, TOTAL, PANEL, LIGHT_LINES, LIGHT_FEEDS, supply, wiring } from './engineering.js';
import { GUEST } from './bar.js';
import { cameraSystem, detectorSpec, extinguisherSpec, evacExit } from '../data/bezopasnost.js';
import { systems as V_SYS, fans as V_FANS, outlets as V_OUTLETS, material as V_MATERIAL } from '../data/ventilyaciya.js';
import { floor1 } from '../data/razmery.js';

const n = v => String(Math.round(v * 100) / 100).replace('.', ',');
const hz = z => `${z >= 0 ? '+' : '−'}${(Math.abs(z) / 100).toFixed(3).replace('.', ',')}`;
const size = (...v) => v.filter(x => x != null).map(n).join(' × ') + ' см';
const cut = (s, k = 200) => s.length > k ? s.slice(0, k - 1) + '…' : s;   // 200 — чтобы не терялись «оценка» и «по паспорту» в конце примечаний
const plural = (k, one, few, many) => k % 10 === 1 && k % 100 !== 11 ? one : k % 10 >= 2 && k % 10 <= 4 && (k % 100 < 12 || k % 100 > 14) ? few : many;
const grpText = id => { const g = GROUPS.find(q => q.id === id); return g ? `${g.id} · фаза ${g.phase} · дифавтомат ${g.breaker}, 30 мА` : id; };
/* розетка (или коробка подключения, kind 'box') и группа, от которых питается потребитель */
function feed(id){
  const s = SOCKETS.find(x => (x.src || []).includes(id));
  return s ? [[s.kind === 'box' ? 'Коробка подключения' : 'Розетка', `${s.id}, ${hz(s.z)} от пола${s.floor === 2 ? ' 2 этажа' : ''}`], ['Группа щита', grpText(s.group)]] : [];
}
const pw = it => it.power ? [['Потребляет', `${n(it.power)} кВт${it.voltage ? `, ${it.voltage} В` : ''}${it.powerEst ? ' — оценка' : ''}`]] : [];
const wd = it => (it.water || it.drain) ? [['Подключение', [it.water && 'вода', it.drain && 'слив'].filter(Boolean).join(', ')]] : [];
const note = it => it.note ? [['Примечание', cut(it.note)]] : [];
const model = it => it.model ? [['Модель', cut(it.model, 90)]] : [];
const fl2 = it => it.floor === 2 ? ' 2 этажа' : '';
const low = s => s ? s[0].toLowerCase() + s.slice(1) : '';
/* безопасность (data/bezopasnost.js): камера питается от своей розетки 230 В через адаптер 12 В из комплекта, видео — по Wi-Fi */
function camFeed(c){
  const s = SOCKETS.find(x => x.id === c.socket) || SOCKETS.find(x => (x.src || []).includes(c.id)), g = s && GROUPS.find(q => q.id === s.group);
  return [['Питание', `230 В → адаптер 12 В${s ? `, розетка ${s.id}` : ''}`], ...(g ? [['Группа щита', `${g.id} (${g.code}, ${g.rcd || 'дифавтомат 30 мА'})`]] : [])];
}
const camType = () => { const t = cameraSystem.type, m = cameraSystem.make; return t.startsWith('IP-камера') ? t.replace('IP-камера', `IP-камера ${m}`) : `${t}, ${m}`; };
/* вентиляция: высоты 1 этажа выше пола 2 этажа (стояк) пересчитываются к полу 2 этажа */
const H1 = floor1.height;
const hzF = (floor, z) => floor === 1 && z >= H1 ? `${hz(z - H1)} от пола 2 этажа` : `${hz(z)} от пола${floor === 2 ? ' 2 этажа' : ' 1 этажа'}`;
const vMark = id => (V_SYS.find(s => s.id === id) || {}).mark || `ОВ ${id}`;
const vOut = id => { const s = V_SYS.find(q => q.id === id); return s ? s.outlets.join(', ') : V_OUTLETS.map(o => o.id).join(', '); };
const ROLE = { branch: 'ветка — собирает воздух от решёток', trunk: 'общий участок', riser: 'стояк — с 1 этажа на 2 этаж', outlet: 'отвод в отверстие в фасаде' };
function zSpan(d){
  const z = d.points.map(q => q[2]), lo = Math.min(...z), hi = Math.max(...z);
  if (hi - lo < 1) return hzF(d.floor, lo);
  if (d.floor === 1 && hi >= H1 && lo < H1) return `от ${hzF(1, lo)} до ${hzF(1, hi)}`;
  return `${hz(lo)} … ${hzF(d.floor, hi)}`;
}

export const INFO = {
  barItem: it => ({ title: `${it.id} · ${it.name}`, rows: [...model(it), ['Размер', size(it.length, it.depth, it.h)], ...pw(it), ...wd(it), ...feed(it.id), ...note(it)] }),
  topItem: c => ({ title: `${c.id} · ${c.name}`, rows: [['Размер', size(c.w, c.d, c.h)], ['Стоит на', c.on], ...pw(c), ...wd(c), ...feed(c.id), ...note(c)] }),
  workTable: t => ({ title: `${t.id} · ${t.name}`, rows: [['Размер', size(t.w, t.d, t.h)], ...note(t)] }),
  furniture: f => ({ title: `${f.id} · ${f.name}`, rows: [...model(f), ['Размер', size(f.w, f.d, f.h) + (f.hEst ? ', высота — оценка' : '')], ...note(f)] }),
  // отдельно стоящее оборудование с местом на плане (киоски, ларь, холодильный шкаф) — размеры в data/ помечены ОЦЕНКА
  equipment: e => ({ title: `${e.id} · ${e.name}`, rows: [...(e.d ? [['Размер', size(e.w, e.d, e.h) + ' — оценка']] : []), ...pw(e), ...wd(e), ...feed(e.id), ...note(e)] }),
  tv: e => ({ title: `${e.id} · ${e.name}`, rows: [['Экран с рамкой', `${n(e.w)} × ${n(e.h)} см, ${e.vertical ? 'вертикально' : 'горизонтально'}`],
    ['Низ', `${hz(e.z0)} от пола${e.floor === 2 ? ' 2 этажа' : ''}`], ...pw(e), ...feed(e.id), ...note(e)] }),
  sign: e => ({ title: `${e.id} · ${e.name}`, rows: [['Размер', `${n(e.w)} × ${n(e.h)} см — ${e.sizeNote || 'оценка'}`], ['Низ', `${hz(e.z0)} от пола${e.floor === 2 ? ' 2 этажа' : ''}${e.kind === 'sign' ? ' — оценка' : ''}`], ...pw(e), ...feed(e.id), ...note(e)] }),
  transom: e => ({ title: `${e.id} · ${e.name}`, rows: [['Экран', `${e.cols} × ${e.rows} ${plural(e.rows, 'модуль', 'модуля', 'модулей')} = ${e.cols * e.module.w} × ${e.rows * e.module.h} см`], ...pw(e), ...feed(e.id), ...note(e)] }),
  // размеры сололифта и фильтра в data/santehnika.js — ОЦЕНКА
  fixture: f => ({ title: `${f.id} · ${f.name}`, rows: [...(f.w ? [['Размер', size(f.w, f.d, f.h) + (f.type === 'pump' || f.type === 'filter' ? ' — оценка' : '')]] : []), ...pw(f), ...feed(f.id), ...note(f)] }),
  guestBar: () => ({ title: 'Гостевой бар', rows: [['Длина', `${n(GUEST.length)} см вместе с витриной`],
    ['Столешница', `глубина ${GUEST.top.depth} см, свес ${GUEST.top.overhang} см с подсветкой, высота ${GUEST.height} см — оценка`],
    ['Каркас', GUEST.body.finish], ['На столешнице', GUEST.zones.map(z => z.name.toLowerCase()).join(', ')],
    ...(SOCKETS.find(s => s.mount === 'counter') ? [['Розетки', `${SOCKETS.find(s => s.mount === 'counter').id} — блок из ${SOCKETS.find(s => s.mount === 'counter').n} гнёзд под кассой`]] : [])] }),
  vitrine: () => ({ title: `${GUEST.vit.name}`, rows: [['Модель', GUEST.vit.model], ['Размер', `${size(GUEST.vit.length, GUEST.vit.depth, GUEST.vit.h)}, длина уточняется`],
    ...pw(GUEST.vit), ...feed('витрина'), ['Примечание', 'стоит за лицевым листом стойки']] }),
  socket: s => s.kind === 'box' ? INFO.box(s) : ({ title: `Розетка ${s.id}`, rows: [['Гнёзд', `${s.n || 1}${s.spare ? `, из них запасных ${s.spare}` : ''}${s.usb ? ` + ${s.usb} USB` : ''}`],
    ['Высота', `${hz(s.z)} от пола${s.floor === 2 ? ' 2 этажа' : ''}`], ['Исполнение', s.kind === 'power' ? 'силовая 32 А, IP44, или клеммник — по паспорту' : s.ip44 ? 'IP44, влагозащищённая' : s.mount === 'outside' ? 'уличная коробка IP65' : 'обычная, с заземлением'],
    ['Группа щита', grpText(s.group)], ['Включено', cut(s.for || s.users.join(', ') || 'запасная')], ['Нагрузка', `${n(s.kw)} кВт`]] }),
  // клеммная коробка подключения (не розетка): Р35 — вентилятор ВВ1; мощность вентилятора — оценка
  box: s => ({ title: `Коробка подключения ${s.id}`, rows: [['Что это', 'клеммная коробка на стене, гнёзд нет'],
    ['Высота', `${hz(s.z)} от пола${s.floor === 2 ? ' 2 этажа' : ''}`], ['Группа щита', grpText(s.group)],
    ['Включено', cut(s.for || s.users.join(', ') || '—')],
    ['Нагрузка', `${n(s.kw)} кВт${(s.src || []).some(id => (V_FANS.find(f => f.id === id) || {}).powerEst) ? ' — оценка' : ''}`], ...note(s)] }),
  sw: s => ({ title: `${s.id} · ${s.name}`, rows: [['Клавиш', String(s.keys)],
    ...LIGHT_LINES.filter(l => l.sw === s.id).map(l => [`Клавиша ${l.keyN}`, `${l.name} (${l.lights.join(', ')})`]), ...note(s)] }),
  light: l => { const line = LIGHT_LINES.find(x => x.lights.includes(l.id));
    return { title: `${l.id} · ${l.name}`, rows: [['Потребляет', `${l.power} Вт`],
      ...(line ? [['Включается', `${line.sw}, клавиша ${line.keyN} — ${line.name[0].toLowerCase() + line.name.slice(1)}`]] : []), ['Группа щита', grpText('гр.10')], ...note(l)] }; },
  pipe: p => ({ title: `${{ 'В1': 'Водопровод В1 — холодная вода', 'К1': 'Канализация К1 — самотёк', 'К1Н': 'Канализация К1Н — напорная от сололифта' }[p.sys] || p.sys}`,
    rows: [['Труба', `Ø ${p.d} мм`], ...note(p)] }),
  panel: () => ({ title: `Электрощит ${PANEL.id}`, rows: [['Ввод', `${supply.phases} фазы × ${supply.kwPerPhase} кВт = ${TOTAL.limit} кВт`],
    ['Аппараты', `главный автомат 3P C25 и ${GROUPS.length} дифавтоматов 30 мА`], ['Расчётная нагрузка', `${n(TOTAL.demand)} кВт из ${TOTAL.limit}`],
    ['По фазам', PHASES.map(p => `${p.phase} ${n(p.demand)}`).join(', ') + ' кВт'], ['Гнёзд', `${TOTAL.outlets}, из них запасных ${TOTAL.spares}`]] }),
  // у группы освещения кабель с c.sw — питание блока выключателей от щита, его длина — из LIGHT_FEEDS (g.lenM — сумма всех кабелей света)
  cable: c => { const g = GROUPS.find(q => q.id === c.group), sub = c.id && c.id !== c.group ? c.id.split('-')[1] : '';
    const len = !g ? 0 : g.lights ? c.sw && (LIGHT_FEEDS.find(f => f.sw === c.sw) || {}).lenM : !sub && g.lenM;
    return { title: `Кабель ${c.group}${sub ? ' · ' + sub : c.sw ? ' · ' + c.sw : ''}`, rows: [['Группа', g ? g.name : c.group], ['Кабель', g ? g.cable : wiring.cable], ...(len ? [['Длина', `${len} м — оценка`]] : [])] }; },
  /* ---- безопасность, этап 7 (data/bezopasnost.js): все места — оценка эскиза ---- */
  camera: c => ({ title: `${c.id} · ${c.name}`, rows: [['Тип', camType()], ['Видит', c.view],
    ['Установка', `${c.mount === 'beam' ? 'под балкой' : 'на стене, на кронштейне'}, ${hz(c.z)} от пола${fl2(c)} — оценка`],
    ...camFeed(c), ['Запись', cameraSystem.record.replace(/^запись\s*—\s*/, '')], ['Сигнал', cameraSystem.check]] }),
  // формулировка и пункт СП 486 — как в комментарии data/bezopasnost.js
  detector: d => ({ title: `${d.id} · Датчик дыма`, rows: [['Тип', `${low(detectorSpec.name)} (${detectorSpec.mark.split(' (')[0]})`], ['Место', d.place],
    ['Установка', `${d.slope ? 'на наклонной плоскости' : 'на потолке'}, ${hz(d.z)} от пола${fl2(d)} — оценка`],
    ['Питание', `${detectorSpec.power.split(';')[0]}, проводов нет`],
    ['Важно', 'автономные датчики не заменяют обязательную систему пожарной сигнализации (СП 486.1311500.2020, п. 4.10, табл. 3, поз. 48) — нужен проект АПС'],
    ...note(d)] }),
  extinguisher: e => ({ title: `${e.id} · ${extinguisherSpec.name}`, rows: [['Марка', extinguisherSpec.mark], ['Место', e.place],
    ['Высота', `верх корпуса ${hz(e.z)} от пола${fl2(e)} — не выше 1,5 м (ППР, п. 409)`], ['Примечание', `${extinguisherSpec.note}; тип и место — оценка`]] }),
  firstAid: a => ({ title: `${a.id} · Аптечка первой помощи`, rows: [['Место', a.place], ['Высота', `верх ${hz(a.z)} от пола${fl2(a)} — оценка`], ...note(a)] }),
  // face — куда смотрит читающий: 90 — вглубь, план без поворота; иначе план повёрнут
  evacPlan: p => { const turn = (((p.face ?? 90) - 90) % 360 + 360) % 360;
    return { title: `${p.id} · План эвакуации, ${p.floor} этаж`, rows: [['Размер', `${n(p.w)} × ${n(p.h)} см`], ['Место', p.place],
      ['Центр', `${hz(p.z)} от пола${fl2(p)} — оценка`], ['Изготовление', 'по ГОСТ 34428-2018, фотолюминесцентный — см. лист ПЭ альбома'],
      ['Ориентация', `как стоит читающий${turn ? ` — план повёрнут на ${turn}°` : ''}`],
      ['Выход', `${p.floor !== evacExit.floor ? 'вниз по лестнице, ' : ''}через тамбур ${evacExit.name.replace(/^Выход\s*/, '')}`],
      ...(p.alt ? [['Примечание', cut(p.alt)]] : [])] }; },
  /* ---- вентиляция, этап 8 (data/ventilyaciya.js): трассы, расходы, места и вентилятор — оценка эскиза ---- */
  duct: d => ({ title: `${vMark(d.sys)} · Воздуховод ${d.id}`, rows: [['Что это', ROLE[d.role] || d.role], ['Сечение', `круглый, Ø ${d.d} мм`],
    ['Расход', `${d.flow} м³/ч — оценка`], ['Высота оси', `${zSpan(d)} — оценка`], ['Материал', cut(V_MATERIAL, 120)], ...note(d)] }),
  grille: g => ({ title: `${g.id} · Вытяжная решётка ${vMark(g.sys)}`, rows: [['Место', g.place], ['Размер', `${g.size} мм`],
    ['Расход', `${g.flow} м³/ч — оценка`], ['Высота', `${hzF(g.floor, g.z)} — оценка`],
    ['Куда', `по воздуховоду к вентилятору ${(V_SYS.find(s => s.id === g.sys) || {}).fan || ''} и наружу через ${vOut(g.sys)}`], ...note(g)] }),
  fan: f => ({ title: `${f.id} · ${f.name}`, rows: [['Система', `${vMark(f.sys)} — ${low((V_SYS.find(s => s.id === f.sys) || {}).name || 'вытяжка')}`],
    ['Расход', `${f.flow} м³/ч — оценка`], ...pw(f), ...feed(f.id),
    ['Высота', `${f.axis === 'z' ? `корпус ${hz(f.z - f.len / 2)} … ${hzF(f.floor, f.z + f.len / 2)}` : `ось ${hzF(f.floor, f.z)}`} — оценка`],
    ['Управление', cut(f.control || '—')], ...note(f)] }),
  valve: v => ({ title: `${v.id} · ${v.name}`, rows: [['Система', vMark(v.sys)], ['Высота оси', `${hzF(v.floor, v.z)} — оценка`], ...note(v)] }),
  fitting: f => ({ title: `${{ tee: 'Тройник', split: 'Тройник на два отверстия', reducer: 'Переход' }[f.type] || 'Фасонная часть'} ${vMark(((f.sys && V_SYS.find(q => q.id === f.sys)) || V_SYS[0] || {}).id)}`,
    rows: [['Диаметр', `Ø ${f.d} мм`], ['Высота оси', `${hzF(f.floor, f.z)} — оценка`], ...note(f)] }),
  // отверстия в фасаде — существующие, по фото фасада (решение владельца — вывести в них вытяжку); всё — замерить
  outlet: o => ({ title: `${o.id} · Отверстие в фасаде (существующее)`, rows: [['Диаметр', `≈${o.d} мм — по фото, оценка`],
    ['Центр', `≈${hzF(o.floor, o.z)} — оценка`], ['Как найти', cut(o.find, 240)], ['Замерить', cut(o.note, 240)],
    ['Решение', `выход вытяжки ${vMark((V_SYS.find(s => s.outlets.includes(o.id)) || V_SYS[0] || {}).id)} — в два существующих отверстия в фасаде (решение владельца)`]] }),
  outsideGrille: (g, o) => ({ title: `${g.id} · Наружная решётка на ${g.outlet}`, rows: [['Размер', g.size],
    ['Центр', `${o ? `≈${hzF(o.floor, o.z)}` : hzF(g.floor, g.z)} — оценка`], ...note(g)] }),
};
