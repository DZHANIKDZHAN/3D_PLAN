/* Планы этажей и разрезы в SVG. Все координаты и подписи считаются из geometry.js,
   поэтому после правки data/razmery.js чертежи перестраиваются сами. Без 3D — можно звать из тестов. */
import { D, T, SLAB, W1, L1, R1, H1, VEST_X0, VEST_X1, VEST_D, VEST_CX, F1, back1, SW, R, LOW_N, LOW_L, UP_N, D2,
  LAND_Z, WIND_N, WIND_Y, STR_N, D1S, FLIGHT_Y, windRay, W2, LEN2, DEPTH2, DEPTH2_FAR, STORE_X, RAIL_X, STORE_Y,
  STORE_T, STORE_DOOR_X0, STORE_DOOR_X1, back2, slabPoly, P, winXabs, buildSpec, AREA2, AREA_STORE, FREE1, VOID,
  PASSAGE, m2, cm, U_LOW, U_HIGH, BEAMS, STORE_BEAMS, BEAM_Z, CLOSET_X, CLOSET_T, Y_CUT, STAIR_T, soffitAt,
  partTop, BACK_W } from './geometry.js';
import { points as ELEC_POINTS } from '../data/elektrika.js';
import { fixtures as FIXTURES } from '../data/santehnika.js';
import { BAR_ITEMS, BAR_LEN, BAR_GAP, EQ_FRONT, COUNTER } from './bar.js';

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
  s += textS((q1[0]+q2[0])/2 + nx*sg*fs*.62, (q1[1]+q2[1])/2 + ny*sg*fs*.62, String(lab), 'dt' + (q ? ' q' : ''), fs*.9, { rot:ang });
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
function stairS(withLabels, fs, id){
  let s = '';
  s += rectS(0,0,SW,L1,'st');
  s += polyS([[SW,FLIGHT_Y],[W1,FLIGHT_Y],[W1,back1(W1)],[SW,back1(SW)]],'st');
  s += lineS(SW, 0, SW, WIND_Y, 'tr');
  for (let k = 1; k < WIND_N; k++) { const p = windRay(270 - k*90/WIND_N); s += lineS(SW, WIND_Y, p[0], p[1], 'tr'); }
  for (let j = 0; j <= STR_N; j++) s += lineS(0, WIND_Y+j*D1S, SW, WIND_Y+j*D1S, 'tr');
  s += lineS(SW,FLIGHT_Y,SW,back1(SW),'tr');
  for (let k = 1; k < UP_N; k++) { const x = SW+k*D2; s += lineS(x,FLIGHT_Y,x,back1(x),'tr'); }
  const arc = [], rr = SW/2, yWalk = back1(0) - 29;
  for (let i = 0; i <= 12; i++) { const a = (270 - i*7.5) * Math.PI/180; arc.push([SW + rr*Math.cos(a), WIND_Y + rr*Math.sin(a)]); }
  s += `<circle class="ah" cx="${r1(SW+26)}" cy="${r1(-rr)}" r="${fs*.28}"/>`;
  s += plineS([[SW+26,rr], ...arc, [rr,yWalk], [W1-12,yWalk]], 'walk', `marker-end="url(#ah-${id})"`);
  s += lineS(SW, WIND_Y, SW, LOW_L, 'thin') + lineS(SW+2, WIND_Y, SW+2, LOW_L, 'rail') + lineS(SW, FLIGHT_Y, W1, FLIGHT_Y, 'rail');
  if (withLabels) s += textS(SW/2, (Y_CUT + LOW_L)/2, `лестница, ${SW}`, 'lbl', fs*.95, { rot:-90 });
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
    const lines = wrapWords(it.name, Math.floor((w - 4) / (fs*.72*.62)));
    const size = `${dec(it.length)}×${dec(it.depth)}`, hh = `h ${dec(it.h)}`;
    const maxLen = Math.max(...lines.map(l => l.length), size.length, hh.length);
    const f2 = Math.min(fs*.72, (w - 3) / (maxLen * .62));
    const rows = [[it.id, 'lbl', fs*.85], ...lines.map(l => [l, 'sub', f2]), [size, 'dt', f2], [hh, 'dt', f2]];
    const lh = fs*.95, top = (ty0 + it.y1) / 2 + (rows.length - 1) * lh / 2;
    rows.forEach(([t, cls, f], i) => { s += textS(cx, top - i*lh, t, cls + ' in', f); });
  }
  const c = COUNTER;
  s += rectS(c.x0, c.y0, c.x1, c.y1, 'eqc');
  s += textS((c.x0 + c.x1)/2, (c.y0 + c.y1)/2 + (detail ? fs*.5 : 0), detail ? 'Барная стойка' : 'стойка', 'lbl in', fs*(detail ? .85 : .75));
  if (detail) s += textS((c.x0 + c.x1)/2, (c.y0 + c.y1)/2 - fs*.6, `оценка: ${c.length}×${c.depth}, h ${c.height}`, 'dt q in', fs*.72);
  return s;
}

/* Схема барной зоны: вид сверху крупно, вход снизу */
export function planBar(){
  const fs = 9, sp = buildSpec(), c = COUNTER;
  const over = BAR_GAP < 0;
  const minX = -70, maxX = W1 + 66, minY = c.y0 - 72, maxY = L1 + (over ? 112 : 86);
  let b = gridS(minX, maxX, minY, maxY, 50);
  b += polyS(F1, 'fl');
  sp.s1.forEach(w => { b += wallPolys(w); });
  b += wallPolys(sp.part);
  // лестница над головой: край нижнего марша и край верхнего марша
  b += plineS([[SW, Y_CUT], [SW, FLIGHT_Y], [W1, FLIGHT_Y]], 'dash');
  b += textS((SW + W1)/2 - 30, (FLIGHT_Y + EQ_FRONT)/2, `над головой марш, низ ${U_LOW}–${U_HIGH}`, 'sub', fs*.72);
  if (over) b += textS(W1 - 3, (FLIGHT_Y + EQ_FRONT)/2, `длиннее стены на ${dec(-BAR_GAP)}`, 'dt q', fs*.72, { anchor:'end' });
  b += textS(SW/2, c.y1 + 32, 'под маршем', 'sub', fs*.7) + textS(SW/2, c.y1 + 23, `низ ${cm(soffitAt(c.y0))}–${cm(soffitAt(FLIGHT_Y))}`, 'sub', fs*.7);
  b += barS(fs, true);
  // электрощит поверх оборудования: в плане видно, над чем он висит
  for (const p of ELEC_POINTS) if (p.floor === 1 && p.type === 'panel') {
    const d = p.d || 15, py0 = p.y - p.w/2, py1 = p.y + p.w/2;
    const sink = BAR_ITEMS.find(i => i.sink && i.x0 < p.x + d && i.x1 > p.x && i.y0 < py1 && i.y1 > py0);
    b += rectS(p.x, py0, p.x + d, py1, 'ink');
    b += textS(p.x + 2, py0 - fs*.9, sink ? `${p.id} над мойкой!` : p.id, sink ? 'dt q' : 'lbl', fs*.85, { anchor:'start' });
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
  // проход бариста, стойка, проход справа
  const xa = (c.x1 + W1) / 2;
  b += dimS(xa, c.y1, xa, EQ_FRONT, 0, `${cm(c.aisle)}`, fs*.9);
  b += textS((c.x0 + c.x1)/2, (c.y1 + EQ_FRONT)/2, 'место бариста', 'lbl', fs*.9);
  // перед стойкой цепочкой: от левой стены, длина стойки, проход справа (всё оценка)
  b += dimS(0, c.y0, c.x0, c.y0, -16, c.x0, fs*.85, true);
  b += dimS(c.x0, c.y0, c.x1, c.y0, -16, c.length, fs*.85, true);
  if (W1 - c.x1 > 5) b += dimS(c.x1, c.y0, W1, c.y0, -16, cm(W1 - c.x1), fs*.85, true);
  b += dimS(c.x0, c.y0, c.x0, c.y1, 16, c.depth, fs*.85, true);
  b += textS((c.x0 + c.x1)/2, c.y0 - 40, 'гости', 'lbl', fs*.95) + textS((c.x0 + c.x1)/2, c.y0 - 52, 'вход внизу ↓', 'sub', fs*.75);
  return svgDoc('bar', minX, maxX, minY, maxY, fs, b, 'Схема барной зоны');
}

export function planF1(){
  const fs = 12, sp = buildSpec(), VBX1 = W1 + 256, cx = (SW + W1) / 2;
  let b = gridS(-170, VBX1 - 10, -250, L1 + 53, 100);
  b += polyS(F1, 'fl');
  b += stairS(true, fs, 'p1');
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
  b += barS(fs, false);
  b += engS(1, fs);
  b += dimS(0, WIND_Y + 14, CLOSET_X, WIND_Y + 14, 0, cm(CLOSET_X), fs) + dimS(CLOSET_X, WIND_Y + 14, CLOSET_X + CLOSET_T, WIND_Y + 14, -14, cm(CLOSET_T), fs*.8);
  b += textS(cx, FLIGHT_Y*0.635, 'Зал 1 этажа', 'lbl', fs*1.3) + textS(cx, FLIGHT_Y*0.635-20, `${cm(FREE1.w)} × ${cm(FREE1.d)} · ${m2(FREE1.w*FREE1.d/1e4)} м²`, 'sub', fs*.9);
  b += textS(cx, FLIGHT_Y+27, `бар · верхний марш, под ним ${U_LOW}–${U_HIGH}`, 'sub', fs*.85);
  b += dimS(0, L1, D.floor1.backWall, R1, 48, String(D.floor1.backWall).replace('.', ','), fs);
  b += textS(VEST_CX, -VEST_D/2, 'тамбур', 'sub', fs*.9);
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

export function planF2(){
  const fs = 22, sp = buildSpec(), wx = sp.wx, s = P.slope, hx = (RAIL_X + STORE_X) / 2, sx = (STORE_X + LEN2) / 2, bx = secBX();
  let b = gridS(-180, LEN2+180, -220, DEPTH2+163, 100);
  b += polyS(slabPoly(), 'fl');
  b += rectS(SW, 0, RAIL_X, FLIGHT_Y, 'vd') + lineS(SW,0,RAIL_X,FLIGHT_Y,'muted') + lineS(SW,FLIGHT_Y,RAIL_X,0,'muted');
  b += stairS(false, fs, 'p2');
  b += lineS(RAIL_X, 0, RAIL_X, FLIGHT_Y, 'rail');
  if (s > 0) { b += lineS(0, s, LEN2, s, 'dash') + lineS(0, DEPTH2-s, LEN2, DEPTH2-s, 'dash'); }
  if (s >= 30) b += textS(STORE_X-95, s/2, 'скат', 'sub', fs*.75) + textS(STORE_X-95, DEPTH2-s/2, 'скат', 'sub', fs*.75);
  sp.s2.forEach(w => { b += wallPolys(w); });
  sp.inner.forEach(w => { b += wallPolys(w); });
  const dw = STORE_DOOR_X1 - STORE_DOOR_X0;
  b += lineS(STORE_DOOR_X0, STORE_Y, STORE_DOOR_X0, STORE_Y+dw, 'thin') + `<path class="thin" d="M${STORE_DOOR_X1} ${-STORE_Y} A${dw} ${dw} 0 0 0 ${STORE_DOOR_X0} ${-(STORE_Y+dw)}"/>`;
  b += rectS(wx+D.radiator.fromWindowCenter, 3, wx+D.radiator.fromWindowCenter+D.radiator.width, 11, 'ink');
  for (const bm of [...BEAMS, ...STORE_BEAMS]) b += rectS(bm.x0, 0, bm.x1, bm.y1, 'dash');
  b += engS(2, fs);
  if (BEAMS.length) b += textS((BEAMS[0].x0 + BEAMS[0].x1)/2 + 14, DEPTH2*0.25, `балка, низ ${BEAM_Z}`, 'sub', fs*.65, { rot:-90 });
  b += lineS(-60, SEC_A_Y, LEN2+60, SEC_A_Y, 'sec') + lineS(bx, -40, bx, DEPTH2+63, 'sec');
  b += textS(-150, SEC_A_Y, 'А', 'secT', fs*1.1) + textS(LEN2+145, SEC_A_Y, 'А', 'secT', fs*1.1) + textS(bx, DEPTH2+95, 'Б', 'secT', fs*1.1);
  b += textS(SW/2, 150, 'лестница', 'lbl', fs*.8, { rot:-90 });
  b += textS((SW+RAIL_X)/2, 150, 'второй', 'lbl', fs*.9) + textS((SW+RAIL_X)/2, 126, 'свет', 'lbl', fs*.9) + textS((SW+RAIL_X)/2, 98, `${cm(VOID.w)} × ${cm(VOID.d)}`, 'sub', fs*.75);
  b += textS((SW+W1)/2, FLIGHT_Y+53, 'марш снизу', 'sub', fs*.75);
  b += textS(hx, DEPTH2*0.573, 'Зал 2 этажа', 'lbl', fs*1.3) + textS(hx, DEPTH2*0.573-30, `${cm(LEN2-RAIL_X)} × ${cm(DEPTH2)} · ${m2(AREA2-AREA_STORE)} м² без склада`, 'sub', fs*.8);
  b += textS(sx, DEPTH2*0.573, 'Склад', 'lbl', fs*1.1) + textS(sx, DEPTH2*0.573-28, `${D.store.alongFacade} × ${STORE_Y}`, 'sub', fs*.8) + textS(sx, 140, `h ${D.store.heightHigh} / ${D.store.heightLow}`, 'sub', fs*.75);
  b += textS(LEN2-48, STORE_Y+84, 'проход', 'lbl', fs*.85) + textS(LEN2-48, STORE_Y+56, `${PASSAGE.w} × ${PASSAGE.d}`, 'sub', fs*.7);
  b += textS(wx, Math.max(s, 40) + 20, `окно ⌀ ${P.winD}`, 'dt q', fs*.75);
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
  b += lineS(SW, LAND_Z+90, W1, H1+90, 'rail');
  b += lineS(0, H1+W2, LEN2, H1+W2, 'muted');
  b += rectS(STORE_DOOR_X0, H1, STORE_DOOR_X1, H1+D.store.doorHeight, 'thin');
  const kCut = WIND_N + Math.ceil((SEC_A_Y - WIND_Y) / D1S);
  b += rectS(0, Math.max(0, soffitAt(SEC_A_Y)), SW, kCut*R, 'st');   // марш полый: в разрезе только его толщина
  if (SEC_A_Y <= Y_CUT) b += rectS(CLOSET_X, 0, CLOSET_X + CLOSET_T, partTop(SEC_A_Y), 'w');   // стенка кладовки
  b += rectS(-T, -12, 0, zc+8, 'w') + rectS(W1, -12, W1+T, H1-SLAB, 'w') + rectS(0, -12, W1, 0, 'w');
  b += rectS(RAIL_X, H1-SLAB, LEN2+T, H1, 'w') + rectS(LEN2, H1, LEN2+T, zc+8, 'w') + rectS(-T, zc, LEN2+T, zc+8, 'w');
  b += rectS(STORE_X, H1, STORE_X+STORE_T, zc, 'w');
  b += lineS(RAIL_X, H1, RAIL_X, H1+100, 'rail');
  b += textS((SW+W1)/2, 130, '1 этаж', 'lbl', fs);
  b += textS((SW+RAIL_X)/2, H1+155, 'второй', 'lbl', fs*.85) + textS((SW+RAIL_X)/2, H1+131, 'свет', 'lbl', fs*.85);
  b += textS(hx+36, H1+150, 'Зал 2 этажа', 'lbl', fs) + textS((STORE_X+LEN2)/2, H1+150, 'Склад', 'lbl', fs);
  b += dimS(0,0,0,H1,90,cm(H1),fs) + dimS(0,H1,0,zc,90,`${c}`,fs,true) + dimS(0,0,0,zc,160,`${zc}`,fs,true);
  b += dimS(LEN2,H1,LEN2,H1+W2,-90,cm(W2),fs);
  b += dimS(SW+26,0,SW+26,U_LOW,0,cm(U_LOW),fs) + dimS(W1-26,0,W1-26,U_HIGH,0,cm(U_HIGH),fs);
  if (BEAMS.length) b += dimS(BEAMS[0].x1+40,H1,BEAMS[0].x1+40,H1+BEAM_Z,0,cm(BEAM_Z),fs);
  b += dimS(0,0,SW,0,-70,cm(SW),fs) + dimS(SW,0,RAIL_X,0,-70,cm(RAIL_X-SW),fs) + dimS(RAIL_X,0,W1,0,-70,cm(W1-RAIL_X),fs) + dimS(W1,0,STORE_X,0,-70,cm(STORE_X-W1),fs) + dimS(STORE_X,0,LEN2,0,-70,cm(LEN2-STORE_X),fs);
  b += dimS(0,0,LEN2,0,-130,cm(LEN2),fs);
  b += textS(LEN2+125, 0, '±0', 'sub', fs*.85, { anchor:'start' }) + textS(LEN2+125, H1, `+${H1}`, 'sub', fs*.85, { anchor:'start' }) + textS(LEN2+125, zc, `+${zc}`, 'dt q', fs*.85, { anchor:'start' });
  return svgDoc('sa', -240, LEN2+230, -175, zc+70, fs, b, 'Разрез А–А');
}

export function sectionB(){
  const fs = 12, c = P.ceil, s = Math.min(P.slope, 220), zc = H1 + c, zw = H1 + W2, wx = winXabs(), r = P.winD/2, Y = DEPTH2;
  let b = gridS(-60, Y+63, 0, zc+40, 100);
  b += lineS(-80, 0, Y+83, 0, 'thin');
  b += rectS(0, 0, Y, H1-SLAB, 'ghost') + rectS(0, 0, Y, H1-SLAB, 'dash');
  b += textS(Y/2, 170, 'соседнее помещение', 'sub', fs*.95);
  b += polyS([[0,H1],[Y,H1],[Y,zw],[Y-s,zc],[s,zc],[0,zw]], 'fl');
  b += lineS(0, H1+100, FLIGHT_Y, H1+100, 'rail');
  const nP = Math.max(1, Math.round(FLIGHT_Y / 90));
  for (let i = 0; i <= nP; i++) { const y = FLIGHT_Y * i / nP; b += lineS(y, H1, y, H1+100, 'rail'); }
  b += textS(FLIGHT_Y/2, H1+125, 'перила второго света, за ними лестница', 'sub', fs*.8);
  const dx = secBX() - wx;
  if (Math.abs(dx) < r) {
    const hh = Math.sqrt(r*r - dx*dx), z0 = H1 + P.winC - hh, z1 = H1 + P.winC + hh;
    b += rectS(-T, H1-SLAB, 0, z0, 'w') + rectS(-T, z1, 0, zw, 'w') + lineS(-T/2, z0, -T/2, z1, 'glass');
  } else b += rectS(-T, H1-SLAB, 0, zw, 'w');
  b += rectS(Y, H1-SLAB, Y+T, zw, 'w') + rectS(0, H1-SLAB, Y, H1, 'w');
  b += polyS([[-T,zw],[0,zw],[s,zc],[Y-s,zc],[Y,zw],[Y+T,zw],[Y+T,zw+8],[Y-s,zc+8],[s,zc+8],[-T,zw+8]], 'w');
  b += textS(Y/2, H1+190, 'Зал 2 этажа', 'lbl', fs*1.2);
  b += textS(14, H1 + P.winC, `окно ⌀ ${P.winD}`, 'dt q', fs*.85, { anchor:'start' });
  b += dimS(0,0,Y,0,-60,cm(Y),fs);
  if (s > 0) b += dimS(0,zc,s,zc,40,`${s}`,fs,true) + dimS(Y-s,zc,Y,zc,40,`${s}`,fs,true);
  b += dimS(0,H1,0,zw,90,cm(W2),fs) + dimS(0,zw,0,zc,90,`${c-W2}`,fs,true) + dimS(0,H1,0,zc,150,`${c}`,fs,true);
  b += dimS(0,H1,0,H1+P.winC-r,-40,`${Math.round(P.winC-r)}`,fs,true);
  b += textS(-200, H1, `+${H1}`, 'sub', fs*.9, { anchor:'start' }) + textS(-200, 0, '±0', 'sub', fs*.9, { anchor:'start' });
  return svgDoc('sb', -210, Y+113, -110, zc+80, fs, b, 'Разрез Б–Б');
}
