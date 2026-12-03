// 🧰 Господарські завдання (03.12d): галочка «Зроблено» + фото/відео по пунктах. Харнес — з upload-progress. Перевірка ролей, етап 2: нагадування «день не закрито», підтвердження гектарів керуючим.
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
const TASK = JSON.parse(fs.readFileSync('/home/claude/wk/task.json', 'utf8'));
(async () => {
  let bad = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ')+t); if(!c) bad++; };
  const P = 'tasks/m-20261205-subota.json', last = puts => (puts.filter(x => x[0]===P).slice(-1)[0] || [])[1] || {};
  // 1) власник: чернетка → «Відправити Вові»
  await run('o', {'ref/owner.enc.json':null, [P]:TASK}, '2026-12-03T19:40:00+02:00', async (pg, puts) => {
    await pg.evaluate(() => { location.hash = 'tasks'; }); await pg.waitForTimeout(2500);
    const t = await pg.textContent('#tsk-body');
    ok(/Субота 05\.12: роботи перед простоєм/.test(t) && /7 пунктів/.test(t) && /Обзаренко/.test(t), 'власник бачить чернетку: 7 пунктів');
    await pg.click('text=📤 Відправити Вові'); await pg.waitForTimeout(2500);
    ok(last(puts).status==='open' && last(puts).sent, 'відправлено: status open');
  });
  // 2) Вова: галочки, фото, відео, коментар
  const OPEN = {...TASK, status:'open', sent:'2026-12-03T19:41+02:00'};
  await run('a', {[P]:OPEN}, '2026-12-05T10:00:00+02:00', async (pg, puts) => {
    await pg.evaluate(() => { location.hash = 'tasks'; }); await pg.waitForTimeout(2500);
    let t = await pg.textContent('#tsk-body');
    ok(/Зроблено 0 з 7/.test(t) && (await pg.$$('#tsk-body button:has-text("☐ Зроблено")')).length===7, 'Вова: 7 пунктів, у кожного «☐ Зроблено»');
    ok(!/Завдання з’являються лише тоді/.test(t), 'без підказки про польові завдання');
    const ins = await pg.$$('#tsk-body input[type=file]');
    await ins[0].setInputFiles(['/home/claude/tfix/plain.jpg']); await pg.waitForTimeout(3000);
    ok(puts.some(x => /^media\/2026\/task-m-20261205-subota-roof-.*\.jpg$/.test(x[0])), 'фото до пункту 1 відправлено в media/');
    ok(((last(puts).progress || {}).roof || {}).media.length===1, 'фото записано в progress.roof.media');
    await pg.fill('#tsk-body input[placeholder="🚜 техніка"]', 'Deutz X720'); await pg.press('#tsk-body input[placeholder="🚜 техніка"]', 'Tab'); await pg.waitForTimeout(2500);
    ok((((last(puts).progress || {}).roof || {}).media || [])[0].machine==='Deutz X720', 'підпис під фото пункту: техніка Deutz X720');
    const ins2 = await pg.$$('#tsk-body input[type=file]');
    await ins2[1].setInputFiles([{name:'v.mp4', mimeType:'video/mp4', buffer:Buffer.alloc(4*1048576, 1)}]); await pg.waitForTimeout(4000);
    const v = (((last(puts).progress || {}).akb || {}).media || [])[0] || {};
    ok(v.kind==='video' && v.parts.length===2, 'відео 4 МБ → 2 частини, записано в progress.akb');
    await pg.fill('#tsk-body input[placeholder^="коментар"]', 'миші — 12 таблеток'); await pg.press('#tsk-body input[placeholder^="коментар"]', 'Tab'); await pg.waitForTimeout(2500);
    ok(((last(puts).progress || {}).roof || {}).comment==='миші — 12 таблеток', 'коментар збережено');
    for(let i = 0; i < 7; i++){ const b = await pg.$('#tsk-body button:has-text("☐ Зроблено")'); await b.click(); await pg.waitForTimeout(1800); }
    const d = last(puts);
    ok(d.status==='done' && d.closed && Object.values(d.progress).filter(x => x.done).length===7, 'усі 7 позначено → status done');
    ok(d.progress.roof.by && /Зінько|Керуючий|Вова/.test(d.progress.roof.by), 'позначено ким: '+d.progress.roof.by);
    ok(d.progress.roof.media.length===1 && d.progress.roof.comment, 'фото й коментар не загубились після галочки');
    t = await pg.textContent('#tsk-body'); ok(/Усе зроблено/.test(t), 'Вова бачить «✅ Усе зроблено»');
    await pg.screenshot({path:'/home/claude/guide/work-a.png', fullPage:false});
  });
  console.log(bad ? 'НЕ ПРОЙДЕНО: '+bad : 'УСЕ ПРОЙДЕНО'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(2); });
