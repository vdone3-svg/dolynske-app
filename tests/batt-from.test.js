// 🔋 АКБ: поле «Знято з техніки» і місцевий час журналу (12.12a). Харнес — з batt-vova.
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
(async () => {
  let bad = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ')+t); if(!c) bad++; };
  const reg = {batteries:[{id:'АКБ-06', type:'145 482K', brand:'TECHNOTORG', capacity:145, cca:900, note:'', status:'storage_ok', location:'склад', _installed:null},
    {id:'АКБ-07', type:'645 20', brand:'TECHNOTORG', capacity:145, cca:900, note:'', status:'on_tech', location:'CASE 5088', _installed:'2026-10-01'}], log:[]};
  await run('a', {'base/batteries.json':reg}, '2026-12-12T10:00:00+02:00', async (pg, puts) => {
    await pg.evaluate(() => { location.hash = 'batt'; }); await pg.waitForTimeout(1500);
    const mach = await pg.evaluate(() => REF.mach.map(m => m.n));
    const M = mach.find(n => /Deutz/.test(n)) || mach[0];
    // 1. редагування АКБ на складі — є поле, зберігається
    await pg.evaluate(() => showBattForm(battById('АКБ-06'))); await pg.waitForTimeout(300);
    ok(/Знято з техніки/.test(await pg.textContent('.overlay')), 'у редагуванні АКБ на складі є «Знято з техніки»');
    await pg.evaluate(M => { const s = [...document.querySelectorAll('.overlay select')].find(s => [...s.options].some(o => o.text==='— не вказано —')); s.value = M; }, M);
    await pg.evaluate(() => [...document.querySelectorAll('.overlay button')].find(b => /Зберегти/.test(b.textContent)).click()); await pg.waitForTimeout(1200);
    let d = (puts.filter(x => x[0]==='base/batteries.json').slice(-1)[0] || [])[1] || {};
    const b6 = (d.batteries||[]).find(b => b.id==='АКБ-06');
    ok(b6.from_tech===M && b6._installed==null, 'from_tech збережено: '+M+', дата установки не з’явилась');
    await pg.evaluate(() => { const c = document.querySelector('#batt-tabs .chip[data-bt="reg"]'); if(c) c.click(); }); await pg.waitForTimeout(400);
    ok(new RegExp('знято з '+M).test(await pg.textContent('#batt-reg')), 'у реєстрі «склад · знято з …»');
    // 2. на техніці — поля немає
    await pg.evaluate(() => showBattForm(battById('АКБ-07'))); await pg.waitForTimeout(300);
    ok(!/Знято з техніки/.test(await pg.textContent('.overlay')), 'для АКБ на техніці поля немає');
    await pg.evaluate(() => document.querySelector('.overlay').remove());
    // 3. новий АКБ на склад з технікою + місцевий час
    await pg.evaluate(() => showBattForm(null)); await pg.waitForTimeout(300);
    ok(/Знято з техніки/.test(await pg.textContent('.overlay')), 'у новому АКБ (склад) є «Знято з техніки»');
    await pg.evaluate(M => { const s = [...document.querySelectorAll('.overlay select')].find(s => [...s.options].some(o => o.text==='— не вказано —')); s.value = M; }, M);
    await pg.evaluate(() => [...document.querySelectorAll('.overlay button')].find(b => /Зберегти/.test(b.textContent)).click()); await pg.waitForTimeout(1200);
    d = (puts.filter(x => x[0]==='base/batteries.json').slice(-1)[0] || [])[1] || {};
    const nb = (d.batteries||[]).find(b => b.id==='АКБ-08') || {};
    ok(nb.from_tech===M && nb.location==='склад', 'новий АКБ-08: склад, знято з '+nb.from_tech);
    const l = (d.log||[]).slice(-1)[0] || {};
    ok(l.ts==='2026-12-12T10:00', 'час у журналі — київський: '+l.ts);
  });
  console.log(bad ? 'НЕ ПРОЙДЕНО: '+bad : 'УСЕ ПРОЙДЕНО'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(2); });
