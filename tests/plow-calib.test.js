// 🎯 «Вікна оранки»: калібрування фактом (03.12b). geo/weather.json + plow_calib з tools/plowcal.py (CALIB=/tmp/calib.json).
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
  const W = JSON.parse(fs.readFileSync(path.join(DATA, 'geo/weather.json'), 'utf8'));
  W.plow_calib = JSON.parse(fs.readFileSync(process.env.CALIB || '/tmp/calib.json', 'utf8'));
  for(const [vw, vh, shot] of [[1200, 900, '/tmp/plow-calib.png'], [390, 844, '/tmp/plow-calib-m.png']]){
    await run('o', {'ref/owner.enc.json':null, 'geo/weather.json':W}, '2026-12-03T17:30+02:00', async pg => {
      await pg.setViewportSize({width:vw, height:vh});
      await pg.evaluate(() => ensureFwx());
      const r = await pg.evaluate(() => { const a = plowBlock('Кабаняче'), b = plowBlock('Ферма'), m = plowBlock('Молоківка 47'), c = plowCalibBlock(); c.open = true; c.id = 'pc-test'; document.body.prepend(c);
        return [a.textContent, b.textContent, m.textContent, c.textContent]; });
      ok(/🎯 Факт: ✓ зорали 27\.11 19 га при 98 % НВ \(поріг 95\) — модель суворіша/.test(r[0]), vw+'px: Кабаняче — факт 27.11, модель суворіша');
      ok(/✗ не вийшло 28\.11 при 96 % НВ \(поріг 95\) — збіг; в обліку 8 га — перевірити/.test(r[1]), 'Ферма — не вийшло 28.11, прапорець обліку');
      ok(/🎯 Факт: ✓ зорали/.test(r[2]), 'Молоківка 47 — факти зі старої назви «Малаківка (до розділу)»');
      ok(/1 раз модель суворіша, 0 — м’якша/.test(r[3]) && /загальний поріг не зсуваємо/.test(r[3]) && /не вийшло/.test(r[3]), 'зведення: 1 суворіша, 0 м’якша, поріг не зсуваємо');
      ok(/^\d\d\.\d\d/.test(await pg.evaluate(() => APP_VER)), 'APP_VER');
      await (await pg.$('#pc-test')).screenshot({path:shot});
    });
  }
  await run('a', {'geo/weather.json':W}, '2026-12-03T17:30+02:00', async pg => {
    await pg.evaluate(() => ensureFwx()); const r = await pg.evaluate(() => [plowBlock('Кабаняче').textContent, plowCalibBlock()]);
    ok(!/🎯/.test(r[0]) && r[1]===null, 'Вова калібрування не бачить');
  });
  const W0 = JSON.parse(fs.readFileSync(path.join(DATA, 'geo/weather.json'), 'utf8')); delete W0.plow_calib;
  await run('o', {'ref/owner.enc.json':null, 'geo/weather.json':W0}, '2026-12-03T17:30+02:00', async pg => {
    await pg.evaluate(() => ensureFwx()); const r = await pg.evaluate(() => [!!plowBlock('Кабаняче'), plowCalibBlock()]);
    ok(r[0] && r[1]===null, 'без plow_calib у weather.json — без помилок');
  });
  console.log(bad ? '✗ ПОМИЛОК: '+bad : '✓ усе гаразд'); process.exit(bad ? 1 : 0);
})();
