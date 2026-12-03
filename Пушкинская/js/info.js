/* Карточки предметов для прогулки: что это, размеры, сколько потребляет, куда подключено.
   Без 3D — берёт данные из data/ через js/engineering.js и js/bar.js; 3D-модули вешают карточку на предмет
   (userData.info), а js/app.js показывает её, когда центральная точка в прогулке смотрит на предмет.
   Карточка: { title, rows: [[подпись, значение], …] }. */
import { SOCKETS, GROUPS, PHASES, TOTAL, PANEL, LIGHT_LINES, supply, wiring } from './engineering.js';
import { GUEST } from './bar.js';

const n = v => String(Math.round(v * 100) / 100).replace('.', ',');
const hz = z => `${z >= 0 ? '+' : '−'}${(Math.abs(z) / 100).toFixed(3).replace('.', ',')}`;
const size = (...v) => v.filter(x => x != null).map(n).join(' × ') + ' см';
const cut = (s, k = 120) => s.length > k ? s.slice(0, k - 1) + '…' : s;
const grpText = id => { const g = GROUPS.find(q => q.id === id); return g ? `${g.id} · фаза ${g.phase} · дифавтомат ${g.breaker}, 30 мА` : id; };
/* розетка и группа, от которых питается потребитель */
function feed(id){
  const s = SOCKETS.find(x => (x.src || []).includes(id));
  return s ? [['Розетка', `${s.id}, ${hz(s.z)} от пола`], ['Группа щита', grpText(s.group)]] : [];
}
const pw = it => it.power ? [['Потребляет', `${n(it.power)} кВт${it.voltage ? `, ${it.voltage} В` : ''}`]] : [];
const wd = it => (it.water || it.drain) ? [['Подключение', [it.water && 'вода', it.drain && 'слив'].filter(Boolean).join(', ')]] : [];
const note = it => it.note ? [['Примечание', cut(it.note)]] : [];
const model = it => it.model ? [['Модель', cut(it.model, 90)]] : [];

export const INFO = {
  barItem: it => ({ title: `${it.id} · ${it.name}`, rows: [...model(it), ['Размер', size(it.length, it.depth, it.h)], ...pw(it), ...wd(it), ...feed(it.id), ...note(it)] }),
  topItem: c => ({ title: `${c.id} · ${c.name}`, rows: [['Размер', size(c.w, c.d, c.h)], ['Стоит на', c.on], ...pw(c), ...wd(c), ...feed(c.id), ...note(c)] }),
  workTable: t => ({ title: `${t.id} · ${t.name}`, rows: [['Размер', size(t.w, t.d, t.h)], ...note(t)] }),
  furniture: f => ({ title: `${f.id} · ${f.name}`, rows: [...model(f), ['Размер', size(f.w, f.d, f.h)], ...note(f)] }),
  equipment: e => ({ title: `${e.id} · ${e.name}`, rows: [...(e.d ? [['Размер', size(e.w, e.d, e.h)]] : []), ...pw(e), ...wd(e), ...feed(e.id), ...note(e)] }),
  tv: e => ({ title: `${e.id} · ${e.name}`, rows: [['Экран с рамкой', `${n(e.w)} × ${n(e.h)} см, ${e.vertical ? 'вертикально' : 'горизонтально'}`],
    ['Низ', `${hz(e.z0)} от пола${e.floor === 2 ? ' 2 этажа' : ''}`], ...pw(e), ...feed(e.id), ...note(e)] }),
  sign: e => ({ title: `${e.id} · ${e.name}`, rows: [['Размер', `${n(e.w)} × ${n(e.h)} см — оценка`], ['Низ', `${hz(e.z0)} от пола${e.floor === 2 ? ' 2 этажа' : ''}`], ...pw(e), ...feed(e.id), ...note(e)] }),
  transom: e => ({ title: `${e.id} · ${e.name}`, rows: [['Экран', `${e.cols} × ${e.rows} модулей = ${e.cols * e.module.w} × ${e.rows * e.module.h} см`], ...pw(e), ...feed(e.id), ...note(e)] }),
  fixture: f => ({ title: `${f.id} · ${f.name}`, rows: [...(f.w ? [['Размер', size(f.w, f.d, f.h)]] : []), ...pw(f), ...feed(f.id), ...note(f)] }),
  guestBar: () => ({ title: 'Гостевой бар', rows: [['Длина', `${n(GUEST.length)} см вместе с витриной`],
    ['Столешница', `глубина ${GUEST.top.depth} см, свес ${GUEST.top.overhang} см с подсветкой, высота ${GUEST.height} см`],
    ['Каркас', GUEST.body.finish], ['На столешнице', GUEST.zones.map(z => z.name.toLowerCase()).join(', ')],
    ...(SOCKETS.find(s => s.mount === 'counter') ? [['Розетки', `${SOCKETS.find(s => s.mount === 'counter').id} — блок из ${SOCKETS.find(s => s.mount === 'counter').n} гнёзд под кассой`]] : [])] }),
  vitrine: () => ({ title: `${GUEST.vit.name}`, rows: [['Модель', GUEST.vit.model], ['Размер', size(GUEST.vit.length, GUEST.vit.depth, GUEST.vit.h)],
    ...pw(GUEST.vit), ...feed('витрина'), ['Примечание', 'стоит за лицевым листом стойки']] }),
  socket: s => ({ title: `Розетка ${s.id}`, rows: [['Гнёзд', `${s.n || 1}${s.spare ? `, из них запасных ${s.spare}` : ''}${s.usb ? ` + ${s.usb} USB` : ''}`],
    ['Высота', `${hz(s.z)} от пола${s.floor === 2 ? ' 2 этажа' : ''}`], ['Исполнение', s.kind === 'power' ? 'силовая 32 А, IP44' : s.ip44 ? 'IP44, влагозащищённая' : s.mount === 'outside' ? 'уличная коробка IP65' : 'обычная, с заземлением'],
    ['Группа щита', grpText(s.group)], ['Включено', cut(s.for || s.users.join(', ') || 'запасная')], ['Нагрузка', `${n(s.kw)} кВт`]] }),
  sw: s => ({ title: `${s.id} · ${s.name}`, rows: [['Клавиш', String(s.keys)],
    ...LIGHT_LINES.filter(l => l.sw === s.id).map(l => [`Клавиша ${l.keyN}`, `${l.name} (${l.lights.join(', ')})`]), ...note(s)] }),
  light: l => { const line = LIGHT_LINES.find(x => x.lights.includes(l.id));
    return { title: `${l.id} · ${l.name}`, rows: [['Потребляет', `${l.power} Вт`],
      ...(line ? [['Включается', `${line.sw}, клавиша ${line.keyN} — ${line.name.toLowerCase()}`]] : []), ['Группа щита', grpText('гр.10')], ...note(l)] }; },
  pipe: p => ({ title: `${{ 'В1': 'Водопровод В1 — холодная вода', 'К1': 'Канализация К1 — самотёк', 'К1н': 'Канализация К1н — напорная от сололифта' }[p.sys] || p.sys}`,
    rows: [['Труба', `Ø ${p.d} мм`], ...note(p)] }),
  panel: () => ({ title: `Электрощит ${PANEL.id}`, rows: [['Ввод', `${supply.phases} фазы × ${supply.kwPerPhase} кВт = ${TOTAL.limit} кВт`],
    ['Аппараты', `главный автомат 3P C25 и ${GROUPS.length} дифавтоматов 30 мА`], ['Расчётная нагрузка', `${n(TOTAL.demand)} кВт из ${TOTAL.limit}`],
    ['По фазам', PHASES.map(p => `${p.phase} ${n(p.demand)}`).join(', ') + ' кВт'], ['Розеток', `${TOTAL.outlets} гнёзд, запасных ${TOTAL.spares}`]] }),
  cable: c => { const g = GROUPS.find(q => q.id === c.group), sub = c.id && c.id !== c.group ? c.id.split('-')[1] : '';
    return { title: `Кабель ${c.group}${sub ? ' · ' + sub : ''}`, rows: [['Группа', g ? g.name : c.group], ['Кабель', g ? g.cable : wiring.cable], ...(g && !sub ? [['Длина', `${g.lenM} м — оценка`]] : [])] }; },
};
