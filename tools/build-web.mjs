/* Збірка фронтенду для Netlify (без залежностей, лише Node):
   6-koloniya/ + shared/common.* → dist/, шляхи ../shared/ → shared/,
   адреса бекенду зі змінної API_URL (або REACT_APP_BACKEND_URL / BACKEND_API_URL — як у попередній версії сайту) → dist/config.js.
   Локально:  API_URL=http://localhost:8787 node tools/build-web.mjs   (без API_URL — демо без входу) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, '6-koloniya');
const OUT = path.join(root, 'dist');

const api = String(process.env.API_URL || process.env.BACKEND_API_URL || process.env.REACT_APP_BACKEND_URL || '')
  .trim().replace(/\/+$/, '').replace(/\/api$/, '');
if (api && !/^https:\/\/[^\s/]+$/.test(api) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(api)) {
  console.error('[build] API_URL має бути адресою сервера на кшталт https://vpdk-bonus-api.onrender.com (без шляху в кінці). Зараз: ' + api);
  process.exit(1);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SRC, OUT, { recursive: true, filter: (p) => !/\.md$/i.test(p) });
fs.mkdirSync(path.join(OUT, 'shared'), { recursive: true });
for (const f of ['common.css', 'common.js']) fs.copyFileSync(path.join(root, 'shared', f), path.join(OUT, 'shared', f));

function edit(file, fn) {
  const p = path.join(OUT, file);
  fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8')));
}
edit('index.html', (s) => s.split('../shared/').join('shared/'));
// Нова назва кешу на кожен деплой — старі файли не залишаться в офлайн-кеші
const build = (process.env.COMMIT_REF || Date.now().toString(36)).slice(0, 8);
edit('sw.js', (s) => s.split('../shared/').join('./shared/').replace(/const CACHE = '([^']+)';/, "const CACHE = '$1-" + build + "';"));
// У тих, хто ставив попередню версію сайту як застосунок, зареєстровано /service-worker.js.
// Кладемо під цим імʼям наш воркер — він оновиться сам і прибере старі кеші.
fs.copyFileSync(path.join(OUT, 'sw.js'), path.join(OUT, 'service-worker.js'));
fs.writeFileSync(path.join(OUT, 'config.js'),
  '/* Згенеровано tools/build-web.mjs — не редагуйте. Порожня адреса = демо без входу. */\n' +
  'window.KOLONIYA_CONFIG = ' + JSON.stringify({ api }) + ';\n');

let files = 0, bytes = 0;
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { files++; bytes += fs.statSync(p).size; } } })(OUT);
console.log('[build] dist/: ' + files + ' файлів, ' + (bytes / 1048576).toFixed(1) + ' МБ · API: ' + (api || '— (демо без входу)') + ' · кеш ' + build);
