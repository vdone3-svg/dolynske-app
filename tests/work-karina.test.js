// 🧰 Завдання й «💡 Мій звіт» для Карини (11.12). Харнес — з work-task.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
let GEO = null; const fs = require('fs'), path = require('path');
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
  const br = await chromium.launch(); const ctx = await br.newContext({serviceWorkers:'block', timezoneId:'Europe/Kiev', viewport:{width:390, height:844}, isMobile:true, hasTouch:true, ...(GEO ? {geolocation:GEO, permissions:['geolocation']} : {})});
  await ctx.addInitScript(([role, fake]) => { localStorage.setItem('dl_token', 't'); localStorage.setItem('dl_role', role); localStorage.setItem('dl_name', role==='a' ? 'Вова' : role==='k' ? 'Каріна' : 'Денис');
    const off = new Date(fake) - Date.now(), D0 = Date; class FD extends D0{ constructor(...a){ if(a.length) super(...a); else super(D0.now()+off); } static now(){ return D0.now()+off; } } window.Date = FD; }, [role, fake]);
  await ctx.route('**/*', async r => { const u = new URL(r.request().url());
    if(u.host==='app.test') return r.fulfill({body:fs.readFileSync(APP), contentType:'text/html'});
    const lib = Object.keys(LIB).find(k => u.pathname.endsWith(k)); if(lib) return r.fulfill({body:fs.readFileSync(LIB[lib]), contentType: lib.endsWith('.css') ? 'text/css' : 'application/javascript'});
    if(u.host==='api.github.com'){ const m = u.pathname.match(/\/contents\/?(.*)$/), p = m ? decodeURIComponent(m[1]) : '';
      if(r.request().method()==='PUT'){ const b = JSON.parse(r.request().postData()); const raw = Buffer.from(b.content, 'base64'); let doc; try{ doc = JSON.parse(raw.toString('utf8')); }catch(e){ doc = {bin:raw.length}; } puts.push([p, doc]); V[p] = () => doc.bin!=null ? raw : JSON.stringify(doc); return r.fulfill({body:'{"content":{}}', contentType:'application/json'}); }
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
// 🧰 Завдання й «💡 Мій звіт» для Карини (11.12): власник ставить завдання Карині, вона відмічає; Вова його не бачить; звіти — кожен свої.
(async () => {
  let bad = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ')+t); if(!c) bad++; };
  const K = 'tasks/w-20261212-kar1.json', last = (puts, p) => (puts.filter(x => x[0]===p).slice(-1)[0] || [])[1] || {};
  const TK = {kind:'task', v:1, type:'work', id:'w-20261212-kar1', key:'work', to:'k', status:'open', created:'2026-12-11T12:00:00+02:00', sent:'2026-12-11T12:00:00+02:00', by:'власник', farm:'dolynske', field:null, season:null, level:'warn',
    title:'Склад: перерахунок', note:'', checklist:[{k:'p1', t:'Перерахувати ЗЗР на складі', how:''}, {k:'p2', t:'Звірити пальне в ДП1', how:''}], branches:[], due:'2026-12-12', point:null, trigger:null, progress:{}, history:[]};
  const RK = {kind:'report', v:1, id:'r-20261211100000-kk11', date:'2026-12-11', at:'2026-12-11T10:00:00+02:00', by:'Обліковець (Каріна Козлова)', author:'Обліковець (Каріна Козлова)', role:'k', field:null, text:'Привезли 2 т селітри', photos:[], voice:[], videos:[]};
  // 1) власник: форма «Кому: Карині» → to:'k'
  await run('o', {'ref/owner.enc.json':null}, '2026-12-11T14:00:00+02:00', async (pg, puts) => {
    await pg.evaluate(() => { location.hash = 'tasks'; }); await pg.waitForTimeout(2500);
    await pg.click('text=🧰 Завдання Карині'); await pg.waitForTimeout(1200);
    ok(/🧰 Завдання Карині/.test(await pg.textContent('#tsk-body')), 'форма відкрита для Карини');
    await pg.fill('#tsk-body textarea', 'Перерахувати ЗЗР\nЗвірити пальне');
    await pg.click('text=📤 Відправити Карині'); await pg.waitForTimeout(3000);
    const t = (puts.filter(x => /^tasks\/w-20261212-/.test(x[0])).slice(-1)[0] || [])[1] || {};
    ok(t.to==='k' && t.status==='open' && t.checklist.length===2, 'завдання записано з to:k, open, 2 пункти');
    ok(/кому: Карина/.test(await pg.textContent('#tsk-body')), 'власник бачить «кому: Карина»');
  });
  // 2) Карина: вкладка «Завдання», галочки → done; «💡 Мій звіт» з role:k
  await run('k', {[K]:TK}, '2026-12-11T15:00:00+02:00', async (pg, puts) => {
    ok(await pg.$('nav [href="#tasks"], [data-tab="tasks"], a[href="#tasks"]') !== null || /Завдання/.test(await pg.textContent('body')), 'у Карини є вкладка «Завдання»');
    await pg.evaluate(() => { location.hash = 'tasks'; }); await pg.waitForTimeout(2500);
    let t = await pg.textContent('#tsk-body');
    ok(/Склад: перерахунок/.test(t) && /Зроблено 0 з 2/.test(t), 'Карина бачить своє завдання: 0 з 2');
    ok(/🧰 Мої завдання/.test(await pg.textContent('#tsk-h')), 'заголовок «🧰 Мої завдання»');
    for(let i = 0; i < 2; i++){ const b = await pg.$('#tsk-body button:has-text("☐ Зроблено")'); await b.click(); await pg.waitForTimeout(1800); }
    const d = last(puts, K); ok(d.status==='done' && /Обліков|Каріна/.test(d.progress.p1.by || ''), 'усі пункти → done, ким: '+(d.progress && d.progress.p1.by));
    await pg.click('text=💡 Мій звіт'); await pg.waitForTimeout(800);
    await pg.fill('#tsk-body textarea', 'Привезли селітру'); await pg.click('text=Відправити звіт'); await pg.waitForTimeout(4000);
    const r = (puts.find(x => /^reports\/2026\/r-.*\.json$/.test(x[0])) || [])[1] || {};
    ok(r.role==='k' && r.text==='Привезли селітру', 'звіт Карини записано з role:k');
    ok(await pg.$('#push-card:not([hidden])') !== null, 'у Карини є картка «🔔 Сповіщення»');
  });
  // 3) Вова не бачить завдання й звіту Карини
  await run('a', {[K]:TK, ['reports/2026/'+RK.id+'.json']:RK}, '2026-12-11T15:00:00+02:00', async (pg) => {
    await pg.evaluate(() => { location.hash = 'tasks'; }); await pg.waitForTimeout(2500);
    const t = await pg.textContent('#tsk-body');
    ok(!/Склад: перерахунок/.test(t) && !/селітри/.test(t), 'Вова не бачить завдання й звіту Карини');
  });
  // 4) власник: «Від Карини», відповідь → коментар «Карині»
  await run('o', {'ref/owner.enc.json':null, ['reports/2026/'+RK.id+'.json']:RK}, '2026-12-11T16:00:00+02:00', async (pg, puts) => {
    await pg.evaluate(() => { location.hash = 'tasks'; }); await pg.waitForTimeout(3000);
    ok(/💡 Від Карини — нових 1/.test(await pg.textContent('#tsk-body')), 'власник бачить «💡 Від Карини — нових 1»');
    ok(await pg.$('#tsk-body input[placeholder^="коментар Карині"]') !== null, 'поле «коментар Карині»');
    await pg.click('text=🧰 Зробити завданням'); await pg.waitForTimeout(1000);
    ok(/🧰 Завдання Карині/.test(await pg.textContent('#tsk-body')), '«Зробити завданням» → форма для Карини');
  });
  console.log(bad ? 'НЕ ПРОЙДЕНО: '+bad : 'УСЕ ПРОЙДЕНО'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(2); });
