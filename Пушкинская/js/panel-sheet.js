/* Лист ЭМ-9 «Щит ЩР-1. Общий вид и схема сборки» (владелец 04.12.2026: «чтобы электрик легко собрал по схеме»).
   panelFront() — вид спереди без дверцы: корпус, монтажная панель, шины N и PE, DIN-рейки, аппараты по рядам,
   гребёнки фаз, бирки над аппаратами, резерв. Это схема расположения (ГОСТ 2.702-2011, п. 5.7.1) и эскизный чертёж
   общего вида нетипового щита (ГОСТ 21.613-2014, пп. 7.2, 7.3). Таблицы листа:
   panelWireRows() — схема сборки: что куда подключить (L, N, PE, сечение, маркировка);
   panelDevRows() — аппараты щита с количеством; panelColorRows() — цвета жил.
   Всё берётся из data/elektrika.js (panel.input, panel.build) и js/engineering.js (GROUPS, JOURNAL) — ничего не вписано:
   группы встают в ряд своей фазы по порядку номеров, аппараты из build.devices — сразу за аппаратом after.
   Единицы чертежа — мм щита; на листе М 1:2,5 (fig с units:'mm'). Текст и знаки заданы в мм бумаги и умножаются на N.
   Без 3D и DOM — можно звать из тестов: panelFront() без аргументов. */
import { PANEL, GROUPS, JOURNAL } from './engineering.js';

const B = PANEL.build || {};
const MOD = B.modules || {};
const r1 = v => Math.round(v * 10) / 10;
const n2 = v => String(Math.round(v * 100) / 100).replace('.', ',');
const gNum = s => Number(String(s).replace(/\D/g, '')) || 0;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plural = (n, one, few, many) => n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;
const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const isRcbo = g => /диф/.test(g.rcd || '');
const wireOf = g => String(g.cable || '').replace(/^.*?(\d)/, '$1');          // «ретро-кабель … 3×2,5» → «3×2,5»
const inputOf = code => (PANEL.input || []).find(i => i.code === code);

/* «3P, C25 А, 6 кА» → { poles: '3P', ch: 'C', In: 25, icn: '6 кА' }; «классы I+II+III, 3P+N» → { poles: '3P+N', cls: 'I+II+III' } */
function parseSpec(s){
  const t = String(s || ''), cr = t.match(/(?:^|[\s,])([BCD]|С)\s?(\d+)(?=\s|,|$|\s?А)/), icn = t.match(/(\d+(?:,\d+)?)\s*кА/);
  return { poles: (t.match(/\d+P(?:\+N)?/) || [''])[0], ch: cr ? cr[1].replace('С', 'C') : '', In: cr ? +cr[2] : 0,
    icn: icn ? `${icn[1]} кА` : '', cls: (t.match(/класс\S*\s+([IV]+(?:\+[IV]+)*)/) || ['', ''])[1] };
}
const breakerOf = g => { const m = String(g.breaker || '').match(/([BCD]|С)\s?(\d+)/); return m ? { ch: m[1].replace('С', 'C'), In: +m[2] } : { ch: '', In: g.rating || 0 }; };

/* ширина аппарата в модулях DIN — из build.modules (оценка по типовым сериям); у группы может быть своя ширина
   modules (например, компактный дифавтомат 1P+N в один модуль у гр.15 — data/elektrika.js) */
function modsOf(it){
  if (it.d) return it.d.modules ?? MOD.relay ?? 0;
  if (it.g) return it.g.modules ?? (isRcbo(it.g) ? MOD.rcbo : (MOD.qf1 ?? 1));   // 1P-автомат без дифзащиты — 1 модуль
  const key = { QF: 'qf3', FV: 'spd', PI: 'meter', KT: 'relay' }[String(it.code).replace(/\d+$/, '')];
  return MOD[key] ?? 0;
}

/* ---------- раскладка аппаратов по рядам DIN-реек ---------- */
export const PANEL_LAYOUT = (() => {
  const din = B.din || {}, per = din.perRow || 0, rowsN = din.rows || 0, reserve = B.reserve ?? 0, warn = [];
  const rows = (B.rows || []).map((r, i) => ({ n: i + 1, name: r.name, phase: r.phase || null,
    list: r.items ? r.items.map(code => ({ code, inp: inputOf(code) }))
      : GROUPS.filter(g => g.phase === r.phase).sort((a, b) => gNum(a.id) - gNum(b.id)).map(g => ({ code: g.code, g })) }));
  for (const g of GROUPS) if (!rows.some(r => r.list.some(i => i.g === g))) warn.push(`${g.code} (${g.id}): нет ряда для фазы ${g.phase}`);
  for (const d of B.devices || []) {
    const r = rows.find(x => x.list.some(i => i.code === d.after)), it = { code: d.code, d };
    if (r) { const k = r.list.findIndex(i => i.code === d.after); it.g = r.list[k].g; r.list.splice(k + 1, 0, it); }
    else { warn.push(`${d.code}: не найден аппарат ${d.after}`); if (rows[0]) rows[0].list.push(it); }
  }
  for (const r of rows) {
    let m = 0;
    for (const it of r.list) { it.mods = modsOf(it); it.m0 = m; it.row = r.n; m += it.mods; if (!it.mods) warn.push(`${it.code}: не задана ширина в модулях`); }
    r.used = m; r.free = per - m;
    if (r.free < 0) warn.push(`ряд ${r.n}: аппараты занимают ${m} модулей из ${per}`);
  }
  if (rows.length > rowsN) warn.push(`рядов аппаратов ${rows.length}, а DIN-реек ${rowsN}`);
  const total = per * rowsN, used = rows.reduce((s, r) => s + r.used, 0), free = total - used, share = total ? free / total : 0;
  if (share < reserve) warn.push(`свободно ${free} модулей из ${total} — меньше ${Math.round(reserve * 100)} %`);
  /* кабели из щита — по кабельному журналу; у резервной группы кабель появится позже — место под него тоже */
  const cables = JOURNAL.filter(r => String(r.from).startsWith(`${PANEL.id}, `));
  const spare = GROUPS.filter(g => g.spare).length;
  /* зажимы шин с запасом reserve (оценка): PE — PE каждого кабеля + PEN ввода, перемычка на N, FV1, корпус, дверца;
     N — перемычка от PE, FV1 и N гребёнки каждого ряда фазы. Проводники уравнивания потенциалов — сверх этого. */
  const phaseRows = rows.filter(r => r.phase).length;
  const clampsPE = Math.ceil((cables.length + spare + 5) * (1 + reserve));
  const clampsN = Math.ceil((2 + phaseRows) * (1 + reserve));
  warn.forEach(w => console.warn(`щит ${PANEL.id}: ${w}`));
  return { rows, per, rowsN, total, used, free, share, reserve, cables, spare, phaseRows, clampsPE, clampsN, warn };
})();

/* ---------- перенос подписи бирки: по словам; длинное слово — с дефисом (ь, ъ, й не отрываются) ----------
   Лучше всего — перед одной согласной перед гласной («Венти-ляция») или между согласными («Вен-тиляция»); после гласной
   перед группой согласных («Ве-нтиляция») — только если иначе не помещается. В каждой части — гласная. */
const VOW = /[аеёиоуыэюя]/i, SOFT = /[ьъй]/i;
function hyph(w, max){
  let best = 0, bestQ = 0;
  for (let i = 2; i <= w.length - 3 && i + 1 <= max; i++) {
    const a = w[i - 1], b = w[i], c = w[i + 1];
    if (VOW.test(b) || SOFT.test(b) || !VOW.test(w.slice(0, i)) || !VOW.test(w.slice(i))) continue;
    const q = SOFT.test(a) || !VOW.test(a) ? 2 : VOW.test(c) ? 2 : SOFT.test(c) ? 0 : 1;
    if (q && q >= bestQ) { best = i; bestQ = q; }
  }
  return best ? [w.slice(0, best) + '-', w.slice(best)] : [w];
}
function wrapTag(str, max){
  const out = []; let cur = '';
  const words = String(str).replace(/(\d)\s+(эт\.)/g, '$1 $2').split(' ').filter(Boolean);   // «2 эт.» не разрывать
  for (const word of words) for (const w of word.length > max ? hyph(word, max) : [word]) {
    if (cur && (cur + ' ' + w).length > max) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
    if (w.endsWith('-')) { out.push(cur); cur = ''; }
  }
  if (cur) out.push(cur);
  return out;
}

/* ---------- вид спереди без дверцы ---------- */
const CH = .56, CHB = .6;          // средняя ширина знака IBM Plex Sans в долях кегля: обычный и полужирный
export function panelFront(o = {}){
  const N = o.scale || 2.5, P = mm => mm * N;                       // мм бумаги → мм щита (М 1:N)
  const L = PANEL_LAYOUT, box = B.boxMm || {}, mm = (B.din || {}).moduleMm;
  if (!box.w || !box.h || !mm || !L.per || !L.rowsN)
    return `<svg class="plan pnf" viewBox="0 0 120 20" role="img" aria-label="Щит"><text x="2" y="10" font-size="6">нет данных сборки щита (panel.build)</text></svg>`;
  const fT = P(3.2), fS = P(2.6), fD = P(2.8), lh = fS * 1.12;
  const ln = (x1, y1, x2, y2, c) => `<line class="${c}" x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}"/>`;
  const rc = (x, y, w, h, c) => `<rect class="${c}" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"/>`;
  const tx = (x, y, str, c, fs, q = {}) => {
    const s = String(str), est = s.length * fs * (/\btg\b/.test(c) ? CHB : CH);
    const fit = q.max && est > q.max ? ` textLength="${r1(q.max)}" lengthAdjust="spacingAndGlyphs"` : '';
    const rot = q.rot ? ` transform="rotate(${q.rot} ${r1(x)} ${r1(y)})"` : '';
    return `<text class="${c}" x="${r1(x)}" y="${r1(y)}" font-size="${r1(fs)}" text-anchor="${q.a || 'middle'}" dominant-baseline="central"${fit}${rot}>${esc(s)}</text>`;
  };
  const tick = (x, y) => ln(x - P(1.25), y + P(1.25), x + P(1.25), y - P(1.25), 'dl tick');
  /* размер: горизонтальный на уровне y (грань предмета — y0) или вертикальный на x (грань — x0); число — над линией */
  const dimH = (xa, xb, y0, y, lab) => { const sg = Math.sign(y - y0) || -1;
    return ln(xa, y0 + sg * P(1), xa, y + sg * P(2), 'dl') + ln(xb, y0 + sg * P(1), xb, y + sg * P(2), 'dl') + ln(xa - P(1.5), y, xb + P(1.5), y, 'dl') +
      tick(xa, y) + tick(xb, y) + tx((xa + xb) / 2, y - P(1.8), lab, 'dt', fD); };
  const dimV = (ya, yb, x0, x, lab) => { const sg = Math.sign(x - x0) || -1;
    return ln(x0 + sg * P(1), ya, x + sg * P(2), ya, 'dl') + ln(x0 + sg * P(1), yb, x + sg * P(2), yb, 'dl') + ln(x, ya - P(1.5), x, yb + P(1.5), 'dl') +
      tick(x, ya) + tick(x, yb) + tx(x - P(1.8), (ya + yb) / 2, lab, 'dt', fD, { rot: -90 }); };

  /* по высоте: монтажная панель с отступом; зона шин N и PE; ряды — полоса бирок, гребёнка, аппараты на рейке */
  const inset = P(3), DH = 80;                    // DH — высота лицевой части модульного аппарата на виде, мм (условно)
  const LS = 4 * lh + P(1.2), CB = P(2.4), RG = P(1.6), block = LS + CB + DH + RG;
  const barsTop = !/(внизу|снизу)/.test((B.bars || {}).place || '');
  const zone = box.h - 2 * inset - L.rowsN * block;
  if (zone < P(14)) console.warn(`щит ${PANEL.id}: на виде мало места под шины N и PE (${r1(zone)} мм)`);
  const x0 = (box.w - L.per * mm) / 2, xR = x0 + L.per * mm;           // DIN-рейки по центру корпуса
  const yRow = i => inset + (barsTop ? Math.max(zone, 0) : 0) + i * block;
  let s = rc(0, 0, box.w, box.h, 'eq') + rc(inset, inset, box.w - 2 * inset, box.h - 2 * inset, 'thin');

  /* шины PE (ГЗШ) и N на изоляторах: точки — зажимы; число зажимов — PANEL_LAYOUT */
  const zy0 = barsTop ? inset : box.h - inset - Math.max(zone, 0), zy1 = zy0 + Math.max(zone, 0), bh = P(3.6);
  const pad = P(1.5), gapB = P(5), avail = box.w - 2 * inset - 2 * P(2);
  const pitch = Math.min(P(3.2), (avail - gapB - 4 * pad) / (L.clampsPE + L.clampsN));
  const bars = [['PE (ГЗШ)', L.clampsPE, true], ['N', L.clampsN, false]];
  let bx = inset + P(2);
  const yb0 = (zy0 + zy1) / 2 - bh / 2;
  for (const [lab, n, pe] of bars) {
    const len = n * pitch + 2 * pad;
    s += rc(bx + P(.6), yb0 + bh, P(1.6), P(2), 'thin') + rc(bx + len - P(2.2), yb0 + bh, P(1.6), P(2), 'thin');   // изоляторы
    s += rc(bx, yb0, len, bh, 'eq');                                                    // не teq: у него на сайте штрих
    for (let k = 0; k < n; k++) s += `<circle class="ink" cx="${r1(bx + pad + (k + .5) * pitch)}" cy="${r1(yb0 + bh / 2)}" r="${r1(Math.min(P(.7), pitch * .3))}"/>`;
    s += tx(bx, yb0 - P(2.4), lab, 'tg', fT, { a: 'start' });
    if (pe) {                                                                           // знак заземления у шины PE
      const ex = bx + lab.length * fT * CHB + P(2.5), ey = yb0 - P(4);
      s += ln(ex, ey, ex, ey + P(1.8), 'thin') + ln(ex - P(1.6), ey + P(1.8), ex + P(1.6), ey + P(1.8), 'thin') +
        ln(ex - P(1), ey + P(2.5), ex + P(1), ey + P(2.5), 'thin') + ln(ex - P(.45), ey + P(3.2), ex + P(.45), ey + P(3.2), 'thin');
    }
    s += tx(bx, yb0 + bh + P(3.4), `${n} ${plural(n, 'зажим', 'зажима', 'зажимов')}`, 'tgS', fS, { a: 'start' });
    bx += len + gapB;
  }

  /* ряды */
  const colors = B.colors || {};
  for (let i = 0; i < L.rowsN; i++) {
    const r = L.rows[i], yb = yRow(i), yd = yb + LS + CB, yc = yd + DH / 2, xm = (inset + x0) / 2, wm = x0 - inset - P(1);
    s += ln(x0 - P(1), yc - 17.5, xR + P(1), yc - 17.5, 'rail') + ln(x0 - P(1), yc + 17.5, xR + P(1), yc + 17.5, 'rail');   // рейка TS35
    s += tx(xm, yd + P(5), `ряд ${i + 1}`, 'tgS', fS, { max: wm });
    if (!r) { s += rc(x0, yd, L.per * mm, DH, 'dash') + tx((x0 + xR) / 2, yc, 'резерв', 'tgS', fS); continue; }
    if (r.phase) {
      s += tx(xm, yd - CB / 2, `${r.phase}+N`, 'tg', fT, { max: wm });
      if (colors[r.phase]) s += tx(xm, yd + P(5) + lh, colors[r.phase], 'tgS', fS, { max: wm });
      // гребёнка L+N — над аппаратами групп (непрерывными участками; реле и другие аппараты — без гребёнки)
      let run = null;
      const flush = () => { if (run) s += rc(x0 + run[0] * mm + P(.6), yd - CB / 2 - P(.6), (run[1] - run[0]) * mm - P(1.2), P(1.2), 'ink'); run = null; };
      for (const it of r.list) { if (it.g && !it.d) run = run ? [run[0], it.m0 + it.mods] : [it.m0, it.m0 + it.mods]; else flush(); }
      flush();
    } else s += tx(xm, yd + P(5) + lh, String(r.name || '').toLowerCase(), 'tgS', fS, { max: wm });
    for (const it of r.list) {
      const x = x0 + it.m0 * mm, w = it.mods * mm, cx = x + w / 2, wt = w - P(.8), narrow = it.mods < 2;
      /* аппарат в 1 модуль (QFD15): бирке мало места — если справа резерв, бирка занимает и место над ним (не больше 1 модуля) */
      const wT = narrow && it === r.list.at(-1) && r.free > 0 ? w + mm : w, cT = x + wT / 2, wtT = wT - P(.8);
      const max = Math.max(1, Math.floor((wtT - P(.8)) / (fS * CH) / .88)), fN = narrow ? fS * .82 : fS;
      /* бирка над аппаратом: строка 1 — группа (или назначение ряда), дальше — что питает */
      const sp = it.inp ? parseSpec(it.inp.spec) : null;
      const head = it.d ? (it.g ? it.g.id : it.d.code) : it.g ? it.g.id : /^QF/.test(it.code) ? r.name : /^FV/.test(it.code) ? 'УЗИП' : it.code;
      const body = it.d ? wrapTag(String(it.d.name || '').split(' ').slice(0, 2).join(' ').toLowerCase(), max)
        : it.g ? wrapTag(it.g.tag || it.g.name, max) : /^QF/.test(it.code) ? wrapTag('главный автомат', max) : [];
      s += rc(x + P(.4), yb + P(.4), wT - P(.8), LS - P(.8), 'thin');
      [head, ...body].slice(0, 4).forEach((t, k) => { s += tx(cT, yb + P(.6) + lh * (k + .55), t, k ? 'tgS' : 'tg', fS, { max: wtT - P(.8) }); });
      /* аппарат: код, номинал, рычаг, дифзащита */
      s += rc(x, yd, w, DH, 'eq');
      const y1 = yd + P(3.6), y2 = y1 + P(4), yt = y2 + P(2.8), y3 = yd + P(18.4), y4 = y3 + P(3.6);
      s += tx(cx, y1, it.code, 'tg', narrow ? fT * .82 : fT, { max: wt });
      let l2 = '', l3 = '', l4 = '', knob = 'toggle';
      if (it.g && !it.d) { const b = breakerOf(it.g); l2 = `${b.ch}${b.In}`; if (isRcbo(it.g) && B.rcd) { l3 = `${B.rcd.idn} мА`; l4 = `тип ${B.rcd.type}`; } }
      else if (it.d) { l2 = (String(it.d.spec || '').match(/контакт\s+(\d+\s*А)/) || ['', ''])[1]; knob = 'screen'; }
      else if (sp && /^FV/.test(it.code)) { l2 = sp.cls; l3 = sp.poles; knob = 'window'; }
      else if (sp) { l2 = `${sp.poles} ${sp.ch}${sp.In || ''}`.trim(); l3 = sp.icn; }
      if (l2) s += tx(cx, y2, l2, 'tgS', fN, { max: wt });
      if (knob === 'toggle') s += rc(cx - P(1.2), yt, P(2.4), P(4), 'ink');
      else s += rc(x + P(1), yt, w - P(2), P(4), 'thin');
      if (l3) s += tx(cx, y3, l3, 'tgS', fN, { max: wt });
      if (l4) s += tx(cx, y4, l4, 'tgS', fN, { max: wt });
    }
    if (r.free > 0) {                                                                    // свободные места на рейке
      const x = x0 + r.used * mm, w = r.free * mm, rot = w < P(14);
      s += rc(x, yd, w, DH, 'dash');
      s += rot ? tx(x + w / 2, yc, 'резерв', 'tgS', fS, { rot: -90 })
        : tx(x + w / 2, yc - lh / 2, 'резерв', 'tgS', fS) + tx(x + w / 2, yc + lh / 2, `${r.free} ${plural(r.free, 'модуль', 'модуля', 'модулей')}`, 'tgS', fS);
    }
  }

  /* ввод питающего кабеля — сверху или снизу, как в данных; габариты корпуса */
  const feedTop = !/снизу/.test(B.feed || '');
  const qf = L.rows.flatMap(r => r.list).find(it => it.inp && /^QF/.test(it.code));
  const feedTxt = `Ввод ${String(B.feed || '').split(';')[0].trim()}`;
  let top = P(2), bottom = P(2);
  if (qf) {
    const ax = x0 + (qf.m0 + qf.mods / 2) * mm, y0 = feedTop ? 0 : box.h, sg = feedTop ? -1 : 1;
    s += ln(ax, y0 + sg * P(9), ax, y0 + sg * P(2.6), 'cab') +
      `<polygon class="ink" points="${r1(ax)},${r1(y0)} ${r1(ax - P(.9))},${r1(y0 + sg * P(2.6))} ${r1(ax + P(.9))},${r1(y0 + sg * P(2.6))}"/>`;
    s += tx(ax + P(1.6), y0 + sg * P(6), feedTxt, 'tgS', fS, { a: 'start', max: box.w - ax - P(2) });
    if (feedTop) top = P(10); else bottom = P(10);
  }
  /* «ширина» — с той стороны, где ввод (над подписью ввода), «высота» — слева */
  const yW = feedTop ? -(top + P(3)) : box.h + bottom + P(3);
  s += dimH(0, box.w, feedTop ? 0 : box.h, yW, String(box.w));
  s += dimV(0, box.h, 0, -P(8), String(box.h));
  if (feedTop) top = -yW + P(3.8); else bottom = yW - box.h + P(1.5);
  const vx = -P(12), vy = -top, vw = box.w - vx + P(1), vh = box.h + top + (feedTop ? P(1) : bottom);
  return `<svg class="plan pnf" viewBox="${r1(vx)} ${r1(vy)} ${r1(vw)} ${r1(vh)}" role="img" aria-label="Щит ${esc(PANEL.id)}: вид спереди без дверцы">${s}</svg>`;
}

/* ---------- таблицы листа ---------- */
const compress = codes => {                       // [QFD2, QFD3, QFD4, QFD8] → «QFD2…QFD4, QFD8»
  const ns = codes.map(c => [c.replace(/\d+$/, ''), gNum(c)]).sort((a, b) => a[1] - b[1]), out = [];
  for (let i = 0; i < ns.length; i++) {
    let j = i; while (j + 1 < ns.length && ns[j + 1][1] === ns[j][1] + 1 && ns[j + 1][0] === ns[i][0]) j++;
    out.push(j - i >= 2 ? `${ns[i][0]}${ns[i][1]}…${ns[j][0]}${ns[j][1]}` : ns.slice(i, j + 1).map(x => x[0] + x[1]).join(', ')); i = j;
  }
  return out.join(', ');
};

/* Схема сборки: что куда подключить. Колонки: Цепь | Откуда | L (фаза) | N | PE | Проводник, мм² | Маркировка */
export function panelWireRows(){
  const L = PANEL_LAYOUT, items = L.rows.flatMap(r => r.list), inner = n2(B.innerMm2 || 0);
  const qf = items.find(it => it.inp && /^QF/.test(it.code)), fv = items.find(it => it.inp && /^FV/.test(it.code));
  const ph = L.rows.filter(r => r.phase), feedSec = (String(B.feed || '').match(/≈\s*(\d+(?:,\d+)?)\s*мм²/) || [])[1];
  const QF = qf ? qf.code : '—', phs = ph.map(r => r.phase).join(', ');
  const rows = [
    ['Ввод', 'ВРУ здания', `${phs} → ${QF}, сверху`, 'перемычка PE → N', 'PEN → шина PE (ГЗШ)', feedSec ? `≈${feedSec}, по техусловиям` : 'по техусловиям', `${phs}, PEN`],
    ['Гребёнки L+N', `${QF}, снизу`, `${ph.length > 1 ? 'ряды' : 'ряд'} ${ph.map(r => r.n).join(', ')}: ${phs}`, 'шина N → гребёнки', '—', inner, `${phs}, N`],
  ];
  if (fv) rows.push([`УЗИП ${fv.code}`, `${QF}, снизу`, `${phs} → ${fv.code}`, `шина N → ${fv.code}`, `${fv.code} → шина PE`, inner, fv.code]);
  for (const it of items.filter(x => x.d && x.g)) {
    const g = it.g;
    rows.push([`Реле ${it.code}`, `${g.code}, выход`, `${g.phase} → ${it.code}`, `выход N ${g.code} → ${it.code}`, '—', n2(g.section), g.id]);
  }
  rows.push({ sub: 'Кабели групп: фаза — на выход дифавтомата; N — на его выход N, не на шину N (иначе он отключится); PE — на шину PE под свой зажим' });
  for (const g of [...GROUPS].sort((a, b) => gNum(a.id) - gNum(b.id))) {
    const cs = L.cables.filter(c => c.group === g.id), n = cs.length;
    const from = g.relay ? `${g.code} → ${g.relay}` : n > 1 ? `${g.code}, ${n} ${plural(n, 'кабель', 'кабеля', 'кабелей')}` : g.code;
    if (g.spare) { rows.push([`${g.id} ${g.tag || 'Резерв'}`, g.code, g.phase, '—', '—', 'кабель не проложен', g.id]); continue; }
    rows.push([`${g.id} ${g.tag || g.name}`, from, g.relay ? `${g.phase} через контакт ${g.relay}` : g.phase,
      `выход N ${g.code}`, n > 1 ? `шина PE, ${n} ${plural(n, 'зажим', 'зажима', 'зажимов')}` : 'шина PE', `${n > 1 ? `${n} × ` : ''}${wireOf(g)}`,
      n > 1 ? cs.map(c => c.id).join(', ') : g.id]);
  }
  // «Откуда» — точки, от которых идут проводники к шине PE; перечень уравнивания и сечения — в таблице листа кабельного журнала
  rows.push(['Корпус, дверца, уравнивание', 'корпус, дверца, оборудование', '—', '—', 'шина PE, свои зажимы', `${inner}; уравнивание — {em.journal}`, 'PE']);
  return rows;
}

/* Аппараты щита. Колонки: Поз. | Наименование, тип | Iн, А | Хар-ка | IΔn, мА | Тип УДТ | Полюса | Мод. | Кол.
   Дифавтоматы одного номинала — одной строкой; QFD — многобуквенный код АВДТ (ГОСТ 2.710-81, п. 2.2.12), пояснён наименованием. */
export function panelDevRows(){
  const L = PANEL_LAYOUT, items = L.rows.flatMap(r => r.list), rows = [], rcd = B.rcd || {}, D = '—';
  for (const it of items.filter(x => x.inp)) {
    const sp = parseSpec(it.inp.spec);
    rows.push([it.code, /^FV/.test(it.code) ? `${it.inp.name}${sp.cls ? `, классы ${sp.cls}` : ''}` : `${it.inp.name}${sp.icn ? `, ${sp.icn}` : ''}`,
      sp.In ? String(sp.In) : D, sp.ch || D, D, D, sp.poles || D, String(it.mods), '1']);
  }
  const grp = new Map();
  // одной строкой — аппараты одного вида, номинала и ширины (компактный дифавтомат в 1 модуль — своей строкой)
  for (const g of GROUPS) { const b = breakerOf(g), k = `${isRcbo(g)}|${b.ch}|${b.In}|${modsOf({ g })}`; if (!grp.has(k)) grp.set(k, { g, b, codes: [] }); grp.get(k).codes.push(g.code); }
  for (const { g, b, codes } of [...grp.values()].sort((p, q) => gNum(p.codes[0]) - gNum(q.codes[0]))) {
    const r = isRcbo(g), compact = r && modsOf({ g }) < (MOD.rcbo ?? 2);
    rows.push([compress(codes), r ? `Дифавтомат (АВДТ)${compact ? ' компактный, ширина 1 модуль' : ''}${rcd.icn ? `, ${rcd.icn} кА` : ''}` : 'Выключатель автоматический', String(b.In || D), b.ch || D,
      r && rcd.idn ? String(rcd.idn) : D, r && rcd.type ? rcd.type : D, r ? '1P+N' : '1P', String(modsOf({ g })), String(codes.length)]);
  }
  for (const it of items.filter(x => x.d)) rows.push([it.code, `${it.d.name}, ${it.d.spec}`, D, D, D, D, D, String(it.mods), '1']);
  if (B.comb) rows.push([D, cap(String(B.comb).split(';')[0].trim()), D, D, D, D, '1P+N', D, String(L.phaseRows)]);
  rows.push([D, `Шины на изоляторах: N — не менее ${L.clampsN} зажимов; PE (ГЗШ) — не менее ${L.clampsPE} и по зажиму на проводник уравнивания`, D, D, D, D, D, D, '2']);
  const bx = B.boxMm || {}, enc = String(PANEL.enclosure || '').split('(')[0].replace(/,?\s*по ГОСТ.*$/, '').trim();
  rows.push([PANEL.id, `Корпус: ${enc}; ${L.rowsN} DIN-рейки по ${L.per} модулей; ${bx.w} × ${bx.h} × ${bx.d} мм`, D, D, D, D, D, String(L.total), '1']);
  rows.push({ sub: `Занято ${L.used} из ${L.total} модулей, свободно ${L.free} (${Math.round(L.share * 100)} %; резерв — не меньше ${Math.round(L.reserve * 100)} %). Модули и корпус — оценка, сверить с паспортами аппаратов` });
  return rows;
}

/* Цвета изоляции жил: [проводник, цвет] — из build.colors */
export function panelColorRows(){
  return Object.entries(B.colors || {}).map(([k, v]) => [k, v]);
}
