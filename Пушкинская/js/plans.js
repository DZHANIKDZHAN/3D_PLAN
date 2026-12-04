/* Планы этажей и разрезы в SVG. Все координаты и подписи считаются из geometry.js,
   поэтому после правки data/razmery.js чертежи перестраиваются сами. Без 3D — можно звать из тестов. */
import { D, T, SLAB, W1, L1, R1, H1, VEST_X0, VEST_X1, VEST_D, VEST_CX, F1, back1, SW, R, LOW_N, LOW_L, UP_N, D2,
  LAND_Z, WIND_N, WIND_Y, STR_N, D1S, FLIGHT_Y, windRay, W2, LEN2, DEPTH2, DEPTH2_FAR, STORE_X, RAIL_X, STORE_Y,
  STORE_T, STORE_DOOR_X0, STORE_DOOR_X1, back2, slabPoly, P, winXabs, buildSpec, AREA2, AREA_STORE, FREE1, VOID,
  PASSAGE, m2, cm, U_LOW, U_HIGH, BEAMS, STORE_BEAMS, BEAM_Z, CLOSET_X, CLOSET_T, Y_CUT, STAIR_T, soffitAt,
  partTop, BACK_W, AREA_WC, RAIL_H, STAIR_RAIL_H } from './geometry.js';
import { points as ELEC_POINTS } from '../data/elektrika.js';
import { fixtures as FIXTURES, pipes as PIPES } from '../data/santehnika.js';
import { furniture as FURNITURE } from '../data/mebel.js';
import { equipment as EQUIPMENT } from '../data/oborudovanie.js';
import { partitions as PARTITIONS, newDoors as NEW_DOORS, curtains as CURTAINS } from '../data/otdelka.js';
import { BAR_ITEMS, BAR_LEN, BAR_GAP, EQ_FRONT, GUEST, frontOf, TABLES1, TOP_ITEMS } from './bar.js';
import * as GEO from './geometry.js';          // для помощников альбома внизу файла (имена — через GEO., чтобы не дублировать импорт)
import * as ENG from './engineering.js';

/* Единицы подписей. Сайт — сантиметры; альбом (docs/docs.js) ставит PAPER.units = 'mm' до сборки листов.
   ch — оценка ширины знака в долях высоты шрифта (IBM Plex Sans) для раскладки подписей. */
export const PAPER = { units: 'cm', ch: 0.58 };
/* Размеры на бумаге для масштаба 1:N — в единицах чертежа (см модели): u(мм) = мм·N/10.
   Текст и знаки задаются в мм бумаги и не зависят от масштаба (ГОСТ 2.304: шрифт не меньше 2,5 мм). */
export function paperFs(N = 25){
  const u = mm => mm * N / 10, dim = u(2.8);
  return { N, u, tag: u(3.2), sub: u(2.6), dim, dfs: dim / .9, room: u(4.0), title: u(4.0),
           sym: u(2.0), gap: u(1.0), ch1: u(8), ch2: u(15) };
}
/* Lc(v) — длина в см модели как подпись в единицах листа: на сайте как dec(v) (Lc(v, 0) — как cm(v)), в альбоме — мм.
   Возвращает строку-объект: dimS понимает, что число уже пересчитано, и второй раз не умножает. */
class LcStr extends String {}
export function Lc(v, dp = 1){
  if (PAPER.units === 'mm') return new LcStr(String(Math.round(v * 10)));
  return new LcStr(dp === 0 ? String(Math.round(v)) : String(Math.round(v * 10) / 10).replace('.', ','));
}
const PURE_NUM = /^≈?\d+(,\d+)?$/;
function dimLab(lab, raw){            // подпись размера: чистое число в см → мм на листах альбома
  const s = String(lab);
  if (raw || lab instanceof LcStr || PAPER.units !== 'mm' || !PURE_NUM.test(s)) return s;
  const q = s.startsWith('≈');
  return (q ? '≈' : '') + String(Math.round(parseFloat(s.replace('≈', '').replace(',', '.')) * 10));
}

/* щит и ввод коммуникаций на плане нужного этажа */
function engS(floor, fs){
  let s = '';
  for (const p of ELEC_POINTS) if (p.floor === floor && p.type === 'panel') {
    s += rectS(p.x, p.y - p.w/2, p.x + (p.d || 15), p.y + p.w/2, 'ink');
    s += textS(p.x + (p.d || 15) + fs*1.1, p.y, p.id, 'lbl', fs*.85);
  }
  for (const f of FIXTURES) if (f.floor === floor && f.type === 'riser') {
    s += `<circle class="water" cx="${r1(f.x)}" cy="${r1(-(f.y - 9))}" r="${r1(fs*.35)}"/><circle class="sewer" cx="${r1(f.x - 2)}" cy="${r1(-(f.y + 10))}" r="${r1(fs*.45)}"/>`;
    s += textS(f.x - fs*1.2, f.y, 'ввод В1, К1', 'lbl', fs*.7, { anchor:'end' });
  }
  return s;
}

export const SEC_A_Y = Math.round(DEPTH2 * 0.44);                     // разрез А–А: вдоль фасада
export const secBX = () => Math.round(winXabs() + Math.min(36, P.winD / 2 - 5));   // разрез Б–Б: через круглое окно

const r1 = n => Math.round(n*10)/10;
const pt = (x,y) => `${r1(x)},${r1(-y)}`;
const polyS = (pts, cls, extra='') => `<polygon class="${cls}" points="${pts.map(p => pt(p[0],p[1])).join(' ')}" ${extra}/>`;
const plineS = (pts, cls, extra='') => `<polyline class="${cls}" points="${pts.map(p => pt(p[0],p[1])).join(' ')}" ${extra}/>`;
const lineS = (x1,y1,x2,y2,cls,extra='') => `<line class="${cls}" x1="${r1(x1)}" y1="${r1(-y1)}" x2="${r1(x2)}" y2="${r1(-y2)}" ${extra}/>`;
const rectS = (x0,y0,x1,y1,cls) => polyS([[x0,y0],[x1,y0],[x1,y1],[x0,y1]], cls);
function textS(x,y,str,cls,fs,{ anchor='middle', rot=0 }={}){
  return `<text class="${cls}" x="${r1(x)}" y="${r1(-y)}" font-size="${r1(fs)}" text-anchor="${anchor}" dominant-baseline="central"${rot ? ` transform="rotate(${r1(rot)} ${r1(x)} ${r1(-y)})"` : ''}>${str}</text>`;
}
/* Размер. lab — число в см (в альбоме само станет мм) или готовая подпись; q — оценка (≈, оранжевым).
   opt (для листов альбома): raw — не пересчитывать число; gap — отступ выносной линии от предмета, over — её выход
   за размерную линию (в единицах чертежа); tOff = [вдоль, поперёк] — сдвиг числа, lead — выноска от середины к числу. */
function dimS(x1,y1,x2,y2,off,lab,fs,q=false,opt={}){
  const dx = x2-x1, dy = y2-y1, L = Math.hypot(dx,dy), ux = dx/L, uy = dy/L, nx = -uy, ny = ux;
  const sg = off >= 0 ? 1 : -1, g = opt.gap ?? fs*.25, o = opt.over ?? fs*.35, tk = fs*.28;
  const q1 = [x1+nx*off, y1+ny*off], q2 = [x2+nx*off, y2+ny*off];
  let s = '';
  if (Math.abs(off) > g) {
    s += lineS(x1+nx*sg*g, y1+ny*sg*g, q1[0]+nx*sg*o, q1[1]+ny*sg*o, 'dl');
    s += lineS(x2+nx*sg*g, y2+ny*sg*g, q2[0]+nx*sg*o, q2[1]+ny*sg*o, 'dl');
  }
  s += lineS(q1[0]-ux*o*.6, q1[1]-uy*o*.6, q2[0]+ux*o*.6, q2[1]+uy*o*.6, 'dl');
  for (const q of [q1,q2]) s += lineS(q[0]-(ux+nx)*tk, q[1]-(uy+ny)*tk, q[0]+(ux+nx)*tk, q[1]+(uy+ny)*tk, 'dl tick');
  if (opt.noText) return s;
  let ang = Math.atan2(-dy, dx)*180/Math.PI; if (ang > 90) ang -= 180; if (ang <= -90) ang += 180;
  const lb = dimLab(lab, opt.raw);
  const txt = q && /^[\d,. ]+$/.test(lb) ? `≈${lb}` : lb;     // оценка — со знаком ≈
  const [ta, tp] = opt.tOff || [0, 0], mx = (q1[0]+q2[0])/2, my = (q1[1]+q2[1])/2;
  const tx = mx + nx*sg*(fs*.62 + tp) + ux*ta, ty = my + ny*sg*(fs*.62 + tp) + uy*ta;
  if (opt.lead) s += lineS(mx, my, tx - nx*sg*fs*.5*Math.sign(fs*.62 + tp), ty - ny*sg*fs*.5*Math.sign(fs*.62 + tp), 'dl');
  s += textS(tx, ty, txt, 'dt' + (q ? ' q' : ''), fs*.9, { rot:ang });
  return s;
}
function gridS(x0,x1,y0,y1,step){
  let s = '';
  for (let x = Math.ceil(x0/step)*step; x <= x1; x += step) s += lineS(x,y0,x,y1,'grid');
  for (let y = Math.ceil(y0/step)*step; y <= y1; y += step) s += lineS(x0,y,x1,y,'grid');
  return s;
}
function wallPolys(w){
  const [ax,ay] = w.a, [bx,by] = w.b, L = w.L, ux = (bx-ax)/L, uy = (by-ay)/L, nx = uy, ny = -ux, t = w.t;
  const ops = [...w.openings].sort((p,q) => p.u0 - q.u0);
  const ranges = []; let s0 = -w.extA;
  for (const o of ops) { ranges.push([s0, o.u0]); s0 = o.u1; }
  ranges.push([s0, L + w.extB]);
  let s = '';
  for (const [u0,u1] of ranges) {
    if (u1 - u0 < .1) continue;
    const A = [ax+ux*u0, ay+uy*u0], B = [ax+ux*u1, ay+uy*u1];
    s += polyS([A, B, [B[0]+nx*t, B[1]+ny*t], [A[0]+nx*t, A[1]+ny*t]], 'w');
  }
  for (const o of ops) {
    const A = [ax+ux*o.u0, ay+uy*o.u0], B = [ax+ux*o.u1, ay+uy*o.u1];
    s += lineS(A[0],A[1],B[0],B[1],'thin') + lineS(A[0]+nx*t,A[1]+ny*t,B[0]+nx*t,B[1]+ny*t,'thin');
    s += lineS(A[0]+nx*t/2,A[1]+ny*t/2,B[0]+nx*t/2,B[1]+ny*t/2,'glass');
  }
  return s;
}
function scaleBar(x,y,meters,fs){
  let s = '';
  for (let i = 0; i < meters; i++) s += polyS([[x+i*100,y],[x+(i+1)*100,y],[x+(i+1)*100,y+fs*.3],[x+i*100,y+fs*.3]], i % 2 ? 'fl' : 'ink', 'stroke="currentColor"');
  s += polyS([[x,y],[x+meters*100,y],[x+meters*100,y+fs*.3],[x,y+fs*.3]], 'thin');
  s += textS(x, y-fs*.7, '0', 'sub', fs*.85) + textS(x+meters*100, y-fs*.7, `${meters} м`, 'sub', fs*.85);
  return s;
}
/* Лестница на плане. part: 'all' — целиком; 'lower' — план 1 этажа: нижний марш, забежные ступени
   и площадка, а верхний марш над баристами — только пунктир его края (он над головой);
   'upper' — план 2 этажа: площадка и верхний марш, нижний марш — тонкий пунктирный контур.
   Владелец 03.12.2026: на каждом листе — только та часть лестницы, которая нужна, без наложений.
   so.text === false — без надписи «край верхнего марша» (подоснова листов разделов). */
function stairS(withLabels, fs, id, part = 'all', so = {}){
  const lo = part !== 'upper', up = part !== 'lower';
  let s = '';
  if (lo) s += rectS(0,0,SW,L1,'st');
  else s += rectS(0,0,SW,LOW_L,'stGhost') + rectS(0,LOW_L,SW,L1,'st');
  if (up) s += polyS([[SW,FLIGHT_Y],[W1,FLIGHT_Y],[W1,back1(W1)],[SW,back1(SW)]],'st');
  else if (so.edge !== false) s += lineS(SW, FLIGHT_Y, W1, FLIGHT_Y, 'dash');     // so.edge === false — край марша рисует лист сам
  if (lo) {
    s += lineS(SW, 0, SW, WIND_Y, 'tr');
    for (let k = 1; k < WIND_N; k++) { const p = windRay(270 - k*90/WIND_N); s += lineS(SW, WIND_Y, p[0], p[1], 'tr'); }
    for (let j = 0; j <= STR_N; j++) s += lineS(0, WIND_Y+j*D1S, SW, WIND_Y+j*D1S, 'tr');
  }
  if (up) {
    s += lineS(SW,FLIGHT_Y,SW,back1(SW),'tr');
    for (let k = 1; k < UP_N; k++) { const x = SW+k*D2; s += lineS(x,FLIGHT_Y,x,back1(x),'tr'); }
  }
  const arc = [], rr = SW/2, yWalk = back1(0) - 29;
  for (let i = 0; i <= 12; i++) { const a = (270 - i*7.5) * Math.PI/180; arc.push([SW + rr*Math.cos(a), WIND_Y + rr*Math.sin(a)]); }
  const full = [[SW+26,rr], ...arc, [rr,yWalk], [W1-12,yWalk]];
  const path = lo && up ? full : lo ? full.slice(0, -1) : [[rr,yWalk], [W1-12,yWalk]];
  s += `<circle class="ah" cx="${r1(path[0][0])}" cy="${r1(-path[0][1])}" r="${fs*.28}"/>`;
  s += plineS(path, 'walk', `marker-end="url(#ah-${id})"`);
  if (lo) s += lineS(SW, WIND_Y, SW, LOW_L, 'thin') + lineS(SW+2, WIND_Y, SW+2, LOW_L, 'rail');
  if (up) s += lineS(SW, FLIGHT_Y, W1, FLIGHT_Y, 'rail');
  if (withLabels && lo) s += textS(SW - 7, LOW_L - 34, `4. лестница, ${SW}`, 'lbl', fs*.8, { rot:-90 });
  if (!up && so.text !== false) s += textS((SW + W1)/2, FLIGHT_Y + fs*.55, 'край верхнего марша (над головой)', 'sub', fs*.55);
  return s;
}
function svgDoc(id, minX, maxX, minY, maxY, fs, body, title){
  const ah = fs*.9;
  return `<svg class="plan" viewBox="${minX} ${-maxY} ${maxX-minX} ${maxY-minY}" role="img" aria-label="${title}">
  <defs><marker id="ah-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="${ah}" markerHeight="${ah}" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 L10 5 L0 10 z" class="ah"/></marker></defs>
  ${body}</svg>`;
}

/* оборудование бара у задней стены и барная стойка; detail — подробные подписи для схемы бара */
const dec = v => String(Math.round(v * 10) / 10).replace('.', ',');
function wrapWords(str, maxCh){
  const lines = []; let cur = '';
  for (const w of str.split(' ')) { if (cur && (cur + ' ' + w).length > maxCh) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }
  if (cur) lines.push(cur);
  return lines;
}
/* bo.minF — меньше этого шрифта подпись прибора на столешнице внутрь не пишется, а уходит в bo.spill
   (лист ТХ-1 ставит её рядом на выноске); без bo — как на сайте */
function barS(fs, detail, bo = {}){
  let s = '';
  for (const it of BAR_ITEMS) {
    s += rectS(it.x0, it.y0, it.x1, it.y1, 'eq');
    const cx = (it.x0 + it.x1) / 2, w = it.x1 - it.x0;
    let ty0 = it.y0;                // низ места под подписи
    if (it.sink) {                  // чаша у передней кромки, со стороны бариста
      const bw = Math.min(29, w - 10), bd = Math.min(34, it.depth - 20), bx = cx - bw/2, by = it.y0 + 6;
      s += rectS(bx, by, bx + bw, by + bd, 'thin') + `<circle class="thin" cx="${r1(cx)}" cy="${r1(-(by + bd/2))}" r="2.5"/>`;
      ty0 = by + bd;
    }
    if (!detail) { s += textS(cx, it.y1 - 12, it.id, 'lbl in', fs*.75); continue; }
    if (TOP_ITEMS.some(c => c.on === it.id)) { s += textS(it.x0 + 2, it.y0 + fs*.55, it.id, 'lbl in', fs*.7, { anchor:'start' }); continue; }
    const lines = wrapWords(it.name, Math.floor((w - 4) / (fs*.72*.62)));
    const size = `${dec(it.length)}×${dec(it.depth)}`, hh = `h ${dec(it.h)}`;
    const maxLen = Math.max(...lines.map(l => l.length), size.length, hh.length);
    const f2 = Math.min(fs*.72, (w - 3) / (maxLen * .62));
    const rows = [[it.id, 'lbl', fs*.85], ...lines.map(l => [l, 'sub', f2]), [size, 'dt', f2], [hh, 'dt', f2]];
    const lh = fs*.95, top = (ty0 + it.y1) / 2 + (rows.length - 1) * lh / 2;
    rows.forEach(([t, cls, f], i) => { s += textS(cx, top - i*lh, t, cls + ' in', f); });
  }
  for (const t of TABLES1) {
    s += rectS(t.x - t.w/2, t.y - t.d/2, t.x + t.w/2, t.y + t.d/2, 'eq');
    if (detail) s += textS(t.x - t.w/2 + 2, t.y - t.d/2 + fs*.55, `${t.id} стол ${t.w}×${t.d}`, 'sub in', fs*.62, { anchor:'start' });
  }
  for (const c of TOP_ITEMS) {
    s += rectS(c.x0, c.y0, c.x1, c.y1, 'teq');
    const nm = c.name.split(/[ ,]/)[0].toLowerCase().replace('аппарат', 'запайка'), w = c.x1 - c.x0, h = c.y1 - c.y0;
    const tall = h > w * 1.4, avail = (tall ? h : w) - 2;
    const f = Math.min(fs*.68, avail / (nm.length * .62)), rot = tall ? -90 : 0;
    const kw = detail && c.power ? `${dec(c.power)} кВт` : '';
    if (bo.minF && bo.spill && f < bo.minF) { bo.spill.push({ x: c.x, y: c.y, nm, kw, on: c.on, id: c.id }); continue; }
    s += textS(c.x, c.y + (kw && !tall ? f*.55 : 0), nm, 'lbl in', f, { rot });
    if (kw) s += tall ? textS(c.x + f*1.05, c.y, kw, 'dt in', f*.85, { rot }) : textS(c.x, c.y - f*.6, kw, 'dt in', f*.85);
  }
  return s + guestS(fs, detail);
}

/* гостевой бар: столешница, линия каркаса с подсветкой, витрина справа, места на столешнице */
function rowsS(cx, cy, w, rows, fs){            // строки подписи по центру, шрифт ужимается под ширину
  const maxLen = Math.max(...rows.map(r => r[0].length));
  const lh = fs*.95, top = cy + (rows.length - 1) * lh / 2;
  return rows.map(([t, cls, f], i) => textS(cx, top - i*lh, t, cls + ' in', Math.min(f, (w - 3) / (maxLen * .62)))).join('');
}
function guestS(fs, detail){
  const g = GUEST, v = g.vit, cy = (g.yTop + g.yBack) / 2;
  let s = rectS(g.x0, g.yTop, v.x0, g.yBack, 'gb');
  s += lineS(g.x0, g.yBody, g.x1, g.yBody, 'led');
  s += rectS(g.screen.x0, g.yBody - 2.5, g.screen.x1, g.yBody, 'scr hid');      // экран на фасаде, под свесом
  if (detail) s += textS((g.screen.x0 + g.screen.x1)/2, g.yTop - 7, 'LED-экран стойки', 'sub', fs*.6);
  s += rectS(v.x0, v.y0, v.x1, v.y1, 'eq');
  if (!detail) {
    return s + textS((g.x0 + v.x0)/2, cy, 'гостевой бар', 'lbl in', fs*.7) + textS((v.x0 + v.x1)/2, (v.y0 + v.y1)/2, 'витрина', 'lbl in', fs*.7);
  }
  for (const z of g.zones) {
    const zx = (z.x0 + z.x1) / 2;
    if (z.item) {
      const it = z.item, y1 = g.yBack - 3;
      s += rectS(zx - it.w/2, y1 - it.d, zx + it.w/2, y1, 'eq') + textS(zx, y1 - it.d/2, z.name.toLowerCase(), 'lbl in', fs*.7);
    } else if (z.hole) {
      s += `<circle class="hole" cx="${r1(zx)}" cy="${r1(-cy)}" r="${r1(z.hole/2)}"/>` + textS(zx, cy, 'урна', 'sub in', fs*.6);
    } else {
      s += rectS(z.x0 + 3, g.yTop + 3, z.x1 - 3, g.yBack - 3, 'zone');
      s += rowsS(zx, cy, z.x1 - z.x0 - 6, wrapWords(z.name.toLowerCase(), 9).map(l => [l, 'lbl', fs*.72]), fs);
    }
  }
  s += rowsS((v.x0 + v.x1)/2, (v.y0 + v.y1)/2, v.x1 - v.x0,
    [['Витрина', 'lbl', fs*.8], ['Carboma', 'sub', fs*.7], ['встраиваемая', 'sub', fs*.7], [`${dec(v.length)}×${dec(v.depth)}`, 'dt q', fs*.7]], fs);
  return s;
}

/* Схема барной зоны: вид сверху крупно, вход снизу */
export function planBar(o = {}){       // o.album — лист ТХ-1: без сетки, щит контуром с подписью на выноске за стеной
  const fs = 9, sp = buildSpec(), g = GUEST, v = g.vit, album = !!o.album, Tp = paperFs(o.scale || 20);
  const over = BAR_GAP < 0;
  const minX = -82, maxX = W1 + 66, minY = g.yTop - (album ? 79 : 88), maxY = L1 + (over ? (album ? 102 : 112) : 86);   // на листе поле плотнее: чертёж 1:20 помещается над штампом
  let b = album ? '' : gridS(minX, maxX, minY, maxY, 50);
  b += polyS(F1, 'fl');
  sp.s1.forEach(w => { b += wallPolys(w); });
  b += wallPolys(sp.part);
  // лестница над головой: край нижнего марша и край верхнего марша
  b += plineS([[SW, Y_CUT], [SW, FLIGHT_Y], [W1, FLIGHT_Y]], 'dash');
  b += textS((SW + W1)/2 - 30, (FLIGHT_Y + EQ_FRONT)/2, `над головой марш, низ ${U_LOW}–${U_HIGH}`, 'sub', fs*.72);
  if (over) b += textS(W1 - 3, (FLIGHT_Y + EQ_FRONT)/2, `длиннее стены на ${dec(-BAR_GAP)}`, 'dt q', fs*.72, { anchor:'end' });
  b += textS(SW/2, g.yBack - 23, 'под маршем', 'sub', fs*.7) + textS(SW/2, g.yBack - 32, `низ ${cm(soffitAt(g.yTop))}–${cm(soffitAt(FLIGHT_Y))}`, 'sub', fs*.7);
  // электрощит: на сайте — поверх оборудования (видно, над чем висит); на листе — тонкий контур до подписей
  // оборудования (номер О1 под щитом остаётся виден), подпись — за стеной на выноске
  const panels = ELEC_POINTS.filter(p => p.floor === 1 && p.type === 'panel');
  if (album) for (const p of panels) b += polyS(boxPts(p.x, p.y - p.w/2, p.x + (p.d || 15), p.y + p.w/2), 'ol', 'fill="none"');
  const spill = [];
  b += barS(fs, true, album ? { minF: Tp.sub, spill } : {});
  for (const p of panels) {
    const d = p.d || 15, py0 = p.y - p.w/2, py1 = p.y + p.w/2;
    const sink = BAR_ITEMS.find(i => i.sink && i.x0 < p.x + d && i.x1 > p.x && i.y0 < py1 && i.y1 > py0);
    if (album) {
      const xt = -T - Tp.u(2.5), yt = p.y + Tp.u(8);
      b += lineS(p.x + d / 2, p.y, xt + Tp.u(.5), yt - Tp.tag * .5, 'ldr') + textS(xt, yt, p.id, 'tg', Tp.tag, { anchor:'end' });
      if (sink) b += textS(xt, yt - Tp.tag * 1.15, 'над мойкой!', 'dt q', Tp.sub, { anchor:'end' });
      continue;
    }
    b += rectS(p.x, py0, p.x + d, py1, 'ink');
    b += textS(p.x - 5, (py0 + py1) / 2, sink ? `${p.id} над мойкой!` : p.id, sink ? 'dt q' : 'lbl', fs*.8, { anchor:'end' });
  }
  if (album && spill.length) {           // приборы на столешницах, чья подпись внутрь не влезает, — рядом на выноске
    const L = labelLayer(Tp, [minX, maxX, minY, maxY]);
    for (const i of BAR_ITEMS) L.obstacle([i.x0, i.y0, i.x1, i.y1]);
    for (const t of TABLES1) L.obstacle([t.x - t.w/2, t.y - t.d/2, t.x + t.w/2, t.y + t.d/2]);
    L.obstacle([g.x0, g.yTop, v.x1, g.yBack]);
    for (const c of spill) L.add({ x: c.x, y: c.y, id: c.id, leader: true, dir: BAR_ITEMS.some(i => i.id === c.on) ? [0, -1] : [1, 0], offsets: [2, 5, 9, 14, 20, 26, 32, 40],
      lines: [[c.nm, 'lbl', Tp.sub], ...(c.kw ? [[c.kw, 'dt', Tp.sub]] : [])] });
    b += L.render();
  }
  // цепочка размеров вдоль задней стены и общий размер
  const chain = [...BAR_ITEMS.map(i => [i.x0, i.x1, dec(i.length)]), ...(BAR_GAP > 0.5 ? [[BAR_ITEMS.at(-1).x1, BACK_W, dec(BAR_GAP)]] : [])];
  for (const [x0, x1, lab] of chain) b += dimS(x0, back1(x0), x1, back1(x1), 44, lab, fs*.9);
  if (over) {
    b += dimS(0, L1, BAR_LEN, back1(BAR_LEN), 68, `оборудование ${dec(BAR_LEN)}`, fs*.9, true);
    b += dimS(0, L1, BACK_W, R1, 92, `стена ${dec(BACK_W)}`, fs*.9);
  } else b += dimS(0, L1, BACK_W, R1, 68, dec(BACK_W), fs*.9);
  // глубины: первая позиция — слева за стеной, последняя — справа за стеной
  const s1 = BAR_ITEMS[0], sl = BAR_ITEMS.at(-1);
  b += dimS(0, s1.y0, 0, s1.y1, 44, dec(s1.depth), fs*.9);
  b += dimS(BACK_W, sl.y0, BACK_W, sl.y1, -44, dec(sl.depth), fs*.9);
  // проход бариста: там, где оборудование выступает сильнее всего; и отдельно за витриной
  const near = BAR_ITEMS.filter(i => i.x1 > g.x0 && i.x0 < v.x0).sort((p, q) => p.y0 - q.y0)[0];
  const xa = (Math.max(near.x0, g.x0) + Math.min(near.x1, v.x0)) / 2;
  b += dimS(xa, g.yBack, xa, near.y0, 0, cm(near.y0 - g.yBack), fs*.9);
  const xv = v.x0 + (v.x1 - v.x0) * .6;
  b += dimS(xv, v.y1, xv, frontOf(v.x0, v.x1), 0, dec(g.vitAisle), fs*.9);
  b += textS((g.x0 + v.x0)/2, (g.yBack + near.y0)/2, 'место бариста', 'lbl', fs*.9);
  // гостевой бар: глубина столешницы и каркаса у левого края, витрина — справа за стеной
  b += dimS(g.x0 + 9, g.yTop, g.x0 + 9, g.yBody, 0, g.top.overhang, fs*.7);
  b += dimS(g.x0 + 9, g.yBody, g.x0 + 9, g.yBack, 0, g.body.depth, fs*.8);
  b += dimS(v.x1, v.y0, v.x1, v.y1, -44, dec(v.depth), fs*.9, true);
  // по фронту: столешница, витрина, вся длина
  b += dimS(g.x0, g.yTop, v.x0, g.yTop, -16, dec(v.x0 - g.x0), fs*.85);
  b += dimS(v.x0, g.yTop, v.x1, g.yTop, -16, dec(v.length), fs*.85, true);
  b += dimS(g.x0, g.yTop, g.x1, g.yTop, -32, g.length, fs*.9);
  // проход слева между стойкой и лестницей
  const gy = (g.yTop + g.yBack) / 2;
  b += dimS(SW, gy, g.x0, gy, 0, cm(g.passLeft), fs*.85, g.passLeft < 60);
  if (g.passLeft < 60) b += textS((SW + g.x0)/2, g.yTop - 8, 'проход мал!', 'dt q', fs*.6);
  b += textS((g.x0 + g.x1)/2, g.yTop - 50, 'Гостевой бар', 'lbl', fs*.95);
  b += textS((g.x0 + g.x1)/2, g.yTop - 61, `столешница ${g.top.depth} со свесом ${g.top.overhang} и подсветкой, каркас ${g.body.depth}`, 'sub', fs*.72);
  b += textS((g.x0 + g.x1)/2, g.yTop - 74, 'гости · вход внизу ↓', 'sub', fs*.75);
  return svgDoc('bar', minX, maxX, minY, maxY, fs, b, 'Схема барной зоны');
}

/* Гостевой бар — вид со стороны гостей (фасад). X как на плане, вверх — высота от пола. */
export function elevGuest(){
  const fs = 7, g = GUEST, v = g.vit, H = g.height, tT = g.top.thickness, sc = g.screen;
  const zVb = v.legs + v.baseH, zVt = v.legs + v.h;           // верх нижнего корпуса витрины, верх витрины
  const minX = g.x0 - 40, maxX = W1 + 58, minY = -34, maxY = Math.max(zVt, H) + 34;
  let b = gridS(minX, maxX, 0, maxY, 50);
  b += rectS(W1, minY + 6, W1 + T, maxY - 4, 'w');            // правая стена
  b += lineS(minX, 0, W1, 0, 'thin');                          // пол
  const pl = g.inside.plinth;
  b += rectS(g.x0, 0, v.x1, pl, 'eq');                         // цоколь, утоплен от лица на setback
  b += rectS(g.x0, pl, v.x0, H - tT, 'sheet');                 // каркас: металлический лист
  b += rectS(v.x0, pl, v.x1, zVb, 'sheet');                    // лист под витриной
  b += rectS(g.x0, H - tT, v.x0, H, 'top');                    // столешница
  b += lineS(g.x0 + 1, H - tT - .8, v.x0 - 1, H - tT - .8, 'led');
  b += rectS(v.x0, zVb, v.x1, zVt, 'vglass');                  // витрина
  for (const z of v.shelves) b += lineS(v.x0 + 3, zVb + z, v.x1 - 3, zVb + z, 'muted');
  b += rowsS((v.x0 + v.x1)/2, zVt - 10, v.x1 - v.x0, [['витрина', 'lbl', fs*.9], [v.model, 'sub', fs*.8]], fs);
  for (let r = 0; r < sc.rows; r++) for (let c = 0; c < sc.cols; c++) {
    const x = sc.x0 + c * sc.module.w, z = sc.z0 + r * sc.module.h;
    b += rectS(x, z, x + sc.module.w, z + sc.module.h, 'scr');
  }
  b += textS((sc.x0 + sc.x1)/2, (sc.z0 + sc.z1)/2, `LED-экран ${sc.cols}×${sc.rows}`, 'scrT', fs*.9);
  const kz = g.zones.find(z => z.item);
  if (kz) { const cx = (kz.x0 + kz.x1)/2; b += rectS(cx - kz.item.w/2, H, cx + kz.item.w/2, H + 26, 'eq') + textS(cx, H + 13, 'касса', 'lbl in', fs*.85); }
  b += textS((g.x0 + v.x0)/2, sc.z0 / 2, g.body.finish.replace('металлический каркас, лицевой ', ''), 'onDark', fs*.8);
  b += textS(g.x0, maxY - 12, `столешница под мрамор, подсветка под свесом · высота ${H} — оценка`, 'sub', fs*.75, { anchor:'start' });
  // размеры
  b += dimS(g.x0, 0, v.x0, 0, -10, dec(v.x0 - g.x0), fs*.85);
  b += dimS(v.x0, 0, v.x1, 0, -10, dec(v.length), fs*.85, true);
  b += dimS(g.x0, 0, g.x1, 0, -22, g.length, fs*.9);
  b += dimS(g.x0, 0, g.x0, H, 16, H, fs*.9, true);
  b += dimS(W1, 0, W1, zVt, -(T + 12), cm(zVt), fs*.9, true);
  b += dimS(sc.x0, sc.z0, sc.x1, sc.z0, -7, `${sc.w} = ${sc.cols}×${sc.module.w}`, fs*.8);
  b += dimS(sc.x0, sc.z0, sc.x0, sc.z1, 7, `${sc.h}`, fs*.8);
  b += dimS(sc.x1, sc.z1, sc.x1, H - tT, -7, sc.fromTop, fs*.75, true);
  b += dimS(g.x0, sc.z1, sc.x0, sc.z1, 7, dec(sc.x0 - g.x0), fs*.75) + dimS(sc.x1, sc.z0, v.x0, sc.z0, -7, dec(v.x0 - sc.x1), fs*.75);
  b += dimS(v.x1 - 8, 0, v.x1 - 8, zVb, 0, dec(zVb), fs*.8) + dimS(g.x0 + 14, 0, g.x0 + 14, pl, 0, pl, fs*.7);
  b += textS(g.x0 + 22, pl / 2, `цоколь ${pl}, утоплен на ${g.inside.setback}`, 'sub in', fs*.6, { anchor:'start' });
  return svgDoc('barf', minX, maxX, minY, maxY, fs, b, 'Гостевой бар, вид от гостей');
}

export function planF1(opts = {}){     // opts.noBar — без оборудования бара (подложка для конструктора); opts.album — лист АР-1
  if (opts.album) return arPlan1(opts);
  const fs = 12, sp = buildSpec(), VBX1 = W1 + 256, cx = (SW + W1) / 2;
  let b = gridS(-170, VBX1 - 10, -250, L1 + 53, 100);
  b += polyS(F1, 'fl');
  b += stairS(true, fs, 'p1', 'lower');
  b += plineS([[RAIL_X,0],[RAIL_X,FLIGHT_Y],[W1,FLIGHT_Y]], 'dash');
  b += textS((RAIL_X+W1)/2, FLIGHT_Y/2, 'над головой — пол 2 этажа', 'sub', fs*.85, { rot:-90 });
  b += `<rect class="ghost" x="${W1+T}" y="${-L1-T}" width="${VBX1-W1-T}" height="${L1+2*T}"/>`;
  b += plineS([[VBX1,-T],[W1+T,-T],[W1+T,L1+T],[VBX1,L1+T]], 'dash');
  b += textS(W1+168, L1*0.66, 'соседнее помещение', 'sub', fs*.95) + textS(W1+168, L1*0.66-18, 'над ним зал 2 этажа →', 'sub', fs*.95);
  sp.s1.forEach(w => { b += wallPolys(w); });
  b += wallPolys(sp.part);
  // снесённая часть стенки кладовки и открытое место под лестницей
  if (Y_CUT < LOW_L) {
    b += rectS(CLOSET_X, Y_CUT, CLOSET_X + CLOSET_T, LOW_L, 'dash');
    b += textS(CLOSET_X - 9, (Y_CUT + LOW_L)/2 - 20, 'демонтаж', 'sub', fs*.8, { rot:-90 });
  }
  b += dimS(CLOSET_X + CLOSET_T, Y_CUT, CLOSET_X + CLOSET_T, back1(CLOSET_X), 30, `проход ${cm(back1(CLOSET_X) - Y_CUT)}`, fs*.85);
  b += textS(CLOSET_X/2, (WIND_Y + Y_CUT)/2 + 2, 'кладовка', 'sub', fs*.8, { rot:-90 });
  if (!opts.noBar) {
    b += barS(fs, false) + equip1S(fs);
    const ks = EQUIPMENT.filter(e => e.floor === 1 && e.kind === 'kiosk');
    if (ks.length) {                                   // привязки киосков: от фасада, между ними и до гостевого бара
      const fx = e => (e.rot || 0) % 180 ? e.d : e.w, fy = e => (e.rot || 0) % 180 ? e.w : e.d;   // габарит на плане с учётом поворота
      const kk = [...ks].sort((a, b) => a.y - b.y), k = kk[0], kl = kk.at(-1);
      const y0 = k.y - fy(k)/2, y1 = kl.y + fy(kl)/2, xk = Math.min(...kk.map(e => e.x - fx(e)/2)) - 6;
      b += dimS(xk, 0, xk, y0, 0, dec(y0), fs*.75, true) + dimS(xk, y1, xk, GUEST.yTop, 0, dec(GUEST.yTop - y1), fs*.75, true);
      b += textS(xk - fs*.9, (y0 + y1) / 2, `киоски ${kk.map(e => e.id).join(', ')} · ${k.w}×${k.d} · вплотную к стене`, 'sub', fs*.6, { rot:-90 });
    }
  }
  b += engS(1, fs);
  b += dimS(0, WIND_Y + 14, CLOSET_X, WIND_Y + 14, 0, cm(CLOSET_X), fs) + dimS(CLOSET_X, WIND_Y + 14, CLOSET_X + CLOSET_T, WIND_Y + 14, -14, cm(CLOSET_T), fs*.8);
  b += textS(cx, GUEST.yTop - 60, '1. Зал 1 этажа', 'lbl', fs*1.3) + textS(cx, GUEST.yTop - 80,`${cm(FREE1.w)} × ${cm(FREE1.d)} · ${m2(FREE1.w*FREE1.d/1e4)} м²`, 'sub', fs*.9);
  b += textS(cx, FLIGHT_Y+40, `2. Бар · под верхним маршем ${U_LOW}–${U_HIGH}`, 'sub', fs*.85);
  b += dimS(0, L1, D.floor1.backWall, R1, 48, String(D.floor1.backWall).replace('.', ','), fs);
  b += textS(VEST_CX, -VEST_D/2, '3. тамбур', 'sub', fs*.9);
  b += textS(VEST_CX, -VEST_D-46, 'вход ↑', 'lbl', fs);
  const yc = -(VEST_D + 80);
  b += dimS(0,0,VEST_X0,0,yc,cm(VEST_X0),fs) + dimS(VEST_X0,-VEST_D,VEST_X1,-VEST_D,-80,cm(VEST_X1-VEST_X0),fs) + dimS(VEST_X1,0,W1,0,yc,cm(W1-VEST_X1),fs);
  b += dimS(0,0,W1,0,yc-40,cm(W1),fs);
  b += dimS(0,0,0,L1,80,cm(L1),fs) + dimS(W1,0,W1,R1,-80,cm(R1),fs);
  b += dimS(VEST_X1,-VEST_D,VEST_X1,0,-40,cm(VEST_D),fs);
  b += dimS(0,back1(0)-17,SW,back1(SW)-17,0,cm(SW),fs) + dimS(SW,FLIGHT_Y-22,W1,FLIGHT_Y-22,0,cm(W1-SW),fs);
  b += dimS(SW,0,SW,LOW_L,-25,cm(LOW_L),fs) + dimS(W1-14,0,W1-14,FLIGHT_Y,0,cm(FLIGHT_Y),fs);
  b += textS(-170, yc-79, `Высота до пола 2 этажа ${H1}. Под верхним маршем — от ${U_LOW} слева до ${U_HIGH} справа.`, 'sub', fs*.95, { anchor:'start' });
  b += scaleBar(W1+36, yc-114, 2, fs);
  return svgDoc('p1', -180, VBX1, yc-129, L1+60, fs, b, 'План 1 этажа с размерами');
}

/* щит и ввод коммуникаций на листах АР: существующие — тонким контуром с пометкой «(сущ.)» */
function engArS(floor, Tp){
  let s = '';
  for (const p of ELEC_POINTS) if (p.floor === floor && p.type === 'panel') {
    const d = p.d || 15;
    s += rectS(p.x, p.y - p.w/2, p.x + d, p.y + p.w/2, 'ol');
    s += textS(p.x + d + Tp.u(1.5), p.y, `${p.id} (сущ.)`, 'sub', Tp.sub, { anchor:'start' });
  }
  for (const f of FIXTURES) if (f.floor === floor && f.type === 'riser') {
    s += `<circle class="thin" cx="${r1(f.x)}" cy="${r1(-(f.y - Tp.u(1.2)))}" r="${r1(Tp.u(.9))}" fill="none"/><circle class="thin" cx="${r1(f.x)}" cy="${r1(-(f.y + Tp.u(1.2)))}" r="${r1(Tp.u(1.1))}" fill="none"/>`;
    s += textS(f.x - Tp.u(2.5), f.y, 'ввод В1, К1 (сущ.)', 'sub', Tp.sub, { anchor:'end' });
  }
  return s;
}

/* АР-1 «Обмерный план 1 этажа. Демонтаж» (лист альбома, opts.album): только архитектура — стены, проёмы, лестница,
   демонтаж Дм1, край перекрытия 2 этажа, номера помещений, размеры цепочками в мм на 8 и 15 мм от стен.
   Без бара, киосков, сетки и линейки масштаба: масштаб — в заголовке чертежа. */
function arPlan1(opts){
  const Tp = paperFs(opts.scale || 25), fs = Tp.dfs, sp = buildSpec();
  const VBX1 = W1 + T + Tp.u(20);                         // полоса соседнего помещения справа
  const c1 = T + Tp.ch1, c2 = T + Tp.ch2, front = VEST_D + T;
  let b = polyS(F1, 'fl');
  b += stairS(false, fs, 'p1a', 'lower', { text: false, edge: false });
  b += lineS(SW, FLIGHT_Y, RAIL_X, FLIGHT_Y, 'dash');                                   // край верхнего марша (над головой)
  b += plineS([[RAIL_X, 0], [RAIL_X, FLIGHT_Y], [W1, FLIGHT_Y]], 'above', 'fill="none"');  // край перекрытия 2 этажа
  b += `<rect class="ghost" x="${r1(W1 + T)}" y="${r1(-L1 - T)}" width="${r1(VBX1 - W1 - T)}" height="${r1(L1 + 2 * T)}"/>`;
  b += plineS([[VBX1, -T], [W1 + T, -T], [W1 + T, L1 + T], [VBX1, L1 + T]], 'dash', 'fill="none"');
  b += textS(VBX1 - Tp.u(4), L1 * .3, 'соседнее помещение', 'sub', Tp.sub, { rot: -90 });
  sp.s1.forEach(w => { b += wallPolys(w); });
  b += wallPolys(sp.part);
  // Дм1: снесённая часть стенки кладовки — штриховой контур со штриховкой, номер на выноске
  if (Y_CUT < LOW_L) {
    const dm = boxPts(CLOSET_X, Y_CUT, CLOSET_X + CLOSET_T, LOW_L), ym = (Y_CUT + LOW_L) / 2;
    b += polyS(dm, 'dash', 'fill="none"') + hatchS(dm, Tp, { step: 1.5 });
    const xt = CLOSET_X + CLOSET_T + Tp.u(8), yt = ym + Tp.u(3);
    b += lineS(CLOSET_X + CLOSET_T, ym, xt - Tp.u(.6), yt - Tp.tag * .4, 'ldr') + textS(xt, yt, 'Дм1', 'tg', Tp.tag, { anchor:'start' });
  }
  b += dimS(CLOSET_X + CLOSET_T, Y_CUT, CLOSET_X + CLOSET_T, back1(CLOSET_X), Tp.u(12), `проход ${Lc(back1(CLOSET_X) - Y_CUT, 0)}`, fs);
  b += textS(CLOSET_X / 2, (WIND_Y + Y_CUT) / 2 + 2, 'кладовка', 'sub', Tp.sub, { rot: -90 });
  b += dimS(0, WIND_Y + Tp.u(5), CLOSET_X, WIND_Y + Tp.u(5), 0, Lc(CLOSET_X, 0), fs) + dimS(CLOSET_X, WIND_Y + Tp.u(5), CLOSET_X + CLOSET_T, WIND_Y + Tp.u(5), -Tp.u(5), Lc(CLOSET_T, 0), fs);
  b += engArS(1, Tp);
  // номера помещений Ø12, под номером зала — его размер в свету и площадь
  for (const r of ROOMS) if (r.floor === 1) b += roomTagS(r, Tp, { style: 'ar' });
  const z1 = ROOMS.find(r => r.n === 1);
  if (z1) b += textS(z1.at[0], z1.at[1] - Tp.u(6) - Tp.sub * .8, `${Lc(FREE1.w, 0)} × ${Lc(FREE1.d, 0)} · ${m2(FREE1.w * FREE1.d / 1e4)} м²`, 'rmS', Tp.sub);
  b += textS(VEST_X0 - T - Tp.u(2), -front + Tp.u(1), 'вход ↑', 'tg', Tp.tag, { anchor:'end' });
  // размеры: фасад — цепочка и общий; задняя стена — цепочка и общий; боковые стены — по одному
  b += dimS(0, 0, VEST_X0, 0, -(front + Tp.ch1), Lc(VEST_X0, 0), fs) + dimS(VEST_X0, -VEST_D, VEST_X1, -VEST_D, -(T + Tp.ch1), Lc(VEST_X1 - VEST_X0, 0), fs)
     + dimS(VEST_X1, 0, W1, 0, -(front + Tp.ch1), Lc(W1 - VEST_X1, 0), fs);
  b += dimS(0, 0, W1, 0, -(front + Tp.ch2), Lc(W1, 0), fs);
  b += dimS(0, back1(0), SW, back1(SW), c1, Lc(SW, 0), fs) + dimS(SW, back1(SW), BACK_W, R1, c1, Lc(BACK_W - SW), fs);
  b += dimS(0, back1(0), BACK_W, R1, c2, Lc(BACK_W), fs);
  b += dimS(0, 0, 0, L1, c1, Lc(L1, 0), fs) + dimS(W1, 0, W1, R1, -c1, Lc(R1, 0), fs);
  b += dimS(VEST_X1, -VEST_D, VEST_X1, 0, -(T + Tp.u(5)), Lc(VEST_D, 0), fs);
  b += dimS(SW, 0, SW, LOW_L, -Tp.u(4), Lc(LOW_L, 0), fs) + dimS(W1 - Tp.u(6), 0, W1 - Tp.u(6), FLIGHT_Y, 0, Lc(FLIGHT_Y, 0), fs);
  const m = Tp.u(4);
  return svgDoc('p1a', -(c1 + m), VBX1 + Tp.u(1), -(front + Tp.ch2 + m), Math.max(L1, R1) + c2 + m, fs, b, 'План 1 этажа: обмеры и демонтаж');
}

/* светильники этажа (data/elektrika.js, type 'light') — знаки ГОСТ 21.210-2014, табл. 7:
   светодиодный нелинейный — окружность с двумя вертикальными линиями (п. 3); линейный светодиодный —
   прямоугольник с двойным контуром (п. 6); лампа Эдисона в подвесном патроне — окружность с крестом
   и четырьмя штрихами (п. 15б); лента подсветки — дополнительный знак с пояснением (п. 4.7).
   Способ установки и высота — в подписи (ГОСТ 21.608-2021). detail — подпись «мощность / высота». */
const hzS = z => `${z >= 0 ? '+' : '−'}${(Math.abs(z) / 100).toFixed(3).replace('.', ',')}`;
export function lightSym(p, r){
  const x = p.x, y = p.y;
  if (p.kind === 'track') {          // шинопровод со спотами — дополнительный знак (ГОСТ 21.210, п. 4.7)
    const L = p.len / 2, n = p.spots || 4;
    let o = rectS(x - L, y - r * .18, x + L, y + r * .18, 'ltRail');
    for (let i = 0; i < n; i++) { const cx = x - L + (i + .5) * p.len / n; o += `<circle class="lt" cx="${r1(cx)}" cy="${r1(-y)}" r="${r1(r * .45)}"/>`; }
    return o;
  }
  if (p.kind === 'strip') {
    const L = p.len / 2;
    return rectS(x - L, y - r * .45, x + L, y + r * .45, 'lt') + rectS(x - L + r * .22, y - r * .22, x + L - r * .22, y + r * .22, 'ltIn');
  }
  let s = `<circle class="lt" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(r)}"/>`;
  if (p.kind === 'edison') {
    const k = r * .7;
    s += lineS(x - k, y - k, x + k, y + k, 'ltx') + lineS(x - k, y + k, x + k, y - k, 'ltx');
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) s += lineS(x + dx * r, y + dy * r, x + dx * r * 1.45, y + dy * r * 1.45, 'ltx');
  } else s += lineS(x - r * .38, y - r * .8, x - r * .38, y + r * .8, 'ltx') + lineS(x + r * .38, y - r * .8, x + r * .38, y + r * .8, 'ltx');
  return s;
}
export function lightsS(floor, fs, detail = false, lineOf = null){
  let s = '';
  const r = fs * .42;
  for (const p of ELEC_POINTS) if (p.floor === floor && p.type === 'light') {
    if (p.kind === 'cove') {          // оранжевая лента по верху стены
      const yy = p.y < 100 ? p.y + 6 : p.y - 6;
      s += lineS(p.x0, yy, p.x1, yy, 'cove') + textS(p.x0 + 14, yy + (p.y < 100 ? 1 : -1) * fs*.55, detail ? `${p.id}${lineOf ? ' · ' + lineOf(p.id) : ''} ${p.power} Вт, ${hzS(p.z)}` : p.id, 'ltT', fs*.5, { anchor:'start' });
      continue;
    }
    s += lightSym(p, r);
    const lx = p.x + (p.len ? p.len/2 + fs*.2 : r * (p.kind === 'edison' ? 1.5 : 1) + fs*.2), ly = p.y + r*.9;
    s += textS(lx, ly, lineOf ? `${p.id} · ${lineOf(p.id)}` : p.id, 'ltT', fs*.5, { anchor:'start' });
    if (detail) s += textS(lx, ly - fs*.5, `${p.power} Вт${p.mount === 'soffit' ? ' / по низу марша' : p.z ? ' / ' + hzS(p.z) : ''}`, 'skH', fs*.4, { anchor:'start' });
  }
  return s;
}

/* отдельно стоящее оборудование 1 этажа (киоски самообслуживания у входа) */
function equip1S(fs){
  let s = '';
  for (const e of EQUIPMENT) if (e.floor === 1 && e.d && e.kind === 'kiosk') s += itemS({ ...e, type: 'other', name: 'киоск' }, fs, 'eq');
  return s;
}

/* мебель, оборудование и сантехника по центру x/y с поворотом rot (против часовой).
   При rot 0 спинка со стороны фасада — в SVG это низ (y = −Y). Подпись всегда стоит прямо. */
const ITEM_LABEL = { sofa: 'диван', armchair: 'кресло', chair: 'стул', shelf: 'стеллаж', wc: 'унитаз', washbasin: 'раковина' };
function itemS(f, fs, cls, io = {}){          // io.noText — без подписи внутри (листы альбома ставят номер позиции сами)
  const w = f.w, d = f.d, rot = f.rot || 0;
  const fill = f.color ? ` style="fill:${f.color};fill-opacity:.35"` : '';            // цвет обивки, если задан
  let s = `<g transform="translate(${r1(f.x)} ${r1(-f.y)}) rotate(${-rot})"><rect class="${cls}" x="${r1(-w/2)}" y="${r1(-d/2)}" width="${w}" height="${d}" rx="2"${fill}/>`;
  if (f.type === 'sofa' || f.type === 'armchair') {
    const bt = 14, at = 13;
    s += `<rect class="fub" x="${r1(-w/2)}" y="${r1(d/2 - bt)}" width="${w}" height="${bt}"/>`;
    s += `<rect class="fub" x="${r1(-w/2)}" y="${r1(-d/2)}" width="${at}" height="${d - bt}"/><rect class="fub" x="${r1(w/2 - at)}" y="${r1(-d/2)}" width="${at}" height="${d - bt}"/>`;
  } else if (f.type === 'chair') s += `<rect class="fub" x="${r1(-w/2 + 3)}" y="${r1(d/2 - 7)}" width="${w - 6}" height="7"/>`;
  else if (f.type === 'wc') s += `<ellipse class="thin" cx="${r1(-w/2 + 38)}" cy="0" rx="22" ry="16"/>`;
  else if (f.type === 'washbasin') s += `<ellipse class="thin" cx="0" cy="${r1(-d/2 + 22)}" rx="18" ry="13"/>`;
  if (io.noText) return s + '</g>';
  const lab = ITEM_LABEL[f.type] ?? (f.type === 'table' ? (f.w >= 150 ? 'стол' : 'столик') : f.name.toLowerCase());
  const vw = rot % 180 === 0 ? w : d, vh = rot % 180 === 0 ? d : w, tall = vh > vw * 1.6;
  const fz = Math.min(fs*.5, ((tall ? vh : vw) - 4) / (lab.length * .62));
  s += `<g transform="rotate(${rot})"><text class="ft in" x="0" y="0" font-size="${r1(fz)}" text-anchor="middle" dominant-baseline="central"${tall ? ' transform="rotate(-90)"' : ''}>${lab}</text></g>`;
  return s + '</g>';
}
/* Зал 2 этажа поверх стен. Флаги o (все по умолчанию включены — сайт и старые листы не меняются):
   pipes, lights, partitions (П1 и Д1), curtains, labels (подписи П1, Д1, штор), notes (подушка в окне и надпись
   «за диванами…»), furniture, equipment, fixtures, tv, neon. false — не рисовать; 'ctx' (furniture, equipment, fixtures) —
   тонкий серый контур без подписи (класс .ctx). o.itemText === false — мебель без подписей внутри (номера ставит лист). */
function hall2S(fs, wx, o = {}){
  const on = k => o[k] !== false, lab = o.labels !== false;
  const grp = (k, str) => o[k] === 'ctx' ? `<g class="ctx">${str}</g>` : str;
  const noText = k => o[k] === 'ctx' || o.itemText === false;
  let s = '';
  // трасса коммуникаций
  if (o.pipes !== false) for (const p of PIPES) if (p.floor === 2) s += plineS(p.points, 'pipe');
  // перепланировка: новые стены и двери
  if (on('partitions')) for (const p of PARTITIONS) if (p.floor === 2) {
    const y1 = typeof p.y1 === 'number' ? p.y1 : back2(p.x);
    s += rectS(p.x, p.y0, p.x + p.t, y1, 'wn');
    if (lab) s += textS(p.x - 9, (p.y0 + y1) / 2, `${p.id} · ${cm(y1 - p.y0)}`, 'dt q', fs*.48, { rot:-90 });
  }
  if (on('partitions')) for (const dr of NEW_DOORS) if (dr.floor === 2 && dr.wall === 'склад-зал') {
    const x0 = STORE_X, x1 = STORE_X + STORE_T, y0 = dr.from, y1 = dr.from + dr.width;
    s += rectS(x0 - 1, y0, x1 + 1, y1, 'fl') + lineS(x0, y0, x1, y0, 'thin') + lineS(x0, y1, x1, y1, 'thin');
    s += lineS(x1, y0, x1 + dr.width, y0, 'thin') + `<path class="thin" d="M${r1(x1 + dr.width)} ${r1(-y0)} A${dr.width} ${dr.width} 0 0 0 ${r1(x1)} ${r1(-y1)}"/>`;
    if (lab) s += textS(x0 - 10, (y0 + y1) / 2, `${dr.id} · ${dr.width} · от фасада ${dr.from}`, 'dt q', fs*.48, { rot:-90 });
  }
  // шторы вдоль стены склада: волнистая линия, два полотна встык у двери
  if (on('curtains')) for (const c of CURTAINS) if (c.floor === 2) {
    const y1 = typeof c.y1 === 'number' ? c.y1 : back2(c.x), x = c.x - c.gap;
    const dr = NEW_DOORS.find(d => d.id === c.splitAt), ys = dr ? dr.from + dr.width / 2 : (c.y0 + y1) / 2;
    for (const [a, z] of [[c.y0, ys - 1], [ys + 1, y1]]) {
      const pts = []; for (let y = a; y <= z; y += 4) pts.push([x + 2.5 * Math.sin((y - a) / 16 * Math.PI * 2), y]);
      s += plineS(pts, 'curt');
    }
    if (lab) s += textS(x - 16, ys + 58, 'шторы', 'dt curtT', fs*.5, { rot:-90 });
  }
  // подушка в круглом окне
  if (on('notes')) s += rectS(wx - 42, -26, wx + 42, -5, 'dash') + textS(wx, -44, 'подушка в окне', 'sub', fs*.55);
  if (on('furniture')) s += grp('furniture', FURNITURE.filter(f => f.floor === 2).map(f => itemS(f, fs, f.type === 'shelf' ? 'shelf' : 'fu', { noText: noText('furniture') })).join(''));
  if (on('equipment')) s += grp('equipment', EQUIPMENT.filter(e => e.floor === 2 && e.d).map(e => itemS({ ...e, type: 'other', name: e.kind === 'freezer' ? 'ларь' : e.kind === 'fridge' ? 'хол. шкаф' : 'киоск' }, fs, 'eq', { noText: noText('equipment') })).join(''));
  if (on('tv')) for (const e of EQUIPMENT) if (e.floor === 2 && e.kind === 'tv' && e.wall === 'front')
    s += rectS(e.x - e.w/2, 3, e.x + e.w/2, 9, 'tvR') + textS(e.x, 20, `ТВ 55″ очередь, низ +${(e.z0/100).toFixed(3).replace('.', ',')}`, 'tvT', fs*.42);
  if (on('neon')) for (const e of EQUIPMENT) if (e.floor === 2 && e.kind === 'neon')
    s += lineS(e.x + 2, e.y - e.w/2, e.x + 2, e.y + e.w/2, 'neonL') + textS(e.x + (e.wall === 'left' ? 14 : -14), e.y, 'неон Coffee Exchange', 'neonT', fs*.42, { rot:-90 });
  // вход в санузел — через склад, прежней дверью склада (она остаётся как была)
  if (on('fixtures')) s += grp('fixtures', FIXTURES.filter(f => f.floor === 2 && f.w).map(f => itemS(f, fs, 'fx', { noText: noText('fixtures') })).join(''));
  const tx = (SW + STORE_X) / 2 + 40;          // подпись над трассой у задней стены (её y — от задней стены в этом месте)
  // зазор от спинок диванов до задней стены — из data/mebel.js (диваны спинкой к стене, rot 180)
  const sofaGap = Math.min(...FURNITURE.filter(f => f.floor === 2 && f.type === 'sofa' && f.rot === 180)
    .map(f => Math.min(back2(f.x - f.w / 2), back2(f.x + f.w / 2)) - f.y - f.d / 2));
  if (on('notes')) s += textS(tx, back2(tx) + 48, `за диванами${Number.isFinite(sofaGap) ? ` ${cm(sofaGap)} см` : ''} — трасса воды и канализации`, 'sub', fs*.55);
  if (o.lights !== false) s += lightsS(2, fs);
  return s;
}

/* АР-2 «Обмерный план 2 этажа. Перепланировка» (лист альбома, opts.album): стены, проёмы, второй свет, лестница,
   балки и скаты штрихом, окно и радиатор, П1 (новая стена со штриховкой), Д1, Ш1, линии разрезов, номера помещений 5–7,
   размеры цепочками в мм. Мебели, оборудования, сантехники, света, труб, ТВ и неона здесь нет — они на листах разделов. */
function arPlan2(opts){
  const Tp = paperFs(opts.scale || 40), fs = Tp.dfs, sp = buildSpec(), wx = sp.wx, s = P.slope, r = P.winD / 2, bx = secBX();
  const c1 = T + Tp.ch1, c2 = T + Tp.ch2, yB = Math.max(DEPTH2, DEPTH2_FAR);
  let b = polyS(slabPoly(), 'fl');
  b += rectS(SW, 0, RAIL_X, FLIGHT_Y, 'vd') + lineS(SW, 0, RAIL_X, FLIGHT_Y, 'muted') + lineS(SW, FLIGHT_Y, RAIL_X, 0, 'muted');
  b += stairS(false, fs, 'p2a', 'upper', { text: false });
  b += lineS(RAIL_X, 0, RAIL_X, FLIGHT_Y, 'rail');
  if (s > 0) b += lineS(0, s, LEN2, s, 'dash') + lineS(0, DEPTH2 - s, LEN2, DEPTH2 - s, 'dash');
  sp.s2.forEach(w => { b += wallPolys(w); });
  sp.inner.forEach(w => { b += wallPolys(w); });
  const dw = STORE_DOOR_X1 - STORE_DOOR_X0;
  b += lineS(STORE_DOOR_X0, STORE_Y, STORE_DOOR_X0, STORE_Y + dw, 'thin') + `<path class="thin" fill="none" d="M${r1(STORE_DOOR_X1)} ${r1(-STORE_Y)} A${r1(dw)} ${r1(dw)} 0 0 0 ${r1(STORE_DOOR_X0)} ${r1(-(STORE_Y + dw))}"/>`;
  const rx0 = wx + D.radiator.fromWindowCenter, rx1 = rx0 + D.radiator.width;
  b += polyS(boxPts(rx0, 3, rx1, 11), 'ol', 'fill="none"') + textS((rx0 + rx1) / 2, 11 + Tp.u(3), 'радиатор', 'sub', Tp.sub);
  for (const bm of [...BEAMS, ...STORE_BEAMS]) b += rectS(bm.x0, 0, bm.x1, bm.y1, 'dash');
  if (BEAMS.length) b += textS((BEAMS[0].x0 + BEAMS[0].x1) / 2, DEPTH2 * .62, `балка, низ ${hzS(BEAM_Z)}`, 'sub', Tp.sub, { rot: -90 });
  // скаты: размер у фасада правее радиатора, подпись рядом
  if (s > 0) {
    const xs = rx1 + Tp.u(6);
    b += dimS(xs, 0, xs, s, 0, Lc(s, 0), fs, true);
    if (s >= 30) b += textS(xs + Tp.u(4), s / 2, 'скат', 'sub', Tp.sub, { anchor: 'start' }) + textS(W1 + Tp.u(12), DEPTH2 - s / 2, 'скат', 'sub', Tp.sub, { anchor: 'start' });
  }
  b += textS(wx, s + Tp.u(5), `окно Ø ${Lc(P.winD, 0)}`, 'dt q', Tp.dim);
  // перепланировка: П1 и Д1 (без подписей hall2S), шторы Ш1
  b += hall2S(fs, wx, { pipes: false, lights: false, furniture: false, equipment: false, fixtures: false, tv: false, neon: false, notes: false, labels: false });
  const p1 = PARTITIONS.find(p => p.floor === 2), d1 = NEW_DOORS.find(d => d.floor === 2 && d.wall === 'склад-зал'), sh = CURTAINS.find(c => c.floor === 2);
  if (p1) {
    const y1 = typeof p1.y1 === 'number' ? p1.y1 : back2(p1.x), pp = boxPts(p1.x, p1.y0, p1.x + p1.t, y1), ym = (p1.y0 + y1) / 2;
    b += hatchS(pp, Tp, { step: 1.2 });
    const xt = p1.x + p1.t + Tp.u(6), yt = ym + Tp.u(4);
    b += lineS(p1.x + p1.t, ym, xt - Tp.u(.6), yt - Tp.tag * .4, 'ldr') + textS(xt, yt, p1.id, 'tg', Tp.tag, { anchor: 'start' });
  }
  if (d1) b += textS(STORE_X + STORE_T + Tp.u(2), d1.from + d1.width + Tp.u(4), d1.id, 'tg', Tp.tag, { anchor: 'start' });
  // цепочка вдоль стенки склада со стороны зала: от фасада до Д1, Д1, до П1, П1 до задней стены
  const yz = [0, ...(d1 ? [d1.from, d1.from + d1.width] : []), ...(p1 ? [p1.y0] : []), back2(STORE_X)].filter((v, i, a) => i === 0 || v > a[i - 1] + .5);
  for (let i = 0; i + 1 < yz.length; i++) b += dimS(STORE_X, yz[i], STORE_X, yz[i + 1], Tp.ch1, Lc(yz[i + 1] - yz[i], 0), fs);
  if (sh) {
    const xc = sh.x - sh.gap, yc = d1 ? d1.from * .65 : DEPTH2 * .3, xt = STORE_X - Tp.ch1 - Tp.u(6);
    b += lineS(xc, yc, xt + Tp.u(.6), yc + Tp.u(3) - Tp.tag * .4, 'ldr') + textS(xt, yc + Tp.u(3), sh.id, 'tg', Tp.tag, { anchor: 'end' });
  }
  b += engArS(2, Tp);
  // второй свет и лестница
  b += textS((SW + RAIL_X) / 2, FLIGHT_Y / 2 + Tp.sub * .7, 'второй свет', 'sub', Tp.sub) + textS((SW + RAIL_X) / 2, FLIGHT_Y / 2 - Tp.sub * .7, `${Lc(VOID.w, 0)} × ${Lc(VOID.d, 0)}`, 'sub', Tp.sub);
  // номера помещений Ø12; под залом и складом — размеры в свету
  const at7 = ROOMS.find(q => q.n === 7);
  for (const q of ROOMS) if (q.floor === 2) b += roomTagS(q, Tp, { style: 'ar', at: q.n === 7 && at7 ? [at7.at[0], at7.at[1] + Tp.u(3.5)] : undefined });
  const z5 = ROOMS.find(q => q.n === 5), z6 = ROOMS.find(q => q.n === 6);
  if (z5) b += textS(z5.at[0], z5.at[1] - Tp.u(6) - Tp.sub * .8, `${Lc(STORE_X - RAIL_X, 0)} × ${Lc(DEPTH2, 0)}`, 'rmS', Tp.sub);
  if (z6) b += textS(z6.at[0], z6.at[1] - Tp.u(6) - Tp.sub * .8, `${Lc(D.store.alongFacade, 0)} × ${Lc(STORE_Y, 0)}`, 'rmS', Tp.sub);
  // линии разрезов: штрихи за размерными цепочками, буквы у штрихов
  const st = (x1, y1, x2, y2) => lineS(x1, y1, x2, y2, 'sec');
  const a0 = c1 + Tp.u(2), a1 = c1 + Tp.u(10), aT = c1 + Tp.u(13), f0 = c2 + Tp.u(2), f1 = c2 + Tp.u(10), fT = c2 + Tp.u(13);
  b += st(-a0, SEC_A_Y, -a1, SEC_A_Y) + st(LEN2 + a0, SEC_A_Y, LEN2 + a1, SEC_A_Y);
  b += textS(-aT, SEC_A_Y, 'А', 'secT', Tp.room) + textS(LEN2 + aT, SEC_A_Y, 'А', 'secT', Tp.room);
  b += st(bx, -f0, bx, -f1) + st(bx, back2(bx) + a0, bx, back2(bx) + a1);
  b += textS(bx, -fT, 'Б', 'secT', Tp.room) + textS(bx, back2(bx) + aT, 'Б', 'secT', Tp.room);
  // размеры: фасад — цепочка (лестница, второй свет, окно, склад) и общий; задняя стена — цепочка; торцы — по одному
  const xf = [0, SW, RAIL_X, wx - r, wx + r, STORE_X, LEN2];
  for (let i = 0; i + 1 < xf.length; i++) b += dimS(xf[i], 0, xf[i + 1], 0, -c1, Lc(xf[i + 1] - xf[i], 0), fs);
  b += dimS(0, 0, LEN2, 0, -c2, Lc(LEN2, 0), fs);
  const xk = [0, SW, W1, LEN2];
  for (let i = 0; i + 1 < xk.length; i++) b += dimS(xk[i], back2(xk[i]), xk[i + 1], back2(xk[i + 1]), c1, Lc(xk[i + 1] - xk[i], 0), fs);
  b += dimS(0, 0, 0, DEPTH2, c1, Lc(DEPTH2, 0), fs) + dimS(LEN2, 0, LEN2, DEPTH2_FAR, -c1, Lc(DEPTH2_FAR, 0), fs);
  const m = Tp.u(16);
  return svgDoc('p2a', -(c1 + m), LEN2 + c1 + m, -(c2 + m), yB + c1 + m, fs, b, 'План 2 этажа: обмеры и перепланировка');
}

export function planF2(opts = {}){     // opts.album — лист АР-2 (без мебели и инженерии); без аргументов — как на сайте
  if (opts.album) return arPlan2(opts);
  const fs = 22, sp = buildSpec(), wx = sp.wx, s = P.slope, hx = (RAIL_X + STORE_X) / 2, sx = (STORE_X + LEN2) / 2, bx = secBX();
  let b = gridS(-180, LEN2+180, -220, DEPTH2+163, 100);
  b += polyS(slabPoly(), 'fl');
  b += rectS(SW, 0, RAIL_X, FLIGHT_Y, 'vd') + lineS(SW,0,RAIL_X,FLIGHT_Y,'muted') + lineS(SW,FLIGHT_Y,RAIL_X,0,'muted');
  b += stairS(false, fs, 'p2', 'upper');
  b += lineS(RAIL_X, 0, RAIL_X, FLIGHT_Y, 'rail');
  if (s > 0) { b += lineS(0, s, LEN2, s, 'dash') + lineS(0, DEPTH2-s, LEN2, DEPTH2-s, 'dash'); }
  if (s >= 30) b += textS(STORE_X-270, s/2, 'скат', 'sub', fs*.75) + textS(W1+50, DEPTH2-s/2, 'скат', 'sub', fs*.75);
  sp.s2.forEach(w => { b += wallPolys(w); });
  sp.inner.forEach(w => { b += wallPolys(w); });
  const dw = STORE_DOOR_X1 - STORE_DOOR_X0;
  b += lineS(STORE_DOOR_X0, STORE_Y, STORE_DOOR_X0, STORE_Y+dw, 'thin') + `<path class="thin" d="M${STORE_DOOR_X1} ${-STORE_Y} A${dw} ${dw} 0 0 0 ${STORE_DOOR_X0} ${-(STORE_Y+dw)}"/>`;
  b += rectS(wx+D.radiator.fromWindowCenter, 3, wx+D.radiator.fromWindowCenter+D.radiator.width, 11, 'ink') + textS(wx+D.radiator.fromWindowCenter+D.radiator.width/2, 22, 'радиатор', 'sub', fs*.5);
  for (const bm of [...BEAMS, ...STORE_BEAMS]) b += rectS(bm.x0, 0, bm.x1, bm.y1, 'dash');
  b += hall2S(fs, wx);
  b += engS(2, fs);
  if (BEAMS.length) b += textS((BEAMS[0].x0 + BEAMS[0].x1)/2 + 14, DEPTH2*0.62, `балка, низ ${BEAM_Z}`, 'sub', fs*.65, { rot:-90 });
  b += lineS(-60, SEC_A_Y, LEN2+60, SEC_A_Y, 'sec') + lineS(bx, -40, bx, DEPTH2+63, 'sec');
  b += textS(-150, SEC_A_Y, 'А', 'secT', fs*1.1) + textS(LEN2+145, SEC_A_Y, 'А', 'secT', fs*1.1) + textS(bx, DEPTH2+95, 'Б', 'secT', fs*1.1);
  b += textS(SW/2, 150, 'лестница', 'lbl', fs*.8, { rot:-90 });
  b += textS((SW+RAIL_X)/2, 150, 'второй', 'lbl', fs*.9) + textS((SW+RAIL_X)/2, 126, 'свет', 'lbl', fs*.9) + textS((SW+RAIL_X)/2, 98, `${cm(VOID.w)} × ${cm(VOID.d)}`, 'sub', fs*.75);
  b += textS((SW+W1)/2, FLIGHT_Y+53, 'марш снизу', 'sub', fs*.75);
  b += textS(hx, DEPTH2*0.66, '5. Зал 2 этажа', 'lbl', fs*1.3) + textS(hx, DEPTH2*0.66-30, `${cm(STORE_X-RAIL_X)} × ${cm(DEPTH2)} · ${m2(AREA2-AREA_STORE-AREA_WC)} м² без склада и санузла`, 'sub', fs*.8);
  b += textS(sx, DEPTH2*0.573, '6. Склад', 'lbl', fs*1.1) + textS(sx, DEPTH2*0.573-28, `${D.store.alongFacade} × ${STORE_Y}`, 'sub', fs*.8) + textS(sx, 140, `h ${D.store.heightHigh} / ${D.store.heightLow}`, 'sub', fs*.75);
  const room2 = PARTITIONS.find(p => p.floor === 2 && p.room)?.room;
  if (room2) b += textS(sx + 15, DEPTH2 - 18, `7. ${room2}`, 'lbl', fs*.75);
  else b += textS(LEN2-48, STORE_Y+84, 'проход', 'lbl', fs*.85) + textS(LEN2-48, STORE_Y+56, `${PASSAGE.w} × ${PASSAGE.d}`, 'sub', fs*.7);
  b += textS(wx, Math.max(s, 40) + 20, `окно Ø ${P.winD}`, 'dt q', fs*.75);
  b += dimS(0,0,SW,0,-90,cm(SW),fs) + dimS(SW,0,RAIL_X,0,-90,cm(RAIL_X-SW),fs) + dimS(RAIL_X,0,STORE_X,0,-90,cm(STORE_X-RAIL_X),fs) + dimS(STORE_X,0,LEN2,0,-90,cm(LEN2-STORE_X),fs);
  b += dimS(0,0,LEN2,0,-150,cm(LEN2),fs);
  b += dimS(0,DEPTH2,SW,back2(SW),90,cm(SW),fs) + dimS(SW,back2(SW),W1,back2(W1),90,cm(W1-SW),fs) + dimS(W1,back2(W1),LEN2,back2(LEN2),90,cm(LEN2-W1),fs);
  b += dimS(0,0,0,DEPTH2,90,cm(DEPTH2),fs) + dimS(LEN2,0,LEN2,DEPTH2_FAR,-90,cm(DEPTH2_FAR),fs);
  b += dimS(RAIL_X,0,wx-P.winD/2,0,Math.max(s,40)+70,`${Math.round(P.winX-P.winD/2)}`,fs);
  if (s > 0) b += dimS(STORE_X-35,0,STORE_X-35,s,0,`${s}`,fs,true);
  b += textS(-180, -200, `Высоты: потолок у стен ${W2}, в углублении ${P.ceil}, низ балок ${BEAM_Z}; склад ${D.store.heightHigh} / ${D.store.heightLow}.`, 'sub', fs*.85, { anchor:'start' });
  b += scaleBar(LEN2-120, -210, 2, fs);
  return svgDoc('p2', -190, LEN2+190, -235, DEPTH2+143, fs, b, 'План 2 этажа с размерами');
}

/* Разрезы для листов АР (o.scale — N из 1:N): размеры на бумаге из paperFs, отметки уровня знаком ГОСТ (levelsS),
   без сетки; соседнее помещение — серой подложкой с мелкой подписью. Геометрия — та же, что в sectionA()/sectionB(). */
function arSectionA(o){
  const Tp = paperFs(o.scale), fs = Tp.dfs, c = P.ceil, zc = H1 + c, hx = (RAIL_X + STORE_X) / 2, base = 12;
  const c1 = T + Tp.ch1, c2 = T + Tp.ch2;
  let b = lineS(-T - Tp.u(4), 0, LEN2 + T + Tp.u(4), 0, 'thin');
  b += rectS(W1 + T, 0, LEN2, H1 - SLAB, 'ghost') + plineS([[W1 + T, 0], [W1 + T, H1 - SLAB], [LEN2, H1 - SLAB]], 'dash', 'fill="none"');
  b += textS((W1 + T + LEN2) / 2, (H1 - SLAB) / 2, 'соседнее помещение', 'sub', Tp.sub);
  b += rectS(SW, 0, RAIL_X, zc, 'vd') + rectS(RAIL_X, H1, LEN2, zc, 'fl') + rectS(SW, 0, W1, H1 - SLAB, 'fl');
  b += rectS(0, LAND_Z, SW, zc, 'vd');
  const steps = [[SW, LAND_Z]];
  for (let k = 1; k <= UP_N; k++) { const x0 = SW + (k - 1) * D2, z = (LOW_N + k) * R; steps.push([x0, z], [x0 + D2, z]); }
  b += plineS(steps, 'tr', 'fill="none"') + lineS(SW, U_LOW, W1, U_HIGH, 'tr') + lineS(0, LAND_Z, SW, LAND_Z, 'tr');
  for (const bm of [...BEAMS, ...STORE_BEAMS]) b += rectS(bm.x0, H1 + BEAM_Z, bm.x1, zc, 'w');
  b += lineS(SW, LAND_Z + STAIR_RAIL_H, W1, H1 + STAIR_RAIL_H, 'rail');
  b += lineS(0, H1 + W2, LEN2, H1 + W2, 'muted');
  b += rectS(STORE_DOOR_X0, H1, STORE_DOOR_X1, H1 + D.store.doorHeight, 'thin');
  const kCut = WIND_N + Math.ceil((SEC_A_Y - WIND_Y) / D1S);
  b += rectS(0, Math.max(0, soffitAt(SEC_A_Y)), SW, kCut * R, 'st');
  if (SEC_A_Y <= Y_CUT) b += rectS(CLOSET_X, 0, CLOSET_X + CLOSET_T, partTop(SEC_A_Y), 'w');
  b += rectS(-T, -base, 0, zc + 8, 'w') + rectS(W1, -base, W1 + T, H1 - SLAB, 'w') + rectS(0, -base, W1, 0, 'w');
  b += rectS(RAIL_X, H1 - SLAB, LEN2 + T, H1, 'w') + rectS(LEN2, H1, LEN2 + T, zc + 8, 'w') + rectS(-T, zc, LEN2 + T, zc + 8, 'w');
  b += rectS(STORE_X, H1, STORE_X + STORE_T, zc, 'w');
  b += lineS(RAIL_X, H1, RAIL_X, H1 + RAIL_H, 'rail');
  b += textS((SW + W1) / 2, H1 * .36, 'Зал 1 этажа', 'rmS', Tp.tag);
  b += textS((SW + RAIL_X) / 2, H1 + W2 * .62, 'второй', 'rmS', Tp.tag) + textS((SW + RAIL_X) / 2, H1 + W2 * .62 - Tp.tag * 1.3, 'свет', 'rmS', Tp.tag);
  b += textS(hx, H1 + W2 * .62, 'Зал 2 этажа', 'rmS', Tp.tag) + textS((STORE_X + LEN2) / 2, H1 + W2 * .62, 'Склад', 'rmS', Tp.tag);
  // высоты: слева — 1 этаж и потолок 2 этажа, справа — стены 2 этажа, внутри — низ марша и балки
  b += dimS(0, 0, 0, H1, c1, Lc(H1, 0), fs) + dimS(0, H1, 0, zc, c1, Lc(c, 0), fs, true) + dimS(0, 0, 0, zc, c2, Lc(zc, 0), fs, true);
  b += dimS(LEN2, H1, LEN2, H1 + W2, -c1, Lc(W2, 0), fs);
  b += dimS(SW + Tp.u(6), 0, SW + Tp.u(6), U_LOW, 0, Lc(U_LOW, 0), fs) + dimS(W1 - Tp.u(6), 0, W1 - Tp.u(6), U_HIGH, 0, Lc(U_HIGH, 0), fs);
  if (BEAMS.length) b += dimS(BEAMS[0].x1 + Tp.u(8), H1, BEAMS[0].x1 + Tp.u(8), H1 + BEAM_Z, 0, Lc(BEAM_Z, 0), fs);
  const xs = [0, SW, RAIL_X, W1, STORE_X, LEN2];
  for (let i = 0; i + 1 < xs.length; i++) b += dimS(xs[i], 0, xs[i + 1], 0, -(base + Tp.ch1), Lc(xs[i + 1] - xs[i], 0), fs);
  b += dimS(0, 0, LEN2, 0, -(base + Tp.ch2), Lc(LEN2, 0), fs);
  const xl = LEN2 + c1 + Tp.u(8);
  b += levelsS(xl, [[0, '±0,000'], [H1, hzS(H1)], [H1 + W2, hzS(H1 + W2)], [zc, `≈${hzS(zc)}`, true]], Tp, 1, { ext: LEN2 + T });
  return svgDoc('saa', -(c2 + Tp.u(5)), xl + Tp.u(18), -(base + Tp.ch2 + Tp.u(5)), zc + 8 + Tp.u(12), fs, b, 'Разрез А–А');
}
function arSectionB(o){
  const Tp = paperFs(o.scale), fs = Tp.dfs, c = P.ceil, s = Math.min(P.slope, 220), zc = H1 + c, zw = H1 + W2, wx = winXabs(), r = P.winD / 2, Y = DEPTH2;
  const c1 = T + Tp.ch1, c2 = T + Tp.ch2, roof = 8;
  let b = lineS(-T - Tp.u(4), 0, Y + T + Tp.u(4), 0, 'thin');
  b += rectS(0, 0, Y, H1 - SLAB, 'ghost') + rectS(0, 0, Y, H1 - SLAB, 'dash');
  b += textS(Y / 2, (H1 - SLAB) / 2, 'соседнее помещение', 'sub', Tp.sub);
  b += polyS([[0, H1], [Y, H1], [Y, zw], [Y - s, zc], [s, zc], [0, zw]], 'fl');
  b += lineS(0, H1 + RAIL_H, FLIGHT_Y, H1 + RAIL_H, 'rail');
  const nP = Math.max(1, Math.round(FLIGHT_Y / 90));
  for (let i = 0; i <= nP; i++) { const y = FLIGHT_Y * i / nP; b += lineS(y, H1, y, H1 + RAIL_H, 'rail'); }
  b += textS(FLIGHT_Y / 2, H1 + RAIL_H + Tp.u(4), 'перила второго света, за ними лестница', 'sub', Tp.sub);
  const dx = secBX() - wx;
  if (Math.abs(dx) < r) {
    const hh = Math.sqrt(r * r - dx * dx), z0 = H1 + P.winC - hh, z1 = H1 + P.winC + hh;
    b += rectS(-T, H1 - SLAB, 0, z0, 'w') + rectS(-T, z1, 0, zw, 'w') + lineS(-T / 2, z0, -T / 2, z1, 'glass');
  } else b += rectS(-T, H1 - SLAB, 0, zw, 'w');
  b += rectS(Y, H1 - SLAB, Y + T, zw, 'w') + rectS(0, H1 - SLAB, Y, H1, 'w');
  b += polyS([[-T, zw], [0, zw], [s, zc], [Y - s, zc], [Y, zw], [Y + T, zw], [Y + T, zw + roof], [Y - s, zc + roof], [s, zc + roof], [-T, zw + roof]], 'w');
  b += textS(Y / 2, H1 + W2 * .75, 'Зал 2 этажа', 'rmS', Tp.tag);
  b += textS(Tp.u(3), H1 + P.winC, `окно Ø ${Lc(P.winD, 0)}`, 'dt q', Tp.dim, { anchor: 'start' });
  b += dimS(0, 0, Y, 0, -Tp.ch1, Lc(Y, 0), fs);
  if (s > 0) b += dimS(0, zc, s, zc, roof + Tp.ch1, Lc(s, 0), fs, true) + dimS(Y - s, zc, Y, zc, roof + Tp.ch1, Lc(s, 0), fs, true);
  b += dimS(0, H1, 0, zw, c1, Lc(W2, 0), fs) + dimS(0, zw, 0, zc, c1, Lc(c - W2, 0), fs, true) + dimS(0, H1, 0, zc, c2, Lc(c, 0), fs, true);
  b += dimS(0, H1, 0, H1 + P.winC - r, -Tp.u(10), Lc(P.winC - r, 0), fs, true);
  const xl = Y + T + Tp.u(8);
  b += levelsS(xl, [[0, '±0,000'], [H1, hzS(H1)], [zw, hzS(zw)], [zc, `≈${hzS(zc)}`, true]], Tp, 1, { ext: Y + T });
  return svgDoc('sba', -(c2 + Tp.u(5)), xl + Tp.u(18), -(Tp.ch1 + Tp.u(6)), zc + roof + Tp.ch1 + Tp.u(6), fs, b, 'Разрез Б–Б');
}

export function sectionA(o = {}){      // o.scale — лист альбома АР-3; без аргументов — как на сайте
  if (o.scale) return arSectionA(o);
  const fs = 22, c = P.ceil, zc = H1 + c, hx = (RAIL_X + STORE_X) / 2;
  let b = gridS(-60, LEN2+60, 0, zc+40, 100);
  b += lineS(-80, 0, LEN2+80, 0, 'thin');
  b += rectS(W1+T, 0, LEN2, H1-SLAB, 'ghost') + plineS([[W1+T,0],[W1+T,H1-SLAB],[LEN2,H1-SLAB]], 'dash');
  b += textS((W1+LEN2)/2+15, 170, 'соседнее помещение', 'sub', fs*.9);
  b += rectS(SW, 0, RAIL_X, zc, 'vd') + rectS(RAIL_X, H1, LEN2, zc, 'fl') + rectS(SW, 0, W1, H1-SLAB, 'fl');
  b += rectS(0, LAND_Z, SW, zc, 'vd');
  const steps = [[SW, LAND_Z]];
  for (let k = 1; k <= UP_N; k++) { const x0 = SW+(k-1)*D2, z = (LOW_N+k)*R; steps.push([x0, z], [x0+D2, z]); }
  b += plineS(steps, 'tr') + lineS(SW, U_LOW, W1, U_HIGH, 'tr') + lineS(0, LAND_Z, SW, LAND_Z, 'tr');
  for (const bm of [...BEAMS, ...STORE_BEAMS]) b += rectS(bm.x0, H1+BEAM_Z, bm.x1, zc, 'w');
  b += lineS(SW, LAND_Z+STAIR_RAIL_H, W1, H1+STAIR_RAIL_H, 'rail');
  b += lineS(0, H1+W2, LEN2, H1+W2, 'muted');
  b += rectS(STORE_DOOR_X0, H1, STORE_DOOR_X1, H1+D.store.doorHeight, 'thin');
  const kCut = WIND_N + Math.ceil((SEC_A_Y - WIND_Y) / D1S);
  b += rectS(0, Math.max(0, soffitAt(SEC_A_Y)), SW, kCut*R, 'st');   // марш полый: в разрезе только его толщина
  if (SEC_A_Y <= Y_CUT) b += rectS(CLOSET_X, 0, CLOSET_X + CLOSET_T, partTop(SEC_A_Y), 'w');   // стенка кладовки
  b += rectS(-T, -12, 0, zc+8, 'w') + rectS(W1, -12, W1+T, H1-SLAB, 'w') + rectS(0, -12, W1, 0, 'w');
  b += rectS(RAIL_X, H1-SLAB, LEN2+T, H1, 'w') + rectS(LEN2, H1, LEN2+T, zc+8, 'w') + rectS(-T, zc, LEN2+T, zc+8, 'w');
  b += rectS(STORE_X, H1, STORE_X+STORE_T, zc, 'w');
  b += lineS(RAIL_X, H1, RAIL_X, H1+RAIL_H, 'rail');
  b += textS((SW+W1)/2, 130, '1 этаж', 'lbl', fs);
  b += textS((SW+RAIL_X)/2, H1+155, 'второй', 'lbl', fs*.85) + textS((SW+RAIL_X)/2, H1+131, 'свет', 'lbl', fs*.85);
  b += textS(hx+36, H1+150, 'Зал 2 этажа', 'lbl', fs) + textS((STORE_X+LEN2)/2, H1+150, 'Склад', 'lbl', fs);
  b += dimS(0,0,0,H1,90,cm(H1),fs) + dimS(0,H1,0,zc,90,`${c}`,fs,true) + dimS(0,0,0,zc,160,`${zc}`,fs,true);
  b += dimS(LEN2,H1,LEN2,H1+W2,-90,cm(W2),fs);
  b += dimS(SW+26,0,SW+26,U_LOW,0,cm(U_LOW),fs) + dimS(W1-26,0,W1-26,U_HIGH,0,cm(U_HIGH),fs);
  if (BEAMS.length) b += dimS(BEAMS[0].x1+40,H1,BEAMS[0].x1+40,H1+BEAM_Z,0,cm(BEAM_Z),fs);
  b += dimS(0,0,SW,0,-70,cm(SW),fs) + dimS(SW,0,RAIL_X,0,-70,cm(RAIL_X-SW),fs) + dimS(RAIL_X,0,W1,0,-70,cm(W1-RAIL_X),fs) + dimS(W1,0,STORE_X,0,-70,cm(STORE_X-W1),fs) + dimS(STORE_X,0,LEN2,0,-70,cm(LEN2-STORE_X),fs);
  b += dimS(0,0,LEN2,0,-130,cm(LEN2),fs);
  b += textS(LEN2+125, 0, '±0,000', 'sub', fs*.85, { anchor:'start' }) + textS(LEN2+125, H1, hzS(H1), 'sub', fs*.85, { anchor:'start' }) + textS(LEN2+125, zc, `≈${hzS(zc)}`, 'dt q', fs*.85, { anchor:'start' });
  return svgDoc('sa', -240, LEN2+230, -175, zc+70, fs, b, 'Разрез А–А');
}

export function sectionB(o = {}){      // o.scale — лист альбома АР-4; без аргументов — как на сайте
  if (o.scale) return arSectionB(o);
  const fs = 12, c = P.ceil, s = Math.min(P.slope, 220), zc = H1 + c, zw = H1 + W2, wx = winXabs(), r = P.winD/2, Y = DEPTH2;
  let b = gridS(-60, Y+63, 0, zc+40, 100);
  b += lineS(-80, 0, Y+83, 0, 'thin');
  b += rectS(0, 0, Y, H1-SLAB, 'ghost') + rectS(0, 0, Y, H1-SLAB, 'dash');
  b += textS(Y/2, 170, 'соседнее помещение', 'sub', fs*.95);
  b += polyS([[0,H1],[Y,H1],[Y,zw],[Y-s,zc],[s,zc],[0,zw]], 'fl');
  b += lineS(0, H1+RAIL_H, FLIGHT_Y, H1+RAIL_H, 'rail');
  const nP = Math.max(1, Math.round(FLIGHT_Y / 90));
  for (let i = 0; i <= nP; i++) { const y = FLIGHT_Y * i / nP; b += lineS(y, H1, y, H1+RAIL_H, 'rail'); }
  b += textS(FLIGHT_Y/2, H1+125, 'перила второго света, за ними лестница', 'sub', fs*.8);
  const dx = secBX() - wx;
  if (Math.abs(dx) < r) {
    const hh = Math.sqrt(r*r - dx*dx), z0 = H1 + P.winC - hh, z1 = H1 + P.winC + hh;
    b += rectS(-T, H1-SLAB, 0, z0, 'w') + rectS(-T, z1, 0, zw, 'w') + lineS(-T/2, z0, -T/2, z1, 'glass');
  } else b += rectS(-T, H1-SLAB, 0, zw, 'w');
  b += rectS(Y, H1-SLAB, Y+T, zw, 'w') + rectS(0, H1-SLAB, Y, H1, 'w');
  b += polyS([[-T,zw],[0,zw],[s,zc],[Y-s,zc],[Y,zw],[Y+T,zw],[Y+T,zw+8],[Y-s,zc+8],[s,zc+8],[-T,zw+8]], 'w');
  b += textS(Y/2, H1+190, 'Зал 2 этажа', 'lbl', fs*1.2);
  b += textS(14, H1 + P.winC, `окно Ø ${P.winD}`, 'dt q', fs*.85, { anchor:'start' });
  b += dimS(0,0,Y,0,-60,cm(Y),fs);
  if (s > 0) b += dimS(0,zc,s,zc,40,`${s}`,fs,true) + dimS(Y-s,zc,Y,zc,40,`${s}`,fs,true);
  b += dimS(0,H1,0,zw,90,cm(W2),fs) + dimS(0,zw,0,zc,90,`${c-W2}`,fs,true) + dimS(0,H1,0,zc,150,`${c}`,fs,true);
  b += dimS(0,H1,0,H1+P.winC-r,-40,`${Math.round(P.winC-r)}`,fs,true);
  b += textS(-200, H1, hzS(H1), 'sub', fs*.9, { anchor:'start' }) + textS(-200, 0, '±0,000', 'sub', fs*.9, { anchor:'start' });
  return svgDoc('sb', -210, Y+113, -110, zc+80, fs, b, 'Разрез Б–Б');
}

/* общие помощники для листов альбома (js/sheets.js) */
export { r1, polyS, plineS, lineS, rectS, textS, dimS, gridS, wallPolys, stairS, svgDoc, dec, barS, hall2S, engS, itemS, rowsS, wrapWords, scaleBar, equip1S };

/* ===================== Помощники листов альбома (docs/), 04.12.2026 =====================
   Подоснова этажа для листов разделов, номера помещений, штриховка, отметки уровня, раскладка подписей.
   Размеры на бумаге — через paperFs(N) (вверху файла). Сайт этими функциями не пользуется. */

const centroidOf = pts => {
  let a = 0, cx = 0, cy = 0;
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], k = p[0] * q[1] - q[0] * p[1]; a += k; cx += (p[0] + q[0]) * k; cy += (p[1] + q[1]) * k; });
  return a ? [cx / (3 * a), cy / (3 * a)] : pts[0];
};
const boxPts = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const rotRect = (x, y, w, d, rot = 0) => {                 // габарит предмета с поворотом rot (против часовой), как в itemS
  const a = rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([px, py]) => [x + px * c - py * s, y + px * s + py * c]);
};

/* Помещения 1–7: контуры по внутренним граням стен — из geometry.js, площади — те же, что в экспликации.
   at — место номера по умолчанию (центр тяжести контура); лист может передать своё. */
const P1_WALL = PARTITIONS.find(p => p.floor === 2 && p.room);
export const ROOMS = [
  { n: 1, floor: 1, name: 'Зал 1 этажа с гостевым баром', short: 'зал', area: GEO.AREA_HALL1,
    poly: boxPts(SW, 0, W1, FLIGHT_Y) },
  { n: 2, floor: 1, name: 'Бар под верхним маршем', short: 'бар', area: GEO.AREA_BAR1,
    poly: [[SW, FLIGHT_Y], [W1, FLIGHT_Y], [W1, back1(W1)], [SW, back1(SW)]] },
  { n: 3, floor: 1, name: 'Тамбур', short: 'тамбур', area: GEO.AREA1 - GEO.AREA_HALL1 - GEO.AREA_BAR1 - GEO.AREA_STAIR1,
    poly: boxPts(VEST_X0, -VEST_D, VEST_X1, 0) },
  { n: 4, floor: 1, name: 'Лестница: нижний марш и площадка', short: 'лестница', area: GEO.AREA_STAIR1,
    poly: [[0, 0], [SW, 0], [SW, back1(SW)], [0, L1]] },
  { n: 5, floor: 2, name: 'Зал 2 этажа', short: 'зал', area: AREA2 - AREA_STORE - AREA_WC,
    poly: [[RAIL_X, 0], [STORE_X, 0], [STORE_X, back2(STORE_X)], [W1, back2(W1)], [W1, FLIGHT_Y], [RAIL_X, FLIGHT_Y]] },
  { n: 6, floor: 2, name: 'Склад', short: 'склад', area: AREA_STORE, poly: boxPts(STORE_X, 0, LEN2, STORE_Y) },
  ...(P1_WALL ? [{ n: 7, floor: 2, name: P1_WALL.room[0].toUpperCase() + P1_WALL.room.slice(1), short: P1_WALL.room, area: AREA_WC,
    poly: [[STORE_X, STORE_Y], [LEN2, STORE_Y], [LEN2, back2(LEN2)], [STORE_X, back2(STORE_X)]] }] : []),
].map(r => ({ ...r, at: centroidOf(r.poly) }));

/* Номер помещения в кружке. room — номер 1–7 или запись ROOMS; Tp = paperFs(N).
   o.style: 'ar' — Ø12 мм, номер 4 мм (ГОСТ 21.501, п. 5.3.2); 'trade' — Ø7 мм серый, номер 3,2 мм, под ним имя 2,6 мм;
   'key' — Ø10 мм (ключевые планы). o.at — [x, y] вместо центра; o.d — диаметр, мм; o.name — false | строка. */
export function roomTagS(room, Tp, o = {}){
  const r = typeof room === 'number' ? ROOMS.find(q => q.n === room) : room;
  if (!r) return '';
  const st = o.style || 'trade', [x, y] = o.at || r.at;
  const dd = o.d ?? (st === 'ar' ? 12 : st === 'key' ? 10 : 7), rr = Tp.u(dd / 2);
  const [cc, cn] = st === 'trade' ? ['rmCt', 'rmNt'] : ['rmC', 'rmN'];
  const nfs = st === 'ar' ? Tp.room : st === 'key' ? Tp.u(3.6) : Tp.tag;
  let s = `<circle class="${cc}" cx="${r1(x)}" cy="${r1(-y)}" r="${r1(rr)}" fill="#fff"/>` + textS(x, y, String(r.n), cn, nfs);
  const name = o.name === false ? '' : typeof o.name === 'string' ? o.name : st === 'trade' ? r.short : '';
  if (name) s += textS(x, y - rr - Tp.sub * .75, name, 'rmS', Tp.sub);
  return s;
}

/* Штриховка контура poly линиями под углом ang° (по умолчанию 45°) с шагом step мм бумаги (по умолчанию 2). */
export function hatchS(poly, Tp, o = {}){
  const step = Tp.u(o.step ?? 2), a = (o.ang ?? 45) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), cls = o.cls || 'hatch';
  const R = poly.map(([x, y]) => [x * c + y * s, -x * s + y * c]);
  const vs = R.map(p => p[1]), v0 = Math.min(...vs), v1 = Math.max(...vs);
  let out = '';
  for (let v = v0 + step / 2; v < v1; v += step) {
    const us = [];
    for (let i = 0; i < R.length; i++) {
      const p = R[i], q = R[(i + 1) % R.length];
      if ((p[1] <= v) !== (q[1] <= v)) us.push(p[0] + (v - p[1]) / (q[1] - p[1]) * (q[0] - p[0]));
    }
    us.sort((m, n) => m - n);
    for (let k = 0; k + 1 < us.length; k += 2) out += lineS(us[k] * c - v * s, us[k] * s + v * c, us[k + 1] * c - v * s, us[k + 1] * s + v * c, cls);
  }
  return out;
}

/* Отметка уровня по ГОСТ (разрезы, развёртки, схемы ВК): открытый треугольник 90° со стороной 3 мм остриём
   на линии уровня, стойка и полка 12 мм (или по длине текста), значение 2,8 мм над полкой.
   x, z — в координатах чертежа (z вверх); side 1 — полка вправо, −1 — влево.
   o.zz — высота, на которую поднят знак при тесноте (тогда к нему идёт тонкая выноска с уровня z);
   o.ext — x предмета, от которого тянется выносная линия уровня; o.q — оценка (оранжевым). */
export function levelS(x, z, text, Tp, side = 1, o = {}){
  const a = Tp.u(3) / Math.SQRT2, h = Tp.u(5), zz = o.zz ?? z, sd = side >= 0 ? 1 : -1;
  const sh = Math.max(Tp.u(12), String(text).length * Tp.dim * PAPER.ch + Tp.u(2));
  let s = '';
  if (o.ext !== undefined) s += plineS([[o.ext, z], [x - sd * Tp.u(1.5), z], [x, zz]], 'lvlE', 'fill="none"');
  else if (Math.abs(zz - z) > 1e-6) s += plineS([[x - sd * Tp.u(1.5), z], [x, zz]], 'lvlE', 'fill="none"');
  s += polyS([[x, zz], [x - a, zz + a], [x + a, zz + a]], 'lvl', 'fill="none"');
  s += plineS([[x, zz], [x, zz + h], [x + sd * sh, zz + h]], 'lvl', 'fill="none"');
  s += textS(x + sd * Tp.u(1), zz + h + Tp.u(.6) + Tp.dim * .5, text, 'lvlT' + (o.q ? ' q' : ''), Tp.dim, { anchor: sd > 0 ? 'start' : 'end' });
  return s;
}
/* Несколько отметок на одной вертикали: близкие разводятся вверх, к уровню — тонкая выноска.
   marks: [[z, текст, оценка?], …] */
export function levelsS(x, marks, Tp, side = 1, o = {}){
  let s = '', prev = -Infinity;
  const gap = Tp.u(5) + Tp.dim * 1.3;
  for (const [z, text, q] of [...marks].sort((p, r) => p[0] - r[0])) {
    const zz = Math.max(z, prev + gap);
    s += levelS(x, z, text, Tp, side, { ...o, zz, q });
    prev = zz;
  }
  return s;
}

/* Раскладка подписей без наложений (планы ЭО, ЭМ, ВК, СВН, ПС, листы ОВ).
   box — [minX, maxX, minY, maxY] чертежа (как у svgDoc) или null.
   add({ x, y, lines: [[текст, класс, размер], …], dir: [nx, ny], symR, id, dot, offsets }) — подпись к знаку в (x, y);
   dir — куда ставить в первую очередь (например, нормаль стены внутрь помещения), symR — радиус знака.
   Пробуются отступы 2, 5, 9, 14 мм бумаги по dir, dir ±45°, ±90°, затем в обратную сторону; подпись не должна
   залезать на другие подписи, препятствия (знаки, add/obstacle) и за box. Дальше 2 мм — тонкая выноска.
   Если места нет — ставится вариант с наименьшим числом наложений и пишется console.warn.
   obstacle([x0, y0, x1, y1]) — занятое место; render() — SVG подписей; после render у каждой подписи есть bbox. */
export function labelLayer(Tp, box){
  const items = [], obst = [], placed = [];
  const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  const inBox = b => !box || (b[0] >= box[0] && b[2] <= box[1] && b[1] >= box[2] && b[3] <= box[3]);
  const turn = ([x, y], deg) => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); return [x * c - y * s, x * s + y * c]; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const L = {
    placed,
    add(it){ items.push(it); const r = it.symR || 0; if (r) obst.push([it.x - r, it.y - r, it.x + r, it.y + r]); return L; },
    obstacle(b){ obst.push(b); return L; },
    render(){
      let s = '';
      for (const it of items) {
        const lines = it.lines.map(([t, cls, sz]) => [String(t), cls || 'tg', sz || Tp.tag]);
        const w = Math.max(...lines.map(([t, , sz]) => t.length * sz * PAPER.ch)) + Tp.u(.6);
        const h = lines.reduce((a, [, , sz]) => a + sz * 1.18, 0);
        const d0 = it.dir || [0, 1], dl = Math.hypot(d0[0], d0[1]) || 1, d = [d0[0] / dl, d0[1] / dl];
        const offs = (it.offsets || [2, 5, 9, 14]).map(Tp.u), r = it.symR || 0;
        const cands = [];
        for (const o of offs) for (const u of [d, turn(d, 45), turn(d, -45), turn(d, 90), turn(d, -90)]) cands.push([u, o]);
        for (const o of offs) cands.push([[-d[0], -d[1]], o]);
        let best = null;
        for (const [u, o] of cands) {
          const A = [it.x + u[0] * (r + o), it.y + u[1] * (r + o)];
          const cx = A[0] + (Math.abs(u[0]) > .3 ? Math.sign(u[0]) * w / 2 : 0), cy = A[1] + (Math.abs(u[1]) > .3 ? Math.sign(u[1]) * h / 2 : 0);
          const b = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
          const bad = (inBox(b) ? 0 : 100) + placed.filter(p => hit(p, b)).length + obst.filter(p => hit(p, b)).length;
          if (!best || bad < best.bad) best = { u, o, b, bad };
          if (!bad) break;
        }
        if (best.bad) console.warn(`подпись не помещается: ${it.id || lines[0][0]}`);
        const { u, o, b } = best;
        const anc = Math.abs(u[0]) > .3 ? (u[0] > 0 ? 'start' : 'end') : 'middle';
        const xt = anc === 'start' ? b[0] + Tp.u(.3) : anc === 'end' ? b[2] - Tp.u(.3) : (b[0] + b[2]) / 2;
        let yt = b[3];
        for (const [t, cls, sz] of lines) { yt -= sz * .59; s += textS(xt, yt, t, cls, sz, { anchor: anc }); yt -= sz * .59; }
        if (o > Tp.u(2) + 1e-6 || it.leader) {
          const S = [it.x + u[0] * r, it.y + u[1] * r], P = [clamp(S[0], b[0], b[2]), clamp(S[1], b[1], b[3])];
          s += lineS(S[0], S[1], P[0], P[1], 'ldr');
        }
        if (it.dot) s += `<circle class="ldrDot" cx="${r1(it.x)}" cy="${r1(-it.y)}" r="${r1(Tp.u(.4))}"/>`;
        placed.push(b); it.bbox = b;
      }
      return s;
    },
  };
  return L;
}

/* Контур предмета по его номеру (О…, М…, РС…, С…, НС, Ф, витрина) на плане этажа — для серой подосновы.
   Возвращает { s: SVG контура, c: [x, y] центр, pts } или null. */
export function outlineOf(id, floor){
  let pts = null;
  if (floor === 1) {
    const b = BAR_ITEMS.find(i => i.id === id) || TOP_ITEMS.find(i => i.id === id), v = GUEST.vit, t = TABLES1.find(q => q.id === id);
    if (b) pts = boxPts(b.x0, b.y0, b.x1, b.y1);
    else if (id === 'витрина' || id === v.id) pts = boxPts(v.x0, v.y0, v.x1, v.y1);
    else if (t) pts = boxPts(t.x - t.w / 2, t.y - t.d / 2, t.x + t.w / 2, t.y + t.d / 2);
  }
  const e = !pts && EQUIPMENT.find(q => q.id === id && q.floor === floor);
  if (e) {
    if (e.kind === 'tv') pts = e.floor === 1 && e.wall === 'right' ? boxPts(W1 - 8, e.y - e.w / 2, W1 - 3, e.y + e.w / 2)
      : e.floor === 2 ? boxPts(e.x - e.w / 2, 3, e.x + e.w / 2, 9) : boxPts(e.x - e.w / 2, (e.y ?? back1(e.x)) - 5, e.x + e.w / 2, e.y ?? back1(e.x));
    else if (e.kind === 'neon') pts = boxPts(e.x, e.y - e.w / 2, e.x + 4, e.y + e.w / 2);
    else if (e.kind === 'sign') pts = boxPts(e.x - e.w / 2, e.y - 4, e.x + e.w / 2, e.y);
    else if (e.d) pts = rotRect(e.x, e.y, e.w, e.d, e.rot);
  }
  const f = !pts && (FURNITURE.find(q => q.id === id && q.floor === floor) || FIXTURES.find(q => q.id === id && q.floor === floor && q.w));
  if (f) pts = rotRect(f.x, f.y, f.w, f.d ?? f.w, f.rot);
  return pts ? { s: polyS(pts, 'ol', 'fill="none"'), c: centroidOf(pts), pts } : null;
}
const insideItem = (p, f) => {                                    // точка p внутри габарита предмета f (с поворотом)
  const a = -(f.rot || 0) * Math.PI / 180, dx = p.x - f.x, dy = p.y - f.y;
  return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= f.w / 2 && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= (f.d ?? f.w) / 2;
};
/* Серый контекст: тонкие контуры чужих предметов. keys — массив из:
   'barLine' — линия бара, 'guest' — гостевой бар с витриной, 'tables1' — рабочие столы РС, 'top' — приборы на столешницах,
   'kiosks', 'furniture', 'equipment', 'fixtures' — всё этого вида на этаже, 'tablesLit' — столы под подвесами,
   'consumers' — потребители розеток этажа (SOCKETS[].src) с номером серым 2,6 мм, { ids: [...], label: true } — по номерам. */
export function ctxS(floor, keys, Tp){
  const list = typeof keys === 'string' ? [keys] : keys || [];
  let s = '';
  const add = (id, label) => {
    const o = outlineOf(id, floor); if (!o) return;
    s += o.s;
    if (!label) return;
    const b = floor === 1 && BAR_ITEMS.find(i => i.id === id);          // у линии бара номер — у передней кромки
    const at = b ? [(b.x0 + b.x1) / 2, b.y0 + Tp.sub * .8] : o.c;
    s += textS(at[0], at[1], id === 'витрина' ? (GUEST.vit.id || id) : id, 'ctxT', Tp.sub);
  };
  for (const k of list) {
    if (k === 'barLine' && floor === 1) BAR_ITEMS.forEach(i => add(i.id, false));
    else if (k === 'guest' && floor === 1) { const g = GUEST, v = g.vit; s += polyS(boxPts(g.x0, g.yTop, v.x0, g.yBack), 'ol', 'fill="none"') + polyS(boxPts(v.x0, v.y0, v.x1, v.y1), 'ol', 'fill="none"'); }
    else if (k === 'tables1' && floor === 1) TABLES1.forEach(t => add(t.id, false));
    else if (k === 'top' && floor === 1) TOP_ITEMS.forEach(t => add(t.id, false));
    else if (k === 'kiosks') EQUIPMENT.filter(e => e.floor === floor && e.kind === 'kiosk').forEach(e => add(e.id, false));
    else if (k === 'furniture') FURNITURE.filter(f => f.floor === floor).forEach(f => add(f.id, false));
    else if (k === 'equipment') EQUIPMENT.filter(e => e.floor === floor && e.d).forEach(e => add(e.id, false));
    else if (k === 'fixtures') FIXTURES.filter(f => f.floor === floor && f.w).forEach(f => add(f.id, false));
    else if (k === 'tablesLit') FURNITURE.filter(f => f.floor === floor && f.type === 'table' && ELEC_POINTS.some(l => l.type === 'light' && l.floor === floor && insideItem(l, f))).forEach(f => add(f.id, false));
    else if (k === 'consumers') [...new Set(ENG.SOCKETS.filter(q => q.floor === floor).flatMap(q => q.src || []))].forEach(id => add(id, true));
    else if (k && k.ids) k.ids.forEach(id => add(id, k.label !== false));
  }
  return s;
}

/* Подоснова этажа для листов разделов — без текста (кроме номеров помещений, если их попросить).
   baseLayer(floor, o) → { g, walls, ctx, rooms, box, T, id, svg(предмет, заголовок, box?) }:
     g — стены, лестница и контекст; T — paperFs(o.scale); svg(...) — собрать <svg> с предметом листа поверх подосновы.
   o.scale — N из 1:N (по умолчанию 25 для 1 этажа, 40 для 2-го); o.style — 'trade' (серые стены, класс .wT) или 'ar';
   o.stair — 'lower' | 'upper' | 'all' | 'none' (по умолчанию нижний марш на 1 этаже, верхний на 2-м);
   o.rooms — номера помещений (o.roomStyle 'trade' | 'key' | 'ar', o.roomAt {n: [x, y]}, o.roomNames false | строка, o.roomD);
   o.beams — балки 2 этажа штрихом; o.above — край перекрытия 2 этажа над 1 этажом (.above); o.ctx — ключи ctxS;
   o.margin — поле за наружной гранью стен, мм бумаги (по умолчанию 19: две размерные цепочки 8 и 15 мм); o.box — своё поле. */
let BP_N = 0;
export function baseLayer(floor = 1, o = {}){
  const N = o.scale || (floor === 1 ? 25 : 40), Tp = paperFs(N), sp = buildSpec(), id = o.id || `bp${floor}-${++BP_N}`;
  const style = o.style || 'trade';
  let w = '';
  if (floor === 1) {
    w += polyS(F1, 'fl');
    if (o.stair !== 'none') w += stairS(false, Tp.dfs, id, o.stair || 'lower', { text: false });
    sp.s1.forEach(x => { w += wallPolys(x); }); w += wallPolys(sp.part);
    if (o.above) w += plineS([[RAIL_X, 0], [RAIL_X, FLIGHT_Y], [W1, FLIGHT_Y]], 'above', 'fill="none"');
  } else {
    w += polyS(slabPoly(), 'fl') + rectS(SW, 0, RAIL_X, FLIGHT_Y, 'vd');
    if (o.stair !== 'none') w += stairS(false, Tp.dfs, id, o.stair || 'upper', { text: false });
    w += lineS(RAIL_X, 0, RAIL_X, FLIGHT_Y, 'rail');
    sp.s2.forEach(x => { w += wallPolys(x); }); sp.inner.forEach(x => { w += wallPolys(x); });
    if (o.beams) for (const bm of [...BEAMS, ...STORE_BEAMS]) w += rectS(bm.x0, 0, bm.x1, bm.y1, 'dash');
  }
  const walls = `<g class="${style === 'ar' ? 'wA' : 'wT'}">${w}</g>`;
  const cx = o.ctx ? ctxS(floor, o.ctx, Tp) : '', ctx = cx ? `<g class="ctx">${cx}</g>` : '';
  let rooms = '';
  if (o.rooms) for (const r of ROOMS) if (r.floor === floor)
    rooms += roomTagS(r, Tp, { style: o.roomStyle || (style === 'ar' ? 'ar' : 'trade'), at: o.roomAt?.[r.n], name: o.roomNames, d: o.roomD });
  const m = T + Tp.u(o.margin ?? 19);
  const box = o.box || (floor === 1 ? [-m, W1 + m, -VEST_D - m, Math.max(L1, R1) + m] : [-m, LEN2 + m, -m, Math.max(DEPTH2, DEPTH2_FAR) + m]);
  const g = walls + ctx + rooms;
  return { g, walls, ctx, rooms, box, T: Tp, id, N,
    svg(sub = '', title = '', bx = box){ return svgDoc(id, ...bx, Tp.dfs, g + sub, title || `План ${floor} этажа`); } };
}
/* Готовый чертёж подосновы (ключевые планы, лист pe.list, экспликация). По умолчанию — с номерами помещений. */
export function basePlan(floor = 1, o = {}){
  return baseLayer(floor, { rooms: true, ...o }).svg('', o.title);
}
