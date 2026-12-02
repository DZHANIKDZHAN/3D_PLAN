// Метка версии для сайта помещения: node tools/version.mjs Пушкинская
// Запускать перед каждым коммитом с правками сайта (и альбома docs/, если он есть). Ставит ?v=<время> на css, js/app.js
// и через importmap на все модули из js/ и data/ — тогда браузеры и телефоны после обновления
// страницы берут новые файлы, а не старые из кеша (GitHub Pages кеширует файлы на 10 минут).
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) { console.log('Укажите папку помещения: node tools/version.mjs Пушкинская'); process.exit(1); }
const file = path.join(dir, 'index.html');
let html = fs.readFileSync(file, 'utf8');
const d = new Date(), p = n => String(n).padStart(2, '0');
const v = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}`;

const mods = ['js', 'data'].flatMap(sub => fs.existsSync(path.join(dir, sub))
  ? fs.readdirSync(path.join(dir, sub)).filter(f => f.endsWith('.js') && f !== 'app.js').map(f => `./${sub}/${f}`) : []);
const imports = {
  three: 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js',
  'three/addons/': 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/',
  ...Object.fromEntries(mods.map(m => [m, `${m}?v=${v}`])),
};
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>/, `<script type="importmap">\n${JSON.stringify({ imports })}\n</script>`);
html = html.replace(/href="css\/style\.css(\?v=\w+)?"/, `href="css/style.css?v=${v}"`);
html = html.replace(/src="js\/app\.js(\?v=\w+)?"/, `src="js/app.js?v=${v}"`);
fs.writeFileSync(file, html);
console.log(`${file}: версия ${v}, модулей в importmap: ${mods.length}`);

// Альбом документов docs/index.html: те же модули, пути на уровень выше
const docs = path.join(dir, 'docs', 'index.html');
if (fs.existsSync(docs)) {
  let d = fs.readFileSync(docs, 'utf8');
  const up = { three: imports.three, 'three/addons/': imports['three/addons/'],
    ...Object.fromEntries(mods.map(m => ['.' + m, `.${m}?v=${v}`])),
    ...Object.fromEntries(fs.readdirSync(path.join(dir, 'docs')).filter(f => f.endsWith('.js') && f !== 'docs.js').map(f => [`./${f}`, `./${f}?v=${v}`])) };
  d = d.replace(/<script type="importmap">[\s\S]*?<\/script>/, `<script type="importmap">
${JSON.stringify({ imports: up })}
</script>`);
  d = d.replace(/href="\.\.\/css\/style\.css(\?v=\w+)?"/, `href="../css/style.css?v=${v}"`);
  d = d.replace(/href="docs\.css(\?v=\w+)?"/, `href="docs.css?v=${v}"`);
  d = d.replace(/src="docs\.js(\?v=\w+)?"/, `src="docs.js?v=${v}"`);
  fs.writeFileSync(docs, d);
  console.log(`${docs}: версия ${v}`);
}
