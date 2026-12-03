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
function dimS(x1,y1,x2,y2,off,lab,fs,q=false){
  const dx = x2-x1, dy = y2-y1, L = Math.hypot(dx,dy), ux = dx/L, uy = dy/L, nx = -uy, ny = ux;
  const sg = off >= 0 ? 1 : -1, g = fs*.25, o = fs*.35, tk = fs*.28;
  const q1 = [x1+nx*off, y1+ny*off], q2 = [x2+nx*off, y2+ny*off];
  let s = '';
  if (Math.abs(off) > g) {
    s += lineS(x1+nx*sg*g, y1+ny*sg*g, q1[0]+nx*sg*o, q1[1]+ny*sg*o, 'dl');
    s += lineS(x2+nx*sg*g, y2+ny*sg*g, q2[0]+nx*sg*o, q2[1]+ny*sg*o, 'dl');
  }
  s += lineS(q1[0]-ux*o*.6, q1[1]-uy*o*.6, q2[0]+ux*o*.6, q2[1]+uy*o*.6, 'dl');
  for (const q of [q1,q2]) s += lineS(q[0]-(ux+nx)*tk, q[1]-(uy+ny)*tk, q[0]+(ux+nx)*tk, q[1]+(uy+ny)*tk, 'dl tick');
  let ang = Math.atan2(-dy, dx)*180/Math.PI; if (ang > 90) ang -= 180; if (ang <= -90) ang += 180;
  const txt = q && /^[\d,. ]+$/.test(String(lab)) ? `≈${lab}` : String(lab);     // оценка — со знаком ≈
  s += textS((q1[0]+q2[0])/2 + nx*sg*fs*.62, (q1[1]+q2[1])/2 + ny*sg*fs*.62, txt, 'dt' + (q ? ' q' : ''), fs*.9, { rot:ang });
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
   Владелец 03.12.2026: на каждом листе — только та часть лестницы, которая нужна, без наложений. */
function stairS(withLabels, fs, id, part = 'all'){
  const lo = part !== 'upper', up = part !== 'lower';
  let s = '';
  if (lo) s += rectS(0,0,SW,L1,'st');
  else s += rectS(0,0,SW,LOW_L,'stGhost') + rectS(0,LOW_L,SW,L1,'st');
  if (up) s += polyS([[SW,FLIGHT_Y],[W1,FLIGHT_Y],[W1,back1(W1)],[SW,back1(SW)]],'st');
  else s += lineS(SW, FLIGHT_Y, W1, FLIGHT_Y, 'dash');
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
  if (!up) s += textS((SW + W1)/2, FLIGHT_Y + fs*.55, 'край верхнего марша (над головой)', 'sub', fs*.55);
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
function barS(fs, detail){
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
export function planBar(){
  const fs = 9, sp = buildSpec(), g = GUEST, v = g.vit;
  const over = BAR_GAP < 0;
  const minX = -82, maxX = W1 + 66, minY = g.yTop - 88, maxY = L1 + (over ? 112 : 86);
  let b = gridS(minX, maxX, minY, maxY, 50);
  b += polyS(F1, 'fl');
  sp.s1.forEach(w => { b += wallPolys(w); });
  b += wallPolys(sp.part);
  // лестница над головой: край нижнего марша и край верхнего марша
  b += plineS([[SW, Y_CUT], [SW, FLIGHT_Y], [W1, FLIGHT_Y]], 'dash');
  b += textS((SW + W1)/2 - 30, (FLIGHT_Y + EQ_FRONT)/2, `над головой марш, низ ${U_LOW}–${U_HIGH}`, 'sub', fs*.72);
  if (over) b += textS(W1 - 3, (FLIGHT_Y + EQ_FRONT)/2, `длиннее стены на ${dec(-BAR_GAP)}`, 'dt q', fs*.72, { anchor:'end' });
  b += textS(SW/2, g.yBack - 23, 'под маршем', 'sub', fs*.7) + textS(SW/2, g.yBack - 32, `низ ${cm(soffitAt(g.yTop))}–${cm(soffitAt(FLIGHT_Y))}`, 'sub', fs*.7);
  b += barS(fs, true);
  // электрощит поверх оборудования: в плане видно, над чем он висит
  for (const p of ELEC_POINTS) if (p.floor === 1 && p.type === 'panel') {
    const d = p.d || 15, py0 = p.y - p.w/2, py1 = p.y + p.w/2;
    const sink = BAR_ITEMS.find(i => i.sink && i.x0 < p.x + d && i.x1 > p.x && i.y0 < py1 && i.y1 > py0);
    b += rectS(p.x, py0, p.x + d, py1, 'ink');
    b += textS(p.x - 5, (py0 + py1) / 2, sink ? `${p.id} над мойкой!` : p.id, sink ? 'dt q' : 'lbl', fs*.8, { anchor:'end' });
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

export function planF1(opts = {}){     // opts.noBar — без оборудования бара (подложка для конструктора)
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
    if (ks.length) {                                   // привязки киосков: от фасада и до гостевого бара
      const k = ks[0], y0 = k.y - k.d/2, y1 = k.y + k.d/2, xk = k.x + 4;
      b += dimS(xk, 0, xk, y0, 0, dec(y0), fs*.75, true) + dimS(xk, y1, xk, GUEST.yTop, 0, dec(GUEST.yTop - y1), fs*.75, true);
      b += textS((Math.min(...ks.map(e => e.x - e.w/2)) + W1) / 2, y0 - fs*.7, `киоски ${ks.map(e => e.id).join(', ')} · ${k.w}×${k.d}`, 'sub', fs*.6);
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
function itemS(f, fs, cls){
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
  const lab = ITEM_LABEL[f.type] ?? (f.type === 'table' ? (f.w >= 150 ? 'стол' : 'столик') : f.name.toLowerCase());
  const vw = rot % 180 === 0 ? w : d, vh = rot % 180 === 0 ? d : w, tall = vh > vw * 1.6;
  const fz = Math.min(fs*.5, ((tall ? vh : vw) - 4) / (lab.length * .62));
  s += `<g transform="rotate(${rot})"><text class="ft in" x="0" y="0" font-size="${r1(fz)}" text-anchor="middle" dominant-baseline="central"${tall ? ' transform="rotate(-90)"' : ''}>${lab}</text></g>`;
  return s + '</g>';
}
function hall2S(fs, wx, o = {}){
  let s = '';
  // трасса коммуникаций
  if (o.pipes !== false) for (const p of PIPES) if (p.floor === 2) s += plineS(p.points, 'pipe');
  // перепланировка: новые стены и двери
  for (const p of PARTITIONS) if (p.floor === 2) {
    const y1 = typeof p.y1 === 'number' ? p.y1 : back2(p.x);
    s += rectS(p.x, p.y0, p.x + p.t, y1, 'wn');
    s += textS(p.x - 9, (p.y0 + y1) / 2, `${p.id} · ${cm(y1 - p.y0)}`, 'dt q', fs*.48, { rot:-90 });
  }
  for (const dr of NEW_DOORS) if (dr.floor === 2 && dr.wall === 'склад-зал') {
    const x0 = STORE_X, x1 = STORE_X + STORE_T, y0 = dr.from, y1 = dr.from + dr.width;
    s += rectS(x0 - 1, y0, x1 + 1, y1, 'fl') + lineS(x0, y0, x1, y0, 'thin') + lineS(x0, y1, x1, y1, 'thin');
    s += lineS(x1, y0, x1 + dr.width, y0, 'thin') + `<path class="thin" d="M${r1(x1 + dr.width)} ${r1(-y0)} A${dr.width} ${dr.width} 0 0 0 ${r1(x1)} ${r1(-y1)}"/>`;
    s += textS(x0 - 10, (y0 + y1) / 2, `${dr.id} · ${dr.width} · от фасада ${dr.from}`, 'dt q', fs*.48, { rot:-90 });
  }
  // шторы вдоль стены склада: волнистая линия, два полотна встык у двери
  for (const c of CURTAINS) if (c.floor === 2) {
    const y1 = typeof c.y1 === 'number' ? c.y1 : back2(c.x), x = c.x - c.gap;
    const dr = NEW_DOORS.find(d => d.id === c.splitAt), ys = dr ? dr.from + dr.width / 2 : (c.y0 + y1) / 2;
    for (const [a, z] of [[c.y0, ys - 1], [ys + 1, y1]]) {
      const pts = []; for (let y = a; y <= z; y += 4) pts.push([x + 2.5 * Math.sin((y - a) / 16 * Math.PI * 2), y]);
      s += plineS(pts, 'curt');
    }
    s += textS(x - 16, ys + 58, 'шторы', 'dt curtT', fs*.5, { rot:-90 });
  }
  // подушка в круглом окне
  s += rectS(wx - 42, -26, wx + 42, -5, 'dash') + textS(wx, -44, 'подушка в окне', 'sub', fs*.55);
  for (const f of FURNITURE) if (f.floor === 2) s += itemS(f, fs, f.type === 'shelf' ? 'shelf' : 'fu');
  for (const e of EQUIPMENT) if (e.floor === 2 && e.d) s += itemS({ ...e, type: 'other', name: e.kind === 'freezer' ? 'ларь' : e.kind === 'fridge' ? 'хол. шкаф' : 'киоск' }, fs, 'eq');
  for (const e of EQUIPMENT) if (e.floor === 2 && e.kind === 'tv' && e.wall === 'front')
    s += rectS(e.x - e.w/2, 3, e.x + e.w/2, 9, 'tvR') + textS(e.x, 20, `ТВ 55″ очередь, низ +${(e.z0/100).toFixed(3).replace('.', ',')}`, 'tvT', fs*.42);
  for (const e of EQUIPMENT) if (e.floor === 2 && e.kind === 'neon')
    s += lineS(e.x + 2, e.y - e.w/2, e.x + 2, e.y + e.w/2, 'neonL') + textS(e.x + (e.wall === 'left' ? 14 : -14), e.y, 'неон Coffee Exchange', 'neonT', fs*.42, { rot:-90 });
  // вход в санузел — через склад, прежней дверью склада (она остаётся как была)
  for (const f of FIXTURES) if (f.floor === 2 && f.w) s += itemS(f, fs, 'fx');
  s += textS((SW + STORE_X) / 2 + 40, back2(500) + 48, 'за диванами 10 см — трасса воды и канализации', 'sub', fs*.55);
  if (o.lights !== false) s += lightsS(2, fs);
  return s;
}

export function planF2(){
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

export function sectionA(){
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

export function sectionB(){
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
