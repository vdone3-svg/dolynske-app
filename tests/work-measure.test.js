// 🧰 📏 Пункт-таблиця по техніці (03.12h). Харнес — з upload-progress. Перевірка ролей, етап 2: нагадування «день не закрито», підтвердження гектарів керуючим.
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
const T0 = JSON.parse(fs.readFileSync(path.join(DATA, 'tasks/m-20261205-subota.json'), 'utf8'));
const TASK = {...T0, status:'open', sent:'2026-12-03T20:10+02:00', checklist:T0.checklist.map(c => c.k==='xmx7uesqx' ? {...c, t:'Замір палива в баках', table:'fuel', unit:'см'} : c)};
(async () => {
  let bad = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ')+t); if(!c) bad++; };
  const P = 'tasks/m-20261205-subota.json', last = puts => (puts.filter(x => x[0]===P).slice(-1)[0] || [])[1] || {};
  await run('a', {[P]:TASK}, '2026-12-05T10:00:00+02:00', async (pg, puts) => {
    await pg.evaluate(() => { location.hash = 'tasks'; }); await pg.waitForTimeout(3000);
    const t = await pg.textContent('#tsk-body');
    ok(/📏 Заповнено 0 з 17 \(см\)/.test(t), 'таблиця: 17 машин з паливом, см — '+(t.match(/📏 Заповнено[^—]*/) || [''])[0]);
    ok(/Deutz великий/.test(t) && /CASE 5088/.test(t) && /Т-150/.test(t) && !/Пила, косарка/.test(t) && !/ЗАВ-50/.test(t), 'у списку техніка з паливом, без інструменту й ЗАВ');
    await pg.fill('input[aria-label="Deutz великий, см"]', '35'); await pg.press('input[aria-label="Deutz великий, см"]', 'Tab'); await pg.waitForTimeout(2500);
    await pg.fill('input[aria-label="CASE 5088, см"]', '20,5'.replace(',', '.')); await pg.press('input[aria-label="CASE 5088, см"]', 'Tab'); await pg.waitForTimeout(2500);
    const v = ((last(puts).progress || {}).xmx7uesqx || {}).values || {};
    ok(v['Deutz великий']===35 && v['CASE 5088']===20.5, 'значення збережено: '+JSON.stringify(v));
    ok(/📏 Заповнено 2 з 17/.test(await pg.textContent('#tsk-body')), 'лічильник: 2 з 17');
    await pg.screenshot({path:'/home/claude/guide/measure.png'});
  });
  await run('o', {'ref/owner.enc.json':null, [P]:{...TASK, progress:{xmx7uesqx:{values:{'Deutz великий':35, 'CASE 5088':20.5}}}}}, '2026-12-05T12:00:00+02:00', async (pg) => {
    await pg.evaluate(() => { location.hash = 'tasks'; }); await pg.waitForTimeout(3000);
    const t = await pg.textContent('#tsk-body');
    console.log('   ', (t.match(/📏[^]{0,200}/) || [''])[0]); ok(/📏 Заповнено 2 з 17/.test(t) && /Deutz великий\s*35/.test(t) && /CASE 5088\s*20,5/.test(t) && !/Т-150\s*см/.test(t), 'власник бачить заповнені значення (лише заповнені рядки)');
  });
  await run('o', {'ref/owner.enc.json':null}, '2026-12-03T20:00:00+02:00', async (pg, puts) => {
    await pg.evaluate(() => { location.hash = 'tasks'; }); await pg.waitForTimeout(2500);
    await pg.click('text=🧰 Завдання Вові'); await pg.waitForTimeout(1000);
    await pg.fill('#tsk-body textarea', 'Загнати техніку\n📏 Замір пального в баках (см)'); await pg.click('text=📤 Відправити Вові'); await pg.waitForTimeout(3000);
    const t = (puts.filter(x => /^tasks\/w-/.test(x[0])).slice(-1)[0] || [])[1] || {};
    ok(t.checklist && t.checklist[1].table==='fuel' && t.checklist[1].unit==='см' && t.checklist[1].t==='Замір пального в баках (см)', 'форма: рядок з 📏 → пункт-таблиця (см)');
  });
  console.log(bad ? 'НЕ ПРОЙДЕНО: '+bad : 'УСЕ ПРОЙДЕНО'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(2); });
