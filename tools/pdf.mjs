// PDF альбома A3: node tools/pdf.mjs Пушкинская [файл.pdf]   (из корня репозитория)
// Открывает альбом <Папка>/docs/ в Edge или Chrome без окна и печатает его в PDF так же, как кнопка «Печать»:
// лист A3 альбомный, без полей. Проверяет, что страниц столько же, сколько листов, и каждая — 420 × 297 мм.
// Файл кладётся рядом с репозиторием (не внутрь: в репозиторий PDF не коммитим), имя — по коду объекта из docs.js.
// Нужны: Node 22+ (есть WebSocket), Microsoft Edge или Google Chrome, интернет (шрифты Google и three.js с jsdelivr).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = process.argv[2];
if (!dir) { console.log('Укажите папку помещения: node tools/pdf.mjs Пушкинская [файл.pdf]'); process.exit(1); }
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docsDir = path.join(ROOT, dir, 'docs');
if (!fs.existsSync(path.join(docsDir, 'index.html'))) { console.log(`Нет альбома: ${docsDir}`); process.exit(1); }
const code = /const OBJ = \{ code: '([^']+)'/.exec(fs.readFileSync(path.join(docsDir, 'docs.js'), 'utf8'))?.[1] || dir;
const out = path.resolve(process.argv[3] || path.join(ROOT, '..', `${code.replace(/\s+/g, '-')}-альбом-A3.pdf`));

/* браузер: свой путь — в переменной CHROME_PATH */
const BROWSERS = [process.env.CHROME_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', path.join(os.homedir(), 'AppData/Local/Google/Chrome/Application/chrome.exe'),
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/microsoft-edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
const exe = BROWSERS.find(p => fs.existsSync(p));
if (!exe) { console.log('Не найден Edge или Chrome. Укажите путь: CHROME_PATH=<путь к браузеру> node tools/pdf.mjs ' + dir); process.exit(1); }

/* свой маленький сервер на свободном порту: модули js отдаются с типом text/javascript */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  let p;
  try { p = path.resolve(ROOT, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { res.writeHead(400).end(); return; }
  const rel = path.relative(ROOT, p);                     // только файлы внутри репозитория
  if (rel.startsWith('..') || path.isAbsolute(rel)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/${encodeURIComponent(dir)}/docs/`;

const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'album-pdf-'));
const br = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
  `--user-data-dir=${prof}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws;
const done = code => { try { ws?.close(); } catch {} br.kill(); server.close();
  setTimeout(() => { try { fs.rmSync(prof, { recursive: true, force: true }); } catch {} process.exit(code); }, 500); };
const fail = msg => { console.log('Ошибка: ' + msg); done(1); };

try {
  /* порт отладки браузер пишет в DevToolsActivePort */
  let port;
  for (let i = 0; i < 100 && !port; i++) { try { port = fs.readFileSync(path.join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim(); } catch { await sleep(100); } }
  if (!port) throw new Error('браузер не запустился');
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const wait = new Map(), errors = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
  };
  const cmd = (method, params = {}) => new Promise((r, j) => { const i = ++id; wait.set(i, m => m.error ? j(new Error(`${method}: ${m.error.message}`)) : r(m.result)); ws.send(JSON.stringify({ id: i, method, params })); });
  const val = async expr => (await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.value;

  await cmd('Runtime.enable'); await cmd('Page.enable');
  await cmd('Page.navigate', { url });
  /* ждём: листы собраны, счётчик «N листов» написан, шрифты и картинки загружены */
  let sheets = 0;
  for (let i = 0; i < 300; i++) {
    sheets = await val(`document.readyState === 'complete' && /^\\d+/.test(document.getElementById('count')?.textContent || '') ? document.querySelectorAll('.a3').length : 0`).catch(() => 0);
    if (sheets) break; await sleep(200);
  }
  if (!sheets) throw new Error('альбом не собрался за 60 с' + (errors.length ? ': ' + errors.join('; ') : ''));
  const want = await val(`parseInt(document.getElementById('count').textContent)`);
  await val(`document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }))))`);
  await sleep(800);
  if (errors.length) throw new Error('в консоли альбома ошибки:\n  ' + errors.join('\n  '));
  if (sheets !== want) throw new Error(`на странице ${sheets} листов, а счётчик говорит ${want}`);

  const { stream } = await cmd('Page.printToPDF', { preferCSSPageSize: true, printBackground: true, transferMode: 'ReturnAsStream',
    marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 });
  const parts = [];
  for (;;) { const r = await cmd('IO.read', { handle: stream, size: 1 << 20 }); parts.push(Buffer.from(r.data, r.base64Encoded ? 'base64' : 'binary')); if (r.eof) break; }
  await cmd('IO.close', { handle: stream });
  const pdf = Buffer.concat(parts);

  /* проверка: страниц = листов, каждая страница 420 × 297 мм */
  const txt = pdf.toString('latin1');
  const pages = (txt.match(/\/Type\s*\/Page(?!s)/g) || []).length;
  const boxes = [...txt.matchAll(/\/MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/g)]
    .map(m => [(m[3] - m[1]) / 72 * 25.4, (m[4] - m[2]) / 72 * 25.4]);
  const badBox = boxes.find(([w, h]) => Math.abs(w - 420) > 1 || Math.abs(h - 297) > 1);
  fs.writeFileSync(out, pdf);
  console.log(`${out}\n  листов в альбоме: ${sheets}, страниц в PDF: ${pages || 'не удалось посчитать'}, размер ${(pdf.length / 1048576).toFixed(1)} МБ`);
  if (pages && pages !== sheets) throw new Error(`страниц ${pages}, а листов ${sheets}: что-то вылезает за лист или разрыв страницы не сработал`);
  if (badBox) throw new Error(`страница ${badBox.map(v => Math.round(v)).join(' × ')} мм вместо 420 × 297`);
  console.log('  ок: каждый лист — одна страница A3 альбомная');
  done(0);
} catch (e) { fail(e.message); }
