// 🧰 💡 Звіти Вови з власної ініціативи (03.12f). Харнес — з upload-progress. Перевірка ролей, етап 2: нагадування «день не закрито», підтвердження гектарів керуючим.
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
const REP = {kind:'report', v:1, id:'r-20261203190000-ab12', date:'2026-12-03', at:'2026-12-03T19:00:00+02:00', by:'Керуючий (Володимир Зінько)', author:'Керуючий (Володимир Зінько)', field:null, text:'',
  photos:[], voice:[{k:0, path:'media/2026/r-x-v1.webm', mime:'audio/webm', dur:12, status:'done', text:'Підтягнув ремінь на ЗАВ. Почистив циклон.'}], videos:[]};
(async () => {
  let bad = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ')+t); if(!c) bad++; };
  // 1) Вова: «💡 Мій звіт» — голос + фото + текст → reports/2026/*.json і медіа
  await run('a', {}, '2026-12-03T18:30:00+02:00', async (pg, puts) => {
    await pg.evaluate(() => { location.hash = 'tasks'; }); await pg.waitForTimeout(2500);
    ok(/💡 Мій звіт/.test(await pg.textContent('#tsk-body')), 'у Вови є кнопка «💡 Мій звіт»');
    await pg.click('text=💡 Мій звіт'); await pg.waitForTimeout(800);
    ok(/🎙 Надиктувати/.test(await pg.textContent('#tsk-body')), 'форма: «🎙 Надиктувати», «📎 Фото / відео»');
    await pg.evaluate(() => { RPT.form.voice.push({blob:new Blob([new Uint8Array(3000)], {type:'audio/webm'}), url:'', dur:7, mime:'audio/webm', at:isoNow()}); renderTasks(); }); await pg.waitForTimeout(1200);
    await (await pg.$('#tsk-body input[type=file]')).setInputFiles(['/home/claude/tfix/plain.jpg']); await pg.waitForTimeout(1500);
    await pg.fill('#tsk-body input[placeholder="🚜 техніка"]', 'CASE 5088'); await pg.press('#tsk-body input[placeholder="🚜 техніка"]', 'Tab');
    await pg.fill('#tsk-body input[placeholder="✍ підпис"]', 'мотогодини 7372'); await pg.press('#tsk-body input[placeholder="✍ підпис"]', 'Tab');
    await pg.fill('#tsk-body textarea', 'Зробив додатково: прибрав на току');
    await pg.click('text=Відправити звіт'); await pg.waitForTimeout(5000);
    const r = (puts.find(x => /^reports\/2026\/r-.*\.json$/.test(x[0])) || [])[1] || {};
    ok(r.kind==='report' && r.text==='Зробив додатково: прибрав на току' && r.voice.length===1 && r.voice[0].status==='pending' && r.photos.length===1, 'звіт записано: текст, голос (pending), фото');
    ok(r.photos[0].machine==='CASE 5088' && r.photos[0].caption==='мотогодини 7372', 'підпис фото: техніка CASE 5088 + «мотогодини 7372»');
    ok(puts.some(x => /^media\/2026\/r-.*-1\.jpg$/.test(x[0])) && puts.some(x => /^media\/2026\/r-.*-v1\.webm$/.test(x[0])), 'фото й голос відправлено в media/');
    ok(!puts.some(x => /^scouts\//.test(x[0])), 'звіт не потрапив в огляди');
    await pg.waitForTimeout(1500); const t = await pg.textContent('#tsk-body');
    ok(/Мої звіти/.test(t) || /відправляється/.test(t) || /прибрав на току/.test(t), 'звіт видно у Вови');
  });
  // 2) власник: «Від Вови — нових 1», «👍 Прийнято» + коментар, «Зробити завданням»
  await run('o', {'ref/owner.enc.json':null, ['reports/2026/'+REP.id+'.json']:REP}, '2026-12-03T19:40:00+02:00', async (pg, puts) => {
    await pg.evaluate(() => { location.hash = 'tasks'; }); await pg.waitForTimeout(3000);
    let t = await pg.textContent('#tsk-body');
    ok(/💡 Від Вови — нових 1/.test(t) && /Підтягнув ремінь на ЗАВ/.test(t), 'власник бачить «Від Вови — нових 1» з текстом голосу');
    await pg.click('text=🧰 Зробити завданням'); await pg.waitForTimeout(1200);
    ok(/Підтягнув ремінь на ЗАВ\.\nПочистив циклон\./.test(await pg.inputValue('#tsk-body textarea')), '«Зробити завданням» → форма з пунктами з тексту звіту');
    await pg.click('text=Скасувати'); await pg.waitForTimeout(800);
    await pg.fill('#tsk-body input[placeholder^="коментар Вові"]', 'Молодець');
    await pg.click('text=👍 Прийнято'); await pg.waitForTimeout(3000);
    const r = (puts.filter(x => x[0]==='reports/2026/'+REP.id+'.json').slice(-1)[0] || [])[1] || {};
    ok(r.reply && r.reply.ok && r.reply.text==='Молодець', 'відповідь записано: 👍 + «Молодець»');
    t = await pg.textContent('#tsk-body'); ok(/Прийняті \(1\)/.test(t), 'звіт переходить у «Прийняті»');
  });
  // 3) Вова бачить відповідь
  await run('a', {['reports/2026/'+REP.id+'.json']:{...REP, reply:{at:'2026-12-03T19:45:00+02:00', by:'Денис', text:'Молодець', ok:true}}}, '2026-12-03T20:00:00+02:00', async (pg) => {
    await pg.evaluate(() => { location.hash = 'tasks'; }); await pg.waitForTimeout(3000);
    await pg.click('text=/Мої звіти/'); await pg.waitForTimeout(500);
    ok(/👍 Денис: Молодець/.test(await pg.textContent('#tsk-body')), 'Вова бачить «👍 Денис: Молодець»');
  });
  console.log(bad ? 'НЕ ПРОЙДЕНО: '+bad : 'УСЕ ПРОЙДЕНО'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(2); });
