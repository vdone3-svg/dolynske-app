// 🖼 Галерея для керуючого (03.12c): EXIF-дата й місце. Харнес — з upload-progress. Перевірка ролей, етап 2: нагадування «день не закрито», підтвердження гектарів керуючим.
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
const FIX = '/home/claude/tfix';   // old.jpg — EXIF 26.11 14:05 без GPS; gps.jpg — 03.12 10:00, GPS на полі 75; plain.jpg — без EXIF
(async () => {
  let bad = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ')+t); if(!c) bad++; };
  const newScout = async pg => { await pg.evaluate(() => { location.hash = 'scout'; }); await pg.waitForTimeout(500); await pg.click('#sc-new'); await pg.waitForTimeout(2500); return pg.textContent('#sc-form'); };
  GEO = {latitude:48.7120, longitude:33.6205, accuracy:6};
  await run('a', {}, '2026-12-03T15:30:00+02:00', async (pg, puts) => { const t = await newScout(pg);
    ok(/📍 Поле:\s*75/.test(t), 'Вова на полі 75 — поле за GPS');
    ok(/З галереї/.test(t), 'у Вови є кнопка «З галереї»');
    const gal = await pg.$('#sc-form input[type=file]:not([capture])');
    await gal.setInputFiles([FIX+'/old.jpg', FIX+'/gps.jpg', FIX+'/plain.jpg']); await pg.waitForTimeout(2500);
    const caps = await pg.$$eval('#sc-form figcaption', a => a.map(x => x.textContent));
    ok(/🖼 з галереї · ⚠ знято 26\.11 14:05 · без місця/.test(caps[0]), 'старе фото: ⚠ знято 26.11 14:05 · без місця — '+caps[0]);
    ok(/🖼 з галереї · знято 03\.12 10:00 · GPS: «75»/.test(caps[1]), 'фото з EXIF-GPS: знято 03.12 10:00 · GPS «75» — '+caps[1]);
    ok(/🖼 з галереї · знято \d\d\.\d\d \d\d:\d\d · без місця/.test(caps[2]), 'без EXIF: дата файла, без місця — '+caps[2]);
    await pg.fill('#sc-form input[placeholder="✍ підпис"]', 'кірка на сходах'); await pg.press('#sc-form input[placeholder="✍ підпис"]', 'Tab');
    await pg.click('#sc-save'); await pg.waitForTimeout(4000);
    const doc = (puts.find(x => /^scouts\//.test(x[0])) || [])[1] || {};
    const P = doc.photos || [];
    ok(P[0].caption==='кірка на сходах', 'підпис до фото огляду збережено');
    ok(P.length===3 && P.every(p => p.gal), 'у збереженому огляді 3 фото з позначкою gal');
    ok(P[0].taken==='2026-11-26T14:05' && P[0].taken_src==='exif' && P[0].lat==null && P[0].src==='gallery', 'фото 1: taken з EXIF, без координат (не підставлено GPS огляду)');
    ok(P[1].lat > 48.71 && P[1].src==='exif' && P[1].field==='75', 'фото 2: координати з EXIF, поле 75');
    ok(P[2].taken_src==='file' && P[2].lat==null, 'фото 3: дата з файла, без координат');
    ok(doc.field==='75' && doc.gps && doc.gps.lat, 'огляд — з GPS-точкою, поле 75');
    await pg.evaluate(() => { location.hash = 'scout'; }); await pg.waitForTimeout(1500);
    const card = await pg.textContent('#pane-scout');
    ok(/🖼 з галереї · ⚠ знято 26\.11 14:05 · без місця/.test(card), 'у картці огляду підпис фото з галереї');
    ok(/^03\.12/.test(await pg.evaluate(() => APP_VER)), 'APP_VER 03.12*');
  });
  // камера у Вови — як і було: GPS телефона/огляду, без позначки галереї
  await run('a', {}, '2026-12-03T15:30:00+02:00', async (pg, puts) => { await newScout(pg);
    const cam = await pg.$('#sc-form input[capture]'); await cam.setInputFiles([FIX+'/plain.jpg']); await pg.waitForTimeout(2500);
    await pg.click('#sc-save'); await pg.waitForTimeout(4000);
    const doc = (puts.find(x => /^scouts\//.test(x[0])) || [])[1] || {}; const p = (doc.photos || [])[0] || {};
    ok(!p.gal && p.lat > 48.7, 'камера: без gal, з GPS ('+p.src+')'); });
  console.log(bad ? 'НЕ ПРОЙДЕНО: '+bad : 'УСЕ ПРОЙДЕНО'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log("ERR", e.message); process.exit(2); });
