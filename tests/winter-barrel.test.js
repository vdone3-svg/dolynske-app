// 🛢 Бочка зимового ДП (11.12b): залито з баків + добавка, заправки з бочки на техніку; залишки ДП і бочки. Харнес — з misc-fuel.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const DATA = process.env.DATA || '/home/claude/dolynske-data', APP = require('path').join(__dirname, '..', 'index.html');   // DATA — клон dolynske-data; бібліотеки — npm i d3 xlsx leaflet у /tmp/npm
const LIB = {'d3.min.js':'/tmp/npm/node_modules/d3/dist/d3.min.js', 'xlsx.full.min.js':'/tmp/npm/node_modules/xlsx/dist/xlsx.full.min.js', 'leaflet.js':'/tmp/npm/node_modules/leaflet/dist/leaflet.js', 'leaflet.css':'/tmp/npm/node_modules/leaflet/dist/leaflet.css'};
const day = (d, rows) => ({kind:'day', date:d, saved_at:d+'T09:00:00Z', by:'Козлова К.', ui:{rows:[], appl:[], own:[], ship:[], gm:[], zav:[]}, rows:{'Роботи':rows, 'Внесення':[], 'Урожай':[], 'Відвантаження':[], 'Рух зерна':[]}, fuel:{date:d, cells:[]}});
const W = (f, op, m, p, q) => ({'Дата':46000, 'Поле':f, 'Операція':op, 'Техніка':m, 'Працівник':p, 'Обсяг':q, 'Од.':'га', 'Джерело':'додаток'});
function vfs(extra){
  const V = {};
  const walk = d => { for(const n of fs.readdirSync(path.join(DATA, d))){ const p = d ? d+'/'+n : n; if(p.startsWith('.git')) continue; const st = fs.statSync(path.join(DATA, p)); if(st.isDirectory()) walk(p); else if(st.size < 30e6) V[p] = () => fs.readFileSync(path.join(DATA, p)); } };
  walk(''); V['bundle/bundle.json'] = () => '{"docs":{}}';
  Object.entries(extra).forEach(([p, o]) => { if(o===null) delete V[p]; else V[p] = () => JSON.stringify(o); });
  return V;
}
async function run(role, extra, fake, fn){
  const V = vfs(extra), puts = [];
  const br = await chromium.launch(); const ctx = await br.newContext({serviceWorkers:'block', timezoneId:'Europe/Kiev', viewport:{width:1200, height:900}});
  await ctx.addInitScript(([role, fake]) => { localStorage.setItem('dl_token', 't'); localStorage.setItem('dl_role', role); localStorage.setItem('dl_name', role==='a' ? 'Вова' : role==='k' ? 'Каріна' : 'Денис');
    const off = new Date(fake) - Date.now(), D0 = Date; class FD extends D0{ constructor(...a){ if(a.length) super(...a); else super(D0.now()+off); } static now(){ return D0.now()+off; } } window.Date = FD; }, [role, fake]);
  await ctx.route('**/*', async r => { const u = new URL(r.request().url());
    if(u.host==='app.test') return r.fulfill({body:fs.readFileSync(APP), contentType:'text/html'});
    const lib = Object.keys(LIB).find(k => u.pathname.endsWith(k)); if(lib) return r.fulfill({body:fs.readFileSync(LIB[lib]), contentType: lib.endsWith('.css') ? 'text/css' : 'application/javascript'});
    if(u.host==='api.github.com'){ const m = u.pathname.match(/\/contents\/?(.*)$/), p = m ? decodeURIComponent(m[1]) : '';
      if(r.request().method()==='PUT'){ const b = JSON.parse(r.request().postData()); const doc = JSON.parse(Buffer.from(b.content, 'base64').toString('utf8')); puts.push([p, doc]); V[p] = () => JSON.stringify(doc); return r.fulfill({body:'{"content":{}}', contentType:'application/json'}); }
      if(V[p]){ if((r.request().headers().accept || '').includes('raw')) return r.fulfill({body:V[p]()}); return r.fulfill({body:JSON.stringify({type:'file', path:p, sha:'x'}), contentType:'application/json'}); }
      const kids = Object.keys(V).filter(k => k.startsWith(p+'/')); if(kids.length){ const seen = new Map(); kids.forEach(k => { const rest = k.slice(p.length+1), n = rest.split('/')[0]; seen.set(n, rest.includes('/') ? 'dir' : 'file'); });
        return r.fulfill({body:JSON.stringify([...seen].map(([n, t]) => ({name:n, path:p+'/'+n, type:t, sha:'s-'+p+'/'+n}))), contentType:'application/json'}); }
      return r.fulfill({status:404, body:'{}'}); }
    return r.fulfill({body:''}); });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('https://app.test/'); await pg.waitForTimeout(500);
  if(role==='o'){ await pg.fill('#owner-gate input[autocomplete="name"]', 'Денис'); const pw = await pg.$$('#owner-gate input[type=password]'); for(const i of pw) await i.fill('testpassword123'); await pg.click('#owner-gate .btn.primary'); await pg.waitForTimeout(4000); await pg.screenshot({path:require('os').tmpdir()+'/shot.png'}); console.log('SYNC', await pg.evaluate(() => (document.querySelector('#sync')||{}).textContent + ' | ' + ((document.querySelector('#owner-gate')||{}).textContent||''))); }
  await pg.waitForFunction(() => document.querySelector('#sync') && /завантажено|Без зв/.test(document.querySelector('#sync').textContent), null, {timeout:60000});
  await fn(pg, puts); if(errs.length) console.log('  ПОМИЛКИ JS:', errs.slice(0, 5));
  await br.close(); return errs;
}
(async () => {
  let bad = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ')+t); if(!c) bad++; };
  await run('k', {}, '2026-12-12T15:00:00+02:00', async (pg) => {
    await pg.evaluate(() => { location.hash = 'day'; }); await pg.waitForTimeout(1200);
    ok(await pg.isVisible('#bar-box'), 'у «Дні» є блок «🛢 Бочка зимового ДП»');
    const dp0 = await pg.evaluate(() => (MODEL.stock.find(s => s.m==='ДП') || {}).bal), B0 = await pg.evaluate(() => ({...MODEL.barrel}));   // у реальних даних бочка вже може бути (05.12: 200 л)
    await pg.fill('#bar-in', '200'); await pg.fill('#bar-add', '10'); await pg.press('#bar-add', 'Tab');
    await pg.click('#add-bar'); await pg.waitForTimeout(200);
    await pg.fill('#bar-list input[aria-label="Техніка з бочки"]', 'Deutz великий'); await pg.press('#bar-list input[aria-label="Техніка з бочки"]', 'Tab');
    await pg.fill('#bar-list input[aria-label="Літрів з бочки"]', '60'); await pg.press('#bar-list input[aria-label="Літрів з бочки"]', 'Tab'); await pg.waitForTimeout(300);
    ok(new RegExp('У бочці: '+(B0.bal + 150)).test(await pg.textContent('#bar-calc')), 'до збереження: «У бочці: '+(B0.bal + 150)+' л» — '+await pg.textContent('#bar-calc'));
    const doc = await pg.evaluate(() => buildDayDoc()), C = doc.fuel.cells;
    ok(C.some(c => c[0]==='Бочка зимове ДП' && c[1]==='Залито ДП з баків' && c[2]===200) && C.some(c => c[1]==='Добавка' && c[2]===10), 'клітинки: залито 200, добавка 10');
    ok(C.some(c => c[0]==='ДП' && c[1]==='Deutz великий' && c[2]===60) && C.some(c => c[1]==='Видано з бочки' && c[2]===60), 'заправка з бочки: 60 л на Deutz великий + «Видано з бочки»');
    ok(await pg.evaluate(() => dayTotals().dp) >= 60, 'ДП за день враховує заправку з бочки');
    const r = await pg.evaluate(d => { DOCS['days/2026/2026-12-12.json'] = d; rebuild(); return {b:MODEL.barrel, dp:(MODEL.stock.find(s => s.m==='ДП') || {}).bal, f:MODEL.FP.fuel.filter(f => f.d.n===toSerial('2026-12-12') && f.m==='Deutz великий').map(f => f.l)}; }, doc);
    ok(r.b.in===B0.in + 200 && r.b.add===B0.add + 10 && r.b.out===B0.out + 60 && r.b.bal===B0.bal + 150, 'бочка: +200 + 10 − 60 = +150 л (було '+B0.bal+')');
    ok(r.f.join()==='60', 'Deutz великий: 60 л у журналі пального (на машину)');
    ok(dp0==null || Math.abs((dp0 - r.dp) - 200) < 0.01, 'баки ДП: −200 (лише залито в бочку, без подвійного списання) — було '+dp0+', стало '+r.dp);
    await pg.evaluate(() => { location.hash = 'fuel'; }); await pg.waitForTimeout(800);
    await pg.selectOption('#fuel-month', '202612'); await pg.waitForTimeout(500);
    const ft = await pg.textContent('#pane-fuel');
    const r05 = await pg.evaluate(() => [...document.querySelectorAll('#fuel-table tbody tr')].map(tr => tr.textContent).find(x => x.startsWith('05.12')) || '');
    ok(/4\.5/.test(r05) && /0\.5\s*л/.test(await pg.textContent('#fuel-table')) , '0,5 л паяльній лампі 05.12 видно як «0.5» (бензин «Різне» 4.5), не «1»: '+r05.slice(0, 80));
    ok(/В бочку з баків/.test(ft) && /З бочки на техніку/.test(ft) && new RegExp('Бочка зимове ДП — залишок\\s*'+(B0.bal + 150)).test(ft), '«Пальне»: колонки бочки й залишок '+(B0.bal + 150)+' л');
    await pg.evaluate(() => { location.hash = 'stock'; }); await pg.waitForTimeout(800);
    ok(new RegExp('Бочка зимове ДП\\s*'+(B0.bal + 150)).test(await pg.textContent('#stock-tiles')), '«Склад»: плитка «🛢 Бочка зимове ДП '+(B0.bal + 150)+' л»');
  });
  console.log(bad ? 'НЕ ПРОЙДЕНО: '+bad : 'УСЕ ПРОЙДЕНО'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(2); });
