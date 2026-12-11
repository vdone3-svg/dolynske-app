// 🔓 Дозвіл Карині виправити закритий день на 30 хв (11.12c). Харнес — з work-task.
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
  const D = '2026-12-10', DP = 'days/2026/'+D+'.json', UP = 'unlock/2026/'+D+'.json';
  const DAYDOC = day(D, [W('75', 'Оранка', 'Deutz великий', 'Прунян В.', 10)]); DAYDOC.ui.rows = []; DAYDOC.ui.inputs = {};
  const go = async pg => { await pg.evaluate(d => { location.hash = 'day'; DAY = d; openDay(); renderDay(); }, D); await pg.waitForTimeout(1500); };
  // 1) власник: «Виправити день» → дозвіл Карині на 30 хв
  await run('o', {'ref/owner.enc.json':null, [DP]:DAYDOC}, '2026-12-11T15:30:00+02:00', async (pg, puts) => {
    await go(pg);
    ok(await pg.isVisible('#btn-reopen'), 'власник бачить «Виправити день»');
    await pg.click('#btn-reopen'); await pg.waitForTimeout(2000);
    const u = (puts.filter(x => x[0]===UP).slice(-1)[0] || [])[1] || {};
    const min = (Date.parse(u.until) - Date.parse(u.at))/6e4;
    ok(u.kind==='unlock' && u.for==='k' && Math.round(min)===30 && /Денис/.test(u.by), 'дозвіл записано: unlock/…, 30 хв, від '+u.by);
    ok((await pg.textContent('#btn-close'))==='Зберегти виправлення', 'у власника — режим виправлення');
  });
  const now = Date.parse('2026-12-11T15:30:00+02:00');
  const U = {kind:'unlock', date:D, for:'k', by:'Денис Котов', at:new Date(now - 5*6e4).toISOString(), until:new Date(now + 25*6e4).toISOString()};
  // 2) Карина з активним дозволом: виправляє й зберігає
  await run('k', {[DP]:DAYDOC, [UP]:U}, '2026-12-11T15:30:00+02:00', async (pg, puts) => {
    await go(pg);
    ok(await pg.isVisible('#btn-reopen'), 'Карина бачить «Виправити день» (є дозвіл)');
    ok(/Власник дозволив виправити цей день до/.test(await pg.textContent('#closesum')), 'підказка «🔓 Власник дозволив… до HH:MM»');
    await pg.click('#btn-reopen'); await pg.waitForTimeout(800);
    ok((await pg.textContent('#btn-close'))==='Зберегти виправлення', 'Карина в режимі виправлення');
    await pg.fill('#zav-dp', '500'); await pg.press('#zav-dp', 'Tab');
    await pg.click('#btn-close'); await pg.waitForTimeout(500);
    ok(!(await pg.isDisabled('#dlg-ok')), 'перевірка дня дозволяє зберегти');
    await pg.click('#dlg-ok'); await pg.waitForTimeout(3000);
    const d = (puts.filter(x => x[0]===DP).slice(-1)[0] || [])[1] || {}, u = (puts.filter(x => x[0]===UP).slice(-1)[0] || [])[1] || {};
    ok(d.fuel && d.fuel.cells.some(c => c[1]==='Завоз ДП' && c[2]===500), 'виправлення збережено: завоз ДП 500 л');
    ok((d.fixes || [])[0] && /Обліков|Каріна/.test(d.fixes[0].by) && d.fixes[0].grant_by==='Денис Котов', 'у дні записано: хто виправив і з чийого дозволу');
    ok(u.used && /Обліков|Каріна/.test(u.used_by || ''), 'дозвіл позначено використаним');
    ok(!(await pg.isVisible('#btn-reopen')), 'після збереження — знову закрито, кнопки немає');
  });
  // 3) Карина: дозвіл минув / немає дозволу
  await run('k', {[DP]:DAYDOC, [UP]:{...U, until:new Date(now - 6e4).toISOString()}}, '2026-12-11T15:30:00+02:00', async pg => {
    await go(pg); ok(!(await pg.isVisible('#btn-reopen')), 'дозвіл минув — кнопки немає');
  });
  await run('k', {[DP]:DAYDOC}, '2026-12-11T15:30:00+02:00', async pg => {
    await go(pg); ok(!(await pg.isVisible('#btn-reopen')) && /лише через власника/.test(await pg.textContent('#closesum')), 'без дозволу — «лише через власника»');
  });
  console.log(bad ? 'НЕ ПРОЙДЕНО: '+bad : 'УСЕ ПРОЙДЕНО'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(2); });
