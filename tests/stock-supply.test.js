// 📦 Постачання ЗЗР, добрив, насіння (11.12): Карина і власник; новий матеріал, фото накладної, ціна — лише власник. Харнес — з work-task.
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
  const ev = puts => (puts.filter(x => /^events\/2026\//.test(x[0]) && x[1].what==='постачання').slice(-1)[0] || [])[1] || {};
  let saved = null;
  // 1) Карина: постачання з новим препаратом і фото, без ціни
  await run('k', {}, '2026-12-11T15:00:00+02:00', async (pg, puts) => {
    await pg.evaluate(() => { location.hash = 'stock'; }); await pg.waitForTimeout(1500);
    ok(await pg.isVisible('#sup-card'), 'Карина бачить «📦 Постачання»');
    await pg.click('#sup-body >> text=+ Нове постачання'); await pg.waitForTimeout(500);
    ok(await pg.inputValue('#sup-body input[type=date]')==='2026-12-11', 'дата за замовчуванням — сьогодні');
    ok(!(await pg.$('#sup-body label:has-text("Ціна")')), 'у Карини немає поля ціни');
    await pg.fill('#sup-body input[type=date]', '2026-12-09'); await pg.dispatchEvent('#sup-body input[type=date]', 'change');
    await pg.fill('#sup-body input[list=dl-sup]', 'Агрохімтех'); await pg.fill('#sup-body .line input:not([type])>>nth=1', 'АХТ-123');
    let ms = await pg.$$('#sup-body input[list=dl-supm]'); await ms[0].fill('Вимпел 2'); await ms[0].dispatchEvent('change'); await pg.waitForTimeout(300);
    await pg.fill('#sup-body input[type=number]>>nth=0', '20');
    await pg.click('#sup-body >> text=+ Рядок'); await pg.waitForTimeout(300);
    ms = await pg.$$('#sup-body input[list=dl-supm]'); await ms[1].fill('Тестовий гербіцид X'); await ms[1].dispatchEvent('change'); await pg.waitForTimeout(300);
    ok(/новий матеріал/.test(await pg.textContent('#sup-body')), 'новий препарат позначено «новий матеріал»');
    await pg.fill('#sup-body input[type=number]>>nth=1', '10');
    await (await pg.$('#sup-body input[type=file]')).setInputFiles(['/home/claude/tfix/plain.jpg']); await pg.waitForTimeout(1500);
    ok(/Фото накладної \(1\)/.test(await pg.textContent('#sup-body')), 'фото накладної додано');
    await pg.click('text=Провести постачання'); await pg.waitForTimeout(3500);
    const e = ev(puts); saved = e; const sk = (e.rows || {})['Склад'] || [], nm = (e.rows || {})['Д_Матеріали'] || [];
    ok(puts.some(x => /^media\/2026\/sup-20261209-.*-1\.jpg$/.test(x[0])), 'фото накладної → media/2026/sup-…');
    ok(sk.length===2 && sk.every(r => r['Тип руху']==='Прихід' && r['Постачальник / контрагент']==='Агрохімтех' && r['№ накладної']==='АХТ-123' && /sup-/.test(r['Фото накладної'])), 'два рядки «Прихід» з постачальником, № і фото');
    ok(sk.every(r => r['Ціна за од., грн (етап 2)']==null), 'ціни від Карини немає');
    ok(nm.length===1 && nm[0]['Матеріал']==='Тестовий гербіцид X' && nm[0]['Категорія']==='ЗЗР' && nm[0]['Одиниця']==='л', 'новий матеріал додано в довідник (ЗЗР, л)');
    await pg.selectOption('#st-cat', 'ЗЗР'); await pg.waitForTimeout(500);
    const row = await pg.evaluate(() => [...document.querySelectorAll('#st-table tbody tr')].map(t => t.textContent).find(t => /Тестовий гербіцид X/.test(t)) || '');
    ok(/10([.,]0)?\s*л/.test(row) && /від 1-го постачання/.test(row), 'на складі: «Тестовий гербіцид X» 10 л, від 1-го постачання — '+row);
    ok(/Останні постачання/.test(await pg.textContent('#sup-body')), 'список «Останні постачання»');
  });
  // 2) власник: ціна й сума
  await run('o', {'ref/owner.enc.json':null, 'events/2026/2026-12-11T13-00-00-000Z-test.json':saved}, '2026-12-11T16:00:00+02:00', async (pg, puts) => {
    await pg.evaluate(() => { location.hash = 'stock'; }); await pg.waitForTimeout(1500);
    await pg.click('#sup-body summary'); await pg.waitForTimeout(300);
    ok(/Агрохімтех/.test(await pg.textContent('#sup-body')) && /Тестовий гербіцид X/.test(await pg.textContent('#sup-body')), 'власник бачить постачання Карини');
    await pg.click('#sup-body >> text=+ Нове постачання'); await pg.waitForTimeout(500);
    ok(!!(await pg.$('#sup-body label:has-text("Ціна")')), 'у власника є поле ціни');
    const ms = await pg.$$('#sup-body input[list=dl-supm]'); await ms[0].fill('Тестовий гербіцид X'); await ms[0].dispatchEvent('change'); await pg.waitForTimeout(300);
    ok(!/новий матеріал/.test(await pg.textContent('#sup-body')), 'доданий Кариною препарат уже в довіднику');
    await pg.fill('#sup-body input[type=number]>>nth=0', '5'); await pg.fill('#sup-body input[type=number]>>nth=1', '420'); await pg.waitForTimeout(300);
    { const tx = await pg.textContent('#sup-body'); ok(/Разом: 2\D?100/.test(tx), 'сума 5 × 420 = 2 100 грн — '+(tx.match(/Разом[^П]*/)||[''])[0]+' | '+tx.slice(0,400)); }
    await pg.click('text=Провести постачання'); await pg.waitForTimeout(3000);
    const e = ev(puts); ok(((e.rows || {})['Склад'] || [])[0]['Ціна за од., грн (етап 2)']===420 && !(e.rows || {})['Д_Матеріали'], 'ціна 420 записана, без дубля в довіднику');
    await pg.screenshot({path:'/home/claude/guide/supply-o.png', fullPage:true});
  });
  console.log(bad ? 'НЕ ПРОЙДЕНО: '+bad : 'УСЕ ПРОЙДЕНО'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(2); });
