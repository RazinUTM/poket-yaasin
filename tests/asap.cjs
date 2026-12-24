/* Ujian asap (smoke test) Usrati dengan Playwright.
     node tests/asap.cjs            # lebar telefon 390 px, mod cerah + gelap, luar talian
     node tests/asap.cjs --gambar   # simpan tangkapan skrin dalam tests/gambar/
   Perlu: npm i -D playwright && npx playwright install chromium (sekali sahaja).
   Pelayan statik dimulakan sendiri pada port rawak untuk folder docs/. */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const DOCS = path.join(__dirname, '..', 'docs');
const GAMBAR = process.argv.includes('--gambar') ? path.join(__dirname, 'gambar') : null;
const JENIS = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain'};

function pelayan() {
  return new Promise(ok => {
    const s = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(DOCS, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
      if (!f.startsWith(DOCS) || !fs.existsSync(f)) { res.writeHead(404); return res.end('404'); }
      res.writeHead(200, {'Content-Type': JENIS[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(res);
    }).listen(0, '127.0.0.1', () => ok(s));
  });
}

/* Audio qari tiruan: fail WAV senyap 1 saat (pelayan EveryAyah/quran.com tidak dapat dicapai dari persekitaran ujian). */
function wavTiruan(saat) {
  const kadar = 8000, n = kadar * saat, b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(kadar, 24); b.writeUInt32LE(kadar, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); return b;
}
const audioTiruan = ctx => ctx.route(/everyayah\.com|verses\.quran\.com|audio\.qurancdn\.com/, r => r.fulfill({body: wavTiruan(1), headers: {'Content-Type': 'audio/wav', 'Access-Control-Allow-Origin': '*'}}));

/* API waktu solat tidak dapat dicapai dari persekitaran ujian: jawapan tiruan dengan waktu tetap (bentuk sama seperti api.waktusolat.app/v2). */
const pad = n => String(n).padStart(2, '0');
const ZON_WLY01 = 'Kuala Lumpur, Putrajaya';   // kandungan/zon-solat.yaml
function bulanTiruan(zon, y, m) {
  const hari = new Date(Date.UTC(y, m, 0)).getUTCDate(), ts = (d, j, mn) => Math.floor(Date.UTC(y, m - 1, d, j - 8, mn) / 1000);
  const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC'});
  const hj = d => { const p = {}; for (const x of f.formatToParts(new Date(Date.UTC(y, m - 1, d)))) p[x.type] = x.value; return `${p.year}-${pad(p.month)}-${pad(p.day)}`; };
  return {zone: zon, year: y, month: 'X', month_number: m, last_updated: null, prayers: Array.from({length: hari}, (_, i) => { const d = i + 1;
    return {day: d, hijri: hj(d), imsak: ts(d, 5, 38), fajr: ts(d, 5, 48), syuruk: ts(d, 6, 56), dhuha: ts(d, 7, 21), dhuhr: ts(d, 13, 0), asr: ts(d, 16, 20), maghrib: ts(d, 18, 58), isha: ts(d, 20, 9)}; })};
}
async function apiTiruan(ctx, gagal) {
  let panggilan = 0;
  await ctx.route('https://api.waktusolat.app/**', route => {
    panggilan++; if (gagal) return route.abort();
    const u = new URL(route.request().url()), y = +u.searchParams.get('year'), m = +u.searchParams.get('month');
    const zon = u.pathname.includes('/gps/') ? 'WLY01' : u.pathname.split('/').pop();
    return route.fulfill({json: bulanTiruan(zon, y, m), headers: {'Access-Control-Allow-Origin': '*'}});
  });
  return () => panggilan;
}

const LALUAN = ['#/', '#/yaasin', '#/tahlil', '#/susunan/tahlil-arwah', '#/susunan/yaasin', '#/susunan/nisfu-syaaban', '#/doa', '#/doa?k=alam', '#/doa?q=hujan',
  '#/doa/doa-arwah', '#/doa/doa-selepas-yaasin', '#/doa/musibah', '#/doa/q-rabbana-atina', '#/doa/doa-nisfu-syaaban', '#/doa/petir', '#/doa/qunut-nazilah',
  '#/majlis', '#/majlis/t/tahlil-yaasin', '#/majlis/t/tahlil-yaasin/teks', '#/majlis/t/perkahwinan', '#/nota', '#/nota/rumi', '#/nota/tahlil', '#/nota/penafian', '#/nota/waktu-solat', '#/tetapan', '#/doa/baru',
  '#/solat', '#/tasbih', '#/rujukan', '#/doa?k=saya', '#/doa?cari=1', '#/hafalan', '#/hafalan/kafirun', '#/hafalan/alaq', '#/hafalan/kursi',
  '#/diari', '#/diari/2027-03', '#/diari/2026-13', '#/nota/puasa-sunat', '#/keluarga', '#/hafalan/kahfi', '#/tiada-laluan',
  '#/cari', '#/cari?q=anak%20demam', '#/cari?q=waktu%20asar', '#/cari?q=puasa%20sunat', '#/nota/puasa-sunat?b=3', '#/tasbih?doa=selawat-pendek',
  '#/nota/solat-sunat', '#/nota/amalan-harian', '#/nota/selawat', '#/doa/selawat-tafrijiyah', '#/tasbih?doa=selawat-tafrijiyah',
  '#/nota/puasa-nabi', '#/nota/puasa-adab', '#/nota/waktu-solat?b=9', '#/cari?q=puasa%20hari%20jumaat',
  '#/tazkirah', '#/tazkirah/kisah-safiyyah', '#/tazkirah/tiada-id', '#/cari?q=buruk%20sangka', '#/amalan', '#/amalan?a=waqiah', '#/cari?q=al%20mulk', '#/kiblat', '#/nota/kiblat', '#/khatam', '#/khatam/k/tidak-sah', '#/hafal-doa'];

let gagal = 0;
const semak = (ok, msg) => { if (ok) console.log('  ok  ', msg); else { gagal++; console.log('  GAGAL', msg); } };

(async () => {
  const srv = await pelayan(); const URL = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']});   // mikrofon tiruan untuk ujian rakaman
  // Peringatan lembut Amalan harian bergantung pada jam sebenar: dimatikan dalam setiap konteks (kecuali ujian Amalan menghidupkannya
  // sendiri) supaya kadnya tidak menutup unsur lain jika ujian berjalan pada waktu peringatan.
  const konteksAsal = b.newContext.bind(b);
  b.newContext = async opt => { const c = await konteksAsal(opt); await c.addInitScript(() => { try { const t = JSON.parse(localStorage.getItem('poket-tetapan') || '{}'); if (!('amalanIngat' in t)) localStorage.setItem('poket-tetapan', JSON.stringify(Object.assign(t, {amalanIngat: false}))); } catch (e) {} }); return c; };
  if (GAMBAR) fs.mkdirSync(GAMBAR, {recursive: true});
  for (const skema of ['light', 'dark']) {
    console.log(`\n== ${skema === 'light' ? 'Mod cerah' : 'Mod gelap'}, 390 px`);
    const ctx = await b.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: 2, colorScheme: skema, locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', serviceWorkers: 'block'});
    await apiTiruan(ctx); await audioTiruan(ctx);
    await ctx.addInitScript(() => {
      if (!localStorage.getItem('poket-penafian')) localStorage.setItem('poket-penafian', '"ujian"');
      window.__ms = [];   // rekod tindakan Media Session yang didaftarkan (butang stereng/Bluetooth)
      if (navigator.mediaSession) { const asal = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession); navigator.mediaSession.setActionHandler = (k, f) => { window.__ms.push(k); return asal(k, f); }; }
    });
    const pg = await ctx.newPage(); const ralat = [];
    pg.on('pageerror', e => ralat.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) ralat.push(m.text()); });
    await pg.goto(URL + '#/'); await pg.waitForSelector('#skrin > *');
    for (const r of LALUAN) {
      await pg.evaluate(h => { location.hash = h; }, r); await pg.waitForTimeout(r.includes('yaasin') ? 500 : 180);
      const lebar = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      semak(lebar <= 0, `${r}: tiada limpahan mendatar (${lebar}px)`);
      const sampah = await pg.evaluate(() => (document.querySelector('#skrin').innerText.match(/\[object \w+\]|\bnull\b|\bundefined\b|\bNaN\b/g) || []).join(', '));
      if (sampah) semak(false, `${r}: teks rosak dipaparkan (${sampah})`);
      if (GAMBAR) await pg.screenshot({path: path.join(GAMBAR, `${skema}-${r.replace(/[#/?=]+/g, '_').replace(/^_+|_+$/g, '') || 'utama'}.png`)});
    }
    if (skema === 'light') {
      // interaksi utama
      await pg.evaluate(() => { location.hash = '#/yaasin'; }); await pg.waitForTimeout(400);
      await pg.click('#a36-1 .w'); semak(await pg.isVisible('.helai .kata-besar'), 'Yaasin: sentuh perkataan membuka makna perkataan');
      await pg.keyboard.press('Escape');
      await pg.evaluate(() => { location.hash = '#/doa/doa-selepas-yaasin'; }); await pg.waitForTimeout(250);
      semak(await pg.locator('.tanda-ayat').count() >= 2, 'Doa Yaasin: Rumi petikan ayat diganti tanda ayat');
      await pg.click('.tanda-ayat'); semak(await pg.isVisible('.helai .amaran'), 'Tanda ayat membuka ayat + penjelasan Rumi'); await pg.keyboard.press('Escape');
      await pg.evaluate(() => { location.hash = '#/doa?q=ربنا'; }); await pg.waitForTimeout(250);
      semak(await pg.locator('.doa-k').count() > 3, 'Carian Arab "ربنا" menemui doa');
      await pg.evaluate(() => { location.hash = '#/doa?q=hujan'; }); await pg.waitForTimeout(250);
      semak(await pg.locator('.doa-k').count() >= 3, 'Carian "hujan" menemui doa');
      // nama arwah → kata ganti
      await pg.evaluate(() => { localStorage.setItem('poket-arwah', JSON.stringify([{n: 'Aminah', b: 'Yusof', j: 'p'}])); location.hash = '#/doa/doa-arwah'; location.reload(); });
      await pg.waitForSelector('.isi-doa'); await pg.waitForTimeout(250);
      const t = await pg.textContent('.isi-doa');
      semak(t.includes('Aminah') && t.includes('Yusof'), 'Doa Arwah: nama arwah dimasukkan');
      semak(t.includes('اغْفِرْ لَهَا'), 'Doa Arwah: kata ganti perempuan (لَهَا) dipilih');
      // Mod Majlis
      await pg.evaluate(() => { location.hash = '#/susunan/tahlil-ringkas'; }); await pg.waitForTimeout(300);
      await pg.click('text=Mula (Mod Majlis)'); semak(await pg.isVisible('.pentas'), 'Mod Majlis dibuka');
      await pg.click('.pentas .bawah .btn.utama'); await pg.click('.pentas .bawah .btn.utama'); await pg.click('.pentas .bawah .btn.utama');
      semak((await pg.textContent('.pentas .atas .t span')).includes('Langkah 4'), 'Mod Majlis: butang Seterusnya');
      const ada = await pg.locator('.pentas .cincin').count(); semak(ada === 1, 'Mod Majlis: pengira muncul untuk zikir berulang');
      if (ada) { await pg.click('.pentas .cincin'); semak((await pg.textContent('.cincin .bil b')) === '1', 'Pengira bertambah'); }
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(150); semak(!(await pg.isVisible('.pentas')), 'Mod Majlis ditutup dengan Escape');
      // Pembina majlis: tambah langkah → disimpan → kongsi → import
      await pg.evaluate(() => { location.hash = '#/majlis/t/doa-selamat'; }); await pg.waitForTimeout(250);
      const sebelum = await pg.locator('.edit-l').count();
      await pg.click('text=Tambah bacaan'); await pg.click('.pilih-b >> nth=0'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(150);
      semak(await pg.locator('.edit-l').count() === sebelum + 1, 'Pembina majlis: langkah ditambah');
      semak(/#\/majlis\/s\//.test(await pg.evaluate(() => location.hash)), 'Pembina majlis: templat yang diubah disimpan sebagai Majlis saya');
      const kod = await pg.evaluate(() => kodMajlis(majlisSaya()[0]));
      await pg.evaluate(k => { location.hash = '#/k/' + k; }, kod); await pg.waitForTimeout(250);
      semak(await pg.locator('.langkah').count() > 3, 'Pautan kongsi majlis dibuka di telefon lain');
      // skrin Utama gaya telefon
      await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(250);
      semak(await pg.locator('.grid-apl .apl').count() === 12 && await pg.locator('#tab.dok .apl').count() === 4, 'Utama: 12 ikon aplikasi (3 baris) dan dok 4 aplikasi teras');
      semak(/^\d{1,2}:\d{2}$/.test(await pg.textContent('.jam .jj')), 'Utama: widget jam memaparkan masa');
      semak(!(await pg.isVisible('#bar')), 'Utama: bar atas disembunyikan seperti skrin utama telefon');
      semak((await pg.textContent('.jam-solat')).includes('Pilih zon'), 'Utama: tanpa zon, widget meminta pilih zon');
      await pg.click('.cari-rumah'); await pg.waitForTimeout(200);
      semak(await pg.evaluate(() => document.activeElement && document.activeElement.type === 'search'), 'Utama: pil carian membuka skrin Cari dengan kotak carian aktif');
      // waktu solat: pilih zon, data JAKIM (tiruan), Hijri daripada takwim JAKIM
      await pg.evaluate(() => { location.hash = '#/solat'; }); await pg.waitForTimeout(200);
      await pg.selectOption('#pilih-negeri', 'Wilayah Persekutuan'); await pg.selectOption('#pilih-zon', 'WLY01'); await pg.waitForTimeout(500);
      semak(await pg.locator('.senarai-solat li').count() === 8, 'Waktu solat: 8 waktu dipaparkan');
      semak((await pg.textContent('.kad-solat')).includes('5:48 AM') && await pg.locator('.kad-solat .b-sahih').count() === 1, 'Waktu solat: waktu JAKIM disimpan dan ditanda JAKIM');
      const hjTiruan = await pg.evaluate(() => { const r = SIMPAN.baca(`waktu-WLY01-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`, null); return r && r.p.find(x => x[0] === new Date().getDate())[1]; });
      const hjApp = await pg.evaluate(() => { const x = hijri(new Date()); return `${x.y}-${String(x.m).padStart(2, '0')}-${String(x.d).padStart(2, '0')}`; });
      semak(hjTiruan && hjApp === hjTiruan, `Tarikh Hijri diambil daripada takwim JAKIM (${hjApp})`);
      await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(250);
      const zonW = await pg.evaluate(() => { const t = q => $(q) ? $(q).textContent : ''; return {pil: t('.jam-solat'), zon: t('.jam-waktu .jz-tx'), sumber: t('.jam-waktu .jz-sumber'), aria: $('.jam-waktu').getAttribute('aria-label')}; });
      semak(/lagi /.test(zonW.pil) && !/WLY01/.test(zonW.pil) && zonW.zon === 'Zon WLY01: ' + ZON_WLY01 && zonW.aria.includes(ZON_WLY01),
        `Utama: solat seterusnya dalam pil; kawasan zon ditulis di bawah jalur waktu (${zonW.zon})`);
      semak(zonW.sumber === 'Sumber: e-Solat JAKIM' && zonW.aria.includes('e-Solat JAKIM'), `Utama: sumber waktu solat ditulis di bawah nama kawasan (${zonW.sumber})`);
      const susun = await pg.evaluate(() => [...$('.rumah').children].map(e => e.className.split(' ')[0]).filter(c => ['cari-rumah', 'widget-khat', 'widget-tz', 'grid-apl'].includes(c)).join(' > '));
      semak(susun === 'cari-rumah > widget-khat > widget-tz > grid-apl', `Utama: zikir hari ini di bawah carian, tazkirah hari ini di bawah zikir, ikon aplikasi selepasnya (${susun})`);
      // zon dengan nama kawasan paling panjang (KTN01, 97 aksara): baris kawasan dibalut, tiada limpahan
      const panjang = await pg.evaluate(async () => { const asal = T.zon; T.zon = 'KTN01'; simpanT(); lukisSemula(); await new Promise(r => setTimeout(r, 120));
        const e = $('.jam-waktu .jw-zon .jz-tx'), r = {tx: e ? e.textContent : '', baris: e ? Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)) : 0, penuh: e ? e.scrollHeight <= e.clientHeight + 1 : false, limpah: document.documentElement.scrollWidth > innerWidth};
        T.zon = asal; simpanT(); lukisSemula(); return r; });
      semak(panjang.tx.endsWith('Mukim Chiku') && panjang.baris <= 3 && panjang.penuh && !panjang.limpah, `Utama: nama kawasan panjang muat dalam ${panjang.baris} baris tanpa dipotong`);
      // peringatan: waktu tiruan 5 minit dari sekarang
      await pg.evaluate(() => {
        const n = new Date(), o = bulanSimpan('WLY01', n.getFullYear(), n.getMonth() + 1), t = Math.floor(Date.now() / 1000) + 300;
        o.p = o.p.map(r => r[0] === n.getDate() ? [r[0], r[1], t - 600, t, t, t, t, t, t, t] : r); simpanBulan(o); dahIngat = null; SIMPAN.buang('peringatan-dah'); semakPeringatan();
      });
      semak(await pg.isVisible('.banner-solat') && /dalam [45] minit/.test(await pg.textContent('.banner-solat')), 'Peringatan: kad muncul sebelum masuk waktu');
      const bilBanner = await pg.evaluate(() => { for (let i = 0; i < 5; i++) semakPeringatan(); return document.querySelectorAll('.banner-solat').length; });
      semak(bilBanner === 1, 'Peringatan: tidak berulang untuk waktu yang sama');
      await pg.click('.banner-solat .ib');
      // bunyi peringatan: slot selawat dan takbir (fail, rakaman mikrofon tiruan), tanpa klip = loceng, tiada pertindihan
      if (skema === 'light') {
        await ctx.grantPermissions(['microphone'], {origin: URL}).catch(() => {});
        await pg.evaluate(() => { SIMPAN.buang('bunyi'); BUNYI = null; T.bunyi = false; simpanT(); location.hash = '#/solat'; }); await pg.waitForTimeout(300);
        semak(await pg.locator('.bunyi-panel').isHidden(), 'Bunyi: panel klip tersembunyi selagi bunyi dimatikan');
        await pg.locator('label.set', {hasText: 'Bunyi peringatan'}).locator('.suis').check(); await pg.waitForTimeout(100);
        semak(await pg.locator('.bunyi-slot').count() === 2 && (await pg.textContent('.bunyi-slot[data-slot="awal"] .bs-status')).includes('Loceng'), 'Bunyi: dua slot; tanpa klip, loceng');
        const [pf] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('.bunyi-slot[data-slot="awal"] button:has-text("Pilih fail")')]);
        await pf.setFiles({name: 'selawat.wav', mimeType: 'audio/wav', buffer: wavTiruan(2)}); await pg.waitForTimeout(700);
        semak(/Selawat ringkas: fail anda, 2 saat/.test(await pg.textContent('.bunyi-slot[data-slot="awal"] .bs-status')), 'Bunyi: fail audio dipilih, tempoh disahkan, disimpan');
        const [pf2] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('.bunyi-slot[data-slot="masuk"] button:has-text("Pilih fail")')]);
        await pf2.setFiles({name: 'panjang.wav', mimeType: 'audio/wav', buffer: wavTiruan(25)}); await pg.waitForTimeout(700);
        semak((await pg.textContent('#roti')).includes('melebihi had 20 saat') && (await pg.textContent('.bunyi-slot[data-slot="masuk"] .bs-status')).includes('Loceng'), 'Bunyi: klip melebihi 20 saat ditolak');
        semak(JSON.stringify(await pg.evaluate(async () => [await mainBunyi('awal'), await mainBunyi('awal'), await mainBunyi('masuk')])) === '["klip","sedang","loceng"]', 'Bunyi: klip dimainkan tanpa bertindih; slot tanpa klip berbunyi loceng');
        await pg.waitForTimeout(2300);   // klip 2 saat dimainkan hingga habis
        await pg.click('.bunyi-slot[data-slot="masuk"] button:has-text("Rakam")'); await pg.waitForTimeout(150);
        semak((await pg.textContent('.helai-rakam')).includes('Allaahu akbar, Allaahu akbar'), 'Rakam: helaian memaparkan contoh takbir');
        await pg.click('.rakam-butang button:has-text("Mula rakam")'); await pg.waitForTimeout(1700);
        await pg.click('.rakam-butang button:has-text("Berhenti")'); await pg.waitForTimeout(1000);
        semak(/Rakaman [12] saat/.test(await pg.textContent('.rakam-status')), 'Rakam: mikrofon dirakam dan tempoh disahkan');
        await pg.click('.rakam-butang button:has-text("Simpan")'); await pg.waitForTimeout(200);
        semak(/Takbir dua kali: rakaman anda/.test(await pg.textContent('.bunyi-slot[data-slot="masuk"] .bs-status')), 'Rakam: klip takbir disimpan dalam telefon');
        // slot ikut masa: sebelum waktu = selawat; 3 minit pertama selepas masuk = takbir + pautan doa selepas azan; lewat = kad tanpa bunyi
        const jejak = await pg.evaluate(() => {
          const bunyi = [], asal = mainBunyi; mainBunyi = j => { bunyi.push(j); return Promise.resolve('ujian'); };
          const n = new Date(), uji = beza => {
            const o = bulanSimpan('WLY01', n.getFullYear(), n.getMonth() + 1), t = Math.floor(Date.now() / 1000) + beza, l = t - 7 * 3600;
            o.p = o.p.map(r => r[0] === n.getDate() ? [r[0], r[1], l, l, l, l, l, t, t + 3 * 3600, t + 4 * 3600] : r); simpanBulan(o); MEM_WAKTU.clear();
            dahIngat = null; SIMPAN.buang('peringatan-dah'); semakPeringatan();
            const b = document.querySelector('.banner-solat'), x = [b ? b.textContent : '', !!document.querySelector('.banner-solat .bs-doa')]; if (b) b.remove(); return x;
          };
          const r = [uji(300), uji(-60), uji(-300)]; mainBunyi = asal; return {r, bunyi};
        });
        semak(JSON.stringify(jejak.bunyi) === '["awal","masuk"]' && /Asar dalam/.test(jejak.r[0][0]) && /Sudah masuk waktu Asar/.test(jejak.r[1][0]) && jejak.r[1][1] && /Sudah masuk/.test(jejak.r[2][0]),
          'Peringatan: selawat sebelum waktu, takbir dalam 3 minit pertama, lewat tanpa bunyi, pautan doa selepas azan');
        const pk = await pg.evaluate(() => { const p = normalPek({jenis: 'pek-watak', bunyi: {awal: 'data:audio/mpeg;base64,SUQz', masuk: 'javascript:alert(1)', lain: 'data:audio/mpeg;base64,SUQz'}}); return p && [Object.keys(p.bunyi).join(), p.watak.length]; });
        semak(JSON.stringify(pk) === '["awal",0]', 'Pek: klip bunyi sah diterima, yang lain ditolak; pek bunyi sahaja dibenarkan');
        const [fs1] = await Promise.all([pg.waitForEvent('download'), pg.evaluate(() => eksportSandaran())]);
        const sb = JSON.parse(fs.readFileSync(await fs1.path(), 'utf8'));
        semak(sb.data.bunyi && sb.data.bunyi.awal && sb.data.bunyi.masuk && /^data:audio\//.test(sb.data.bunyi.awal.data), 'Sandaran: klip bunyi peringatan ikut serta');
        await pg.evaluate(() => { SIMPAN.buang('bunyi'); BUNYI = null; T.bunyi = false; simpanT(); SIMPAN.buang(`waktu-WLY01-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`); MEM_WAKTU.clear(); dahIngat = null; });
      }
      // pasang app (PWA): kad di atas Tetapan yang dikemas kini apabila beforeinstallprompt tiba; cadangan boleh tutup di Utama
      if (skema === 'light') {
        const acara = hasil => pg.evaluate(o => { const e = new Event('beforeinstallprompt', {cancelable: true}); e.prompt = () => { window.__pasang = (window.__pasang || 0) + 1; }; e.userChoice = Promise.resolve({outcome: o, platform: 'web'}); window.dispatchEvent(e); }, hasil);
        await pg.evaluate(() => { pasangAcara = null; window.__pasang = 0; SIMPAN.buang('pasang-nanti'); location.hash = '#/tetapan'; }); await pg.waitForTimeout(250);
        const awal = await pg.evaluate(() => { const k = document.querySelector('.kad-pasang'), s = document.querySelector('h2.sek'); return !!k && !!s && !!(k.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING) && !!k.querySelector('.langkah-pasang') && !k.querySelector('button'); });
        await acara('accepted'); await pg.waitForTimeout(100);
        await pg.click('.kad-pasang button:has-text("Pasang app")'); await pg.waitForTimeout(150);
        semak(awal && await pg.evaluate(() => window.__pasang === 1 && pasangAcara === null), 'Pasang app: kad di atas Tetapan; butang Pasang muncul sebaik pelayar bersedia, tanpa buka semula skrin');
        await acara('dismissed'); await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(300);
        const adaCadangan = await pg.isVisible('.pasang-rumah button:has-text("Pasang")');
        await pg.click('.pasang-rumah .ib'); await pg.evaluate(() => { location.hash = '#/tetapan'; }); await pg.waitForTimeout(150); await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(300);
        semak(adaCadangan && await pg.locator('.pasang-rumah').count() === 0, 'Pasang app: cadangan di skrin Utama, tidak muncul lagi selepas ditutup');
        await pg.evaluate(() => { pasangAcara = null; SIMPAN.buang('pasang-nanti'); });
        // pilihan skrin sentiasa menyala (Screen Wake Lock): suis di Tetapan, simpan dan lepaskan
        await pg.evaluate(() => { location.hash = '#/tetapan'; }); await pg.waitForTimeout(200);
        const sNyala = pg.locator('label.set:has-text("Skrin sentiasa menyala") input');
        const adaNyala = await pg.evaluate(() => 'wakeLock' in navigator) ? await sNyala.count() === 1 : true;
        if (await sNyala.count()) { await sNyala.check(); await pg.waitForTimeout(150); }
        const hidup = await pg.evaluate(() => T.nyala === true && SIMPAN.baca('tetapan', {}).nyala === true);
        if (await sNyala.count()) { await sNyala.uncheck(); await pg.waitForTimeout(150); }
        semak(adaNyala && hidup && await pg.evaluate(() => T.nyala === false && (!NYALA.kunci || NYALA.kunci.released)), 'Skrin sentiasa menyala: suis di Tetapan disimpan, kunci dilepaskan apabila dimatikan');
      }
      // fail kalendar .ics
      await pg.evaluate(() => { SIMPAN.buang(`waktu-WLY01-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`); MEM_WAKTU.clear(); location.hash = '#/solat'; }); await pg.waitForTimeout(500);
      const [muat] = await Promise.all([pg.waitForEvent('download'), pg.click('text=Tambah ke kalendar telefon')]);
      const ics = fs.readFileSync(await muat.path(), 'utf8');
      semak(ics.startsWith('BEGIN:VCALENDAR') && (ics.match(/BEGIN:VEVENT/g) || []).length >= 140 && ics.includes('TRIGGER:-PT10M') && ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75), 'Kalendar: fail .ics 30 hari dengan penggera, baris dilipat');
      // tasbih
      await pg.evaluate(() => { SIMPAN.buang('tasbih'); location.hash = '#/tasbih'; }); await pg.waitForTimeout(200);
      for (let i = 0; i < 33; i++) await pg.click('.cincin-t');
      semak((await pg.textContent('.cincin-t .bil b')) === '33' && await pg.locator('.cincin-t.siap').count() === 1, 'Tasbih: 33 kali, cincin selesai');
      await pg.click('.cincin-t');
      semak((await pg.textContent('.tasbih-langkah')).includes('Bacaan 2') && (await pg.textContent('.cincin-t .bil b')) === '1', 'Tasbih: sentuhan seterusnya bermula bacaan kedua');
      await pg.click('text=Tolak satu'); semak((await pg.textContent('.cincin-t .bil b')) === '0', 'Tasbih: tolak satu');
      await pg.evaluate(() => { location.hash = '#/'; }); await pg.evaluate(() => { location.hash = '#/tasbih'; }); await pg.waitForTimeout(200);
      semak((await pg.textContent('.tasbih-langkah')).includes('Bacaan 2'), 'Tasbih: kiraan disimpan selepas keluar skrin');
      // hafalan: audio sahaja, grid butang ayat
      await pg.evaluate(() => { T.hafalMod = 'dengar'; T.hafalUlang = 1; T.hafalJeda = 0; simpanT(); location.hash = '#/hafalan/kahfi'; }); await pg.waitForTimeout(300);
      semak(await pg.locator('.ag-grid .ag').count() === 110 && await pg.locator('#skrin .qr, #skrin .ayat').count() === 0 && await pg.locator('.ag-m').count() === 12,
        'Hafalan: Al-Kahfi 110 butang ayat dalam 12 muka surat, tiada teks ayat');
      semak(await pg.evaluate(() => D.dasar.modSelamat === true && D.saiz.audio.juzuk < 1 && D.saiz.juzuk < 1), 'Mod Selamat: teks + audio dalam app kurang daripada satu juzuk');
      semak(await pg.locator('.hf-smart a[href*="smart-quran"], .hf-smart a[href*="qurantestbed"]').count() === 1 && await pg.locator('.hf-mod, .hf-sentuh').count() === 0, 'Mod Selamat: Al-Kahfi tiada pemain; butang ke Smart Quran');
      await pg.click('#a18-11'); await pg.waitForTimeout(200);
      semak(await pg.evaluate(() => !AUD.senarai.length && (diari().hafal.kahfi.a || []).includes(11)), 'Mod Selamat: sentuh ayat Al-Kahfi menanda hafal, tidak memainkan audio');
      semak(await pg.evaluate(() => { mulaSesiHafal(cariHafalan('kahfi'), [1, 2]); return !AUD.senarai.length; }), 'Mod Selamat: sesi audio surah panjang disekat walaupun dipanggil terus');
      await pg.evaluate(() => { const d = diari(); d.hafal.kahfi.a = d.hafal.kahfi.a.filter(a => a !== 11); simpanDiari(); location.hash = '#/hafalan/yaasin'; }); await pg.waitForTimeout(250);
      semak(await pg.locator('.ag').count() === 83 && await pg.locator('#skrin .qr').count() === 0 && await pg.locator('.hf-teks a[href="#/yaasin"]').count() === 1 && await pg.locator('.hf-mod').count() === 1, 'Hafalan: Yaasin grid dengan audio (teksnya sudah dalam app) dan pautan ke teks Yaasin');
      await pg.evaluate(() => { location.hash = '#/hafalan/kafirun'; }); await pg.waitForTimeout(250);
      await pg.click('.hf-sentuh >> text=Tanda hafal'); await pg.waitForTimeout(150);
      for (let i = 0; i < 6; i++) { await pg.click(`.ag >> nth=${i}`); await pg.waitForTimeout(80); }
      semak(await pg.evaluate(() => { const k = keadaanHafal(cariHafalan('kafirun')); return k.hafal && k.r.j > hariIniIso(); }), 'Hafalan: semua ayat ditanda melalui grid, status Hafal dan murajaah dijadualkan');
      semak(await pg.evaluate(() => ((diari().hari[hariIniIso()] || {}).hf || []).some(z => z.id === 'kafirun' && z.a.length === 6)), 'Hafalan: sesi direkod dalam diari hari ini');
      await pg.click('.hf-sentuh >> text=Dengar'); await pg.waitForTimeout(150);
      await pg.click('.hf-pilih >> text=3×'); await pg.waitForTimeout(150); await pg.click('.hf-mula'); await pg.waitForTimeout(200);
      semak(await pg.evaluate(() => AUD.senarai[0].basmalah && AUD.senarai.filter(z => !z.pembuka).length === 18 && AUD.senarai.filter(z => !z.pembuka).every(z => !z.diam)), 'Hafalan Dengar: Bismillah, kemudian setiap ayat 3 kali');
      await pg.evaluate(() => { AUD.henti(); T.hafalUlang = 1; T.hafalMod = 'ikut'; simpanT(); lukisSemula(); }); await pg.waitForTimeout(200);
      await pg.click('.hf-mula'); await pg.waitForTimeout(150);
      semak(await pg.evaluate(() => { const l = AUD.senarai.filter(z => !z.pembuka); return l.length === 12 && l.every((z, i) => i % 2 ? z.diam === 'giliran' : !z.diam); }), 'Hafalan Ikut: setiap ayat diikuti giliran senyap untuk mengulang');
      // mod Uji: giliran (senyap WAV) dahulu, kemudian qari; berjalan sendiri walaupun tanpa sentuhan
      await pg.evaluate(() => { AUD.henti(); T.hafalMod = 'uji'; simpanT(); delete diari().hafal.kafirun.p; lukisSemula(); }); await pg.waitForTimeout(200);
      await pg.click('.hf-mula'); await pg.waitForTimeout(150);
      semak(await pg.evaluate(() => { const l = AUD.senarai; return l[0].basmalah && l[1].diam === 'giliran' && l[1].a === 1 && !l[2].diam && l[2].a === 1 && l.length === 13; }), 'Hafalan Uji: Bismillah, giliran anda bagi ayat 1, kemudian qari membaca ayat 1');
      await pg.waitForFunction(() => AUD.senarai[AUD.i] && AUD.senarai[AUD.i].diam === 'giliran', null, {timeout: 6000}).catch(() => {});
      const giliran = await pg.evaluate(() => ({src: AUD.el.src, tajuk: navigator.mediaSession && navigator.mediaSession.metadata && navigator.mediaSession.metadata.title, pemain: document.querySelector('#pemain .t b').textContent, kelas: document.querySelector('#a109-1').className}));
      semak(giliran.src.startsWith('blob:') && /Giliran anda: ayat 1/.test(giliran.tajuk || '') && /Giliran anda/.test(giliran.pemain) && /giliran/.test(giliran.kelas), 'Hafalan Uji: giliran dimainkan sebagai audio senyap; skrin kereta/Bluetooth memaparkan "Giliran anda"');
      semak(await pg.evaluate(() => AUD.durasi.has('109:1') && AUD.msDiam({s: 109, a: 1, diam: 'giliran', kali: 2}) === Math.round(Math.max(2500, AUD.durasi.get('109:1') * 2000 + 800))), 'Hafalan Uji: tempoh giliran ikut panjang audio ayat (dimuat lebih awal)');
      await pg.waitForFunction(() => AUD.i >= 3, null, {timeout: 9000}).catch(() => {});
      semak(await pg.evaluate(() => AUD.i >= 3), 'Hafalan Uji: sesi maju sendiri dari giliran ke bacaan qari tanpa disentuh');
      semak(await pg.evaluate(() => ['play', 'pause', 'previoustrack', 'nexttrack'].every(k => window.__ms.includes(k))), 'Butang sebelum/seterusnya Media Session (stereng, Bluetooth, skrin kunci) didaftarkan');
      const lompat = await pg.evaluate(() => {
        const g = AUD.senarai.findIndex(z => z.diam === 'giliran' && z.a === 3); AUD.i = g; AUD.mula();
        AUD.lompat(1); const a1 = AUD.senarai[AUD.i]; AUD.lompat(1); const a2 = AUD.senarai[AUD.i]; AUD.lompat(-1); const a3 = AUD.senarai[AUD.i];
        return [!a1.diam && a1.a === 3, a2.diam === 'giliran' && a2.a === 4, !a3.diam && a3.a === 3];
      });
      semak(lompat.every(Boolean), `Butang seterusnya: tamatkan giliran, kemudian ke ayat berikutnya; sebelum: kembali ke bacaan qari (${lompat})`);
      semak(await pg.evaluate(() => diari().hafal.kafirun.p === 3), 'Hafalan: kedudukan sesi disimpan untuk "Sambung"');
      await pg.evaluate(() => { AUD.i = AUD.senarai.length - 1; AUD.seterusnya(); }); await pg.waitForTimeout(200);
      semak(await pg.evaluate(() => !AUD.senarai.length && !diari().hafal.kafirun.p) && (await pg.textContent('#roti')).includes('Selesai'), 'Hafalan: sesi tamat, kedudukan dikosongkan');
      // tersangkut: sentuh nombor ayat (tiada sesi) = dengar ayat itu sahaja dan direkod sebagai "kerap dirujuk"
      await pg.evaluate(() => { location.hash = '#/hafalan/yaasin'; }); await pg.waitForTimeout(250);
      await pg.click('#a36-37'); await pg.waitForTimeout(150); await pg.click('#a36-37'); await pg.waitForTimeout(150);
      semak(await pg.evaluate(() => AUD.senarai.length === 1 && AUD.senarai[0].a === 37 && diari().hafal.yaasin.u['37'][0] === 2), 'Tersangkut: sentuh ayat 37 memainkan ayat itu sahaja dan mengira rujukan');
      semak(await pg.locator('#a36-37.rj1').count() === 1 && (await pg.textContent('.hf-lemah')).includes('Ayat 37, 2×'), 'Tersangkut: ayat yang kerap dirujuk ditanda pada grid dan disenaraikan');
      await pg.evaluate(() => { AUD.henti(); T.hafalMod = 'dengar'; simpanT(); diari().hafal.yaasin.p = 40; simpanDiari(); lukisSemula(); }); await pg.waitForTimeout(200);
      semak((await pg.textContent('.hf-mula')).includes('Sambung dari ayat 40'), 'Hafalan: butang Sambung dari ayat terakhir');
      await pg.click('.hf-mula'); await pg.waitForTimeout(150);
      await pg.click('#a36-60'); await pg.waitForTimeout(150);
      semak(await pg.evaluate(() => AUD.senarai[AUD.i].a === 60 && AUD.senarai.length > 40 && !(diari().hafal.yaasin.u || {})['60']), 'Semasa sesi Dengar: sentuh ayat melompat ke ayat itu tanpa dikira tersangkut');
      await pg.evaluate(() => AUD.henti());
      // semakan bebas: giliran pertama menunggu tempoh ayat; sesi berhenti apabila rekod dipadam; Uji di luar senarai; ⏮; pemain senyap
      await pg.evaluate(() => { T.hafalMod = 'uji'; simpanT(); location.hash = '#/hafalan/kursi'; }); await pg.waitForTimeout(250);
      await pg.click('.hf-mula');
      await pg.waitForFunction(() => AUD.senarai[AUD.i] && AUD.senarai[AUD.i].diam === 'giliran' && AUD.msKini > 1500, null, {timeout: 6000}).catch(() => {});
      semak(await pg.evaluate(() => AUD.durasi.has('2:255') && AUD.msKini === AUD.msDiam(AUD.senarai[AUD.i]) && AUD.msKini < 7000), 'Uji Ayat al-Kursi: giliran pertama menunggu tempoh ayat 2:255, bukan anggaran 7 saat');
      semak(await pg.locator('#pemain [aria-label="Ayat seterusnya"]').count() === 1, 'Ayat tunggal: butang Seterusnya ada untuk menamatkan giliran');
      semak(await pg.evaluate(() => !IOS && AUD.hidup && !AUD.hidup.paused), 'Pemain senyap berulang aktif semasa sesi (kawalan skrin kunci dan kereta di Chrome)');
      await pg.evaluate(() => AUD.henti()); semak(await pg.evaluate(() => AUD.hidup.paused), 'Pemain senyap berhenti bersama sesi');
      await pg.evaluate(() => { T.hafalMod = 'dengar'; simpanT(); location.hash = '#/hafalan/nas'; }); await pg.waitForTimeout(250);
      await pg.click('.hf-mula'); await pg.waitForFunction(() => (diari().hafal.nas || {}).p >= 1, null, {timeout: 6000}).catch(() => {});
      await pg.click('text=Set semula'); await pg.click('.helai .btn.utama'); await pg.waitForTimeout(2500);
      semak(await pg.evaluate(() => !diari().hafal.nas && !AUD.senarai.length), 'Set semula semasa sesi: sesi dihentikan dan rekod tidak dicipta semula');
      await pg.evaluate(() => { T.hafalMod = 'uji'; simpanT(); const d = diari(); (d.hafal.yaasin = d.hafal.yaasin || {a: []}).p = 40; simpanDiari(); location.hash = '#/hafalan/yaasin'; }); await pg.waitForTimeout(250);
      await pg.click('.hf-mula'); await pg.waitForTimeout(200); await pg.click('#a36-5'); await pg.waitForTimeout(150);
      semak(await pg.evaluate(() => { const x = AUD.senarai[AUD.i]; return x.a === 5 && !x.diam; }), 'Uji: sentuh ayat sebelum titik mula terus memainkan ayat itu, bukan giliran senyap');
      await pg.evaluate(() => { AUD.henti(); T.hafalMod = 'dengar'; simpanT(); lukisSemula(); }); await pg.waitForTimeout(200);
      await pg.evaluate(() => mulaSesiHafal(cariHafalan('yaasin'), [10, 50], {pembuka: false, simpanPos: false}));
      await pg.click('#hf-mod-ikut'); await pg.waitForTimeout(200);
      semak(await pg.evaluate(() => JSON.stringify(AUD.opt.ayat) === '[10,50]' && AUD.opt.simpanPos === false && AUD.opt.mod === 'ikut' && AUD.senarai.filter(z => !z.diam).every(z => z.a === 10 || z.a === 50)), 'Tukar mod semasa sesi "ulang ayat-ayat ini": senarai ayat dan tetapan dikekalkan');
      semak(await pg.evaluate(() => document.activeElement && document.activeElement.id === 'hf-mod-ikut'), 'Fokus kekal pada butang mod selepas skrin dilukis semula');
      const kembali = await pg.evaluate(() => {
        AUD.henti(); T.hafalUlang = 3; mulaSesiHafal(cariHafalan('nas'), [1, 2, 3], {pembuka: false, simpanPos: false});
        const j = AUD.senarai.findIndex((z, i) => z.a === 2 && AUD.senarai.slice(0, i).some(y => y.a === 2)); AUD.i = j; AUD.mula(); AUD.lompat(-1);
        const ok = AUD.senarai[AUD.i].a === 1 && AUD.i === AUD.senarai.findIndex(z => z.a === 1); T.hafalUlang = 1; simpanT(); AUD.henti(); return ok;
      });
      semak(kembali, 'Butang sebelum: ke bacaan pertama ayat sebelumnya, bukan ulangan sebelumnya');
      semak(await pg.evaluate(() => { T.hafalUlang = 1e7; T.hafalJeda = 1e5; const n = barisanHafal(cariHafalan('nas'), [1, 2], 'dengar').length; T.hafalUlang = 1; T.hafalJeda = 0; simpanT(); return n <= 4; }), 'Tetapan hafalan yang rosak (cth. daripada sandaran) diabaikan');
      semak(await pg.evaluate(() => { AUD.main(Array.from({length: 83}, (_, i) => ({s: 36, a: i + 1}))); const t = document.querySelector('#pemain .t b').textContent; AUD.henti(); return /\(1\/83\)/.test(t); }), 'Yaasin "Dengar semua": kiraan (1/83) kekal');
      // diari: puasa, mengaji, khatam, hari dilarang
      await pg.evaluate(() => { location.hash = '#/diari'; }); await pg.waitForTimeout(300);
      const iniIso = await pg.evaluate(() => hariIniIso());
      await pg.click(`.kal-sel[data-iso="${iniIso}"]`); await pg.waitForTimeout(200);
      await pg.click('.helai .cip >> text=Ganti (qada)'); await pg.fill('#catatan-hari', 'Ujian catatan'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
      semak(await pg.locator(`.kal-sel[data-iso="${iniIso}"] .t-puasa`).count() === 1 && await pg.locator(`.kal-sel[data-iso="${iniIso}"] .t-nota`).count() === 1, 'Diari: puasa dan catatan ditanda pada kalendar');
      await pg.evaluate(() => { diari().ngaji = {pos: 1, khatam: 0}; simpanDiari(); kemasDiari(); });
      await pg.click('text=Rekod bacaan hari ini'); await pg.waitForTimeout(200); await pg.click('.helai .cip-kecil >> text=5 muka'); await pg.click('text=Simpan bacaan'); await pg.waitForTimeout(200);
      semak(await pg.evaluate(() => diari().ngaji.pos === META.hal[5]), 'Diari: 5 muka surat direkod, kedudukan khatam ke muka surat 6');
      await pg.evaluate(() => { diari().ngaji.pos = keGlobal(114, 1); simpanDiari(); kemasDiari(); });
      await pg.click('text=Rekod bacaan hari ini'); await pg.waitForTimeout(200); await pg.click('.helai .cip >> text=Surah dan ayat'); await pg.waitForTimeout(100);
      await pg.selectOption('#ng-shingga', '114'); await pg.click('text=Simpan bacaan'); await pg.waitForTimeout(200);
      semak(await pg.evaluate(() => diari().ngaji.khatam === 1 && diari().ngaji.pos === 1), 'Diari: khatam dikira apabila sampai An-Nas');
      const larang = await pg.evaluate(() => { for (let i = 0; i < 400; i++) { const t = new Date(2027, 0, 1 + i); if (statusPuasa(t).larang === 'Hari Raya Aidilfitri') return isoTarikh(t); } return null; });
      await pg.evaluate(iso => { location.hash = '#/diari/' + iso.slice(0, 7); }, larang); await pg.waitForTimeout(300);
      await pg.click(`.kal-sel[data-iso="${larang}"]`); await pg.waitForTimeout(200);
      semak(await pg.locator(`.kal-sel[data-iso="${larang}"].larang`).count() === 1 && await pg.locator('.helai .cip[disabled]').count() === 5, `Diari: Hari Raya (${larang}) ditanda dilarang berpuasa`);
      await pg.keyboard.press('Escape');
      // semakan bebas: kedudukan dikembalikan apabila bacaan dipadam; murajaah maju sekali sehari; kadar ikut bacaan khatam sahaja
      const pulih = await pg.evaluate(() => {
        const d = diari(), iso = hariIniIso(); d.ngaji = {pos: 8, khatam: 0}; delete d.hari[iso];
        simpanNgaji(iso, 8, 400, true); const selepas = d.ngaji.pos; padamNgaji(iso, 0);
        return selepas === 401 && d.ngaji.pos === 8;
      });
      semak(pulih, 'Diari: padam bacaan mengembalikan kedudukan khatam');
      const jadual = await pg.evaluate(() => {
        const x = cariHafalan('nas'), d = diari(); d.hafal.nas = {a: [1, 2, 3, 4, 5, 6], st: 'hafal', t: hariIniIso(), n: 0, j: hariIniIso()};
        murajaah(x, true); const j1 = d.hafal.nas.j; murajaah(x, true); murajaah(x, true);
        return j1 === tambahHari(hariIniIso(), 3) && d.hafal.nas.j === j1;
      });
      semak(jadual, 'Hafalan: murajaah lancar berulang pada hari sama tidak memajukan jadual');
      const kadar = await pg.evaluate(() => {
        const d = diari(), iso = hariIniIso(); d.hari = {}; d.ngaji = {pos: 1, khatam: 0};
        simpanNgaji(iso, keGlobal(18, 1), keGlobal(18, 110), false);   // Al-Kahfi di luar urutan khatam
        const a = statNgaji(30).halSehari; simpanNgaji(iso, 1, META.hal[10] - 1, true);   // 10 muka dalam urutan
        return a === 0 && Math.abs(statNgaji(30).halSehari * 30 - 10) < 0.01;
      });
      semak(kadar, 'Diari: kadar khatam dikira daripada bacaan urutan khatam, ikut pecahan muka surat');
      // Diari: puasa sunat pada hari Jumaat sahaja diberi peringatan; tiada jika hari Khamis juga berpuasa
      const jm = await pg.evaluate(() => {
        const t = new Date(); t.setDate(t.getDate() + ((5 - t.getDay() + 7) % 7) + 7);
        const biasa = x => !statusPuasa(x).ramadan && !statusPuasa(x).larang && !statusPuasa(x).sunat.length;
        while (!biasa(t) || !biasa(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1))) t.setDate(t.getDate() + 7);
        const iso = isoTarikh(t), kh = isoTarikh(new Date(t.getFullYear(), t.getMonth(), t.getDate() - 1)), sb = isoTarikh(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1)), d = diari();
        delete d.hari[iso]; delete d.hari[kh]; delete d.hari[sb]; simpanDiari(); return [iso, kh, sb];
      });
      await pg.evaluate(iso => bukaHari(iso), jm[0]); await pg.waitForTimeout(150);
      await pg.click('.helai .cip >> text="Sunat"'); await pg.waitForTimeout(100);
      const nasihatJumaat = await pg.isVisible('.helai .hari-info.nasihat') && (await pg.textContent('.helai .hari-info.nasihat')).includes('Khamis atau Sabtu');
      await pg.keyboard.press('Escape');
      await pg.evaluate(kh => { rekodHari(kh).p = 'sunat'; simpanDiari(); }, jm[1]);
      await pg.evaluate(iso => bukaHari(iso), jm[0]); await pg.waitForTimeout(150);
      const tiadaNasihat = !(await pg.isVisible('.helai .hari-info.nasihat'));
      await pg.keyboard.press('Escape');
      await pg.evaluate(([iso, kh]) => { const d = diari(); delete d.hari[iso]; delete d.hari[kh]; simpanDiari(); }, jm);
      await pg.evaluate(sb => bukaHari(sb), jm[2]); await pg.waitForTimeout(150);
      await pg.click('.helai .cip >> text="Sunat"'); await pg.waitForTimeout(100);
      const nasihatSabtu = await pg.isVisible('.helai .hari-info.nasihat') && (await pg.textContent('.helai .hari-info.nasihat')).includes('Al-Kafi #563');
      await pg.keyboard.press('Escape');
      await pg.evaluate(sb => { delete diari().hari[sb]; simpanDiari(); }, jm[2]);
      semak(nasihatJumaat && tiadaNasihat && nasihatSabtu, 'Diari: puasa sunat Jumaat atau Sabtu sahaja diberi peringatan; tiada jika disambung dengan Khamis');
      semak(await pg.evaluate(() => { const u = id => unitNota((D.nota.find(n => n.id === id) || {}).isi); return u('puasa-nabi')[11].includes('hari Jumaat sahaja') && u('puasa-nabi')[16].includes('Al-Kafi #563') && u('waktu-solat')[9].includes('Bunyi selawat dan takbir'); }),
        'Pautan ?b= daripada Diari dan Waktu Solat menunjuk perenggan yang betul');
      const kt = await pg.evaluate(() => [konteksAktif(new Date(2026, 10, 1, 21, 0)).map(k => k.id), konteksAktif(new Date(2026, 10, 5, 10, 0)).map(k => k.id), (D.kalendar.find(k => k.id === 'hari-jumaat') || {}).pesan || '']);
      semak(kt[0].includes('esok-isnin') && kt[1].includes('puasa-khamis') && kt[2].includes('hari raya mingguan'), 'Kalendar: niat dan sahur malam Isnin, puasa Khamis, Jumaat hari raya mingguan');
      for (const [q, id] of [['nabi puasa selasa rabu khamis', 'puasa-nabi'], ['puasa hari jumaat', 'puasa-nabi'], ['puasa sabtu', 'puasa-nabi'], ['lupa niat puasa sunat', 'puasa-adab'], ['bunyi azan', 'waktu-solat']]) {
        await pg.evaluate(q => { location.hash = '#/cari?q=' + encodeURIComponent(q); }, q); await pg.waitForTimeout(300);
        const hrefs = await pg.$$eval('.hasil-cari a[href^="#/nota/"]', as => as.slice(0, 3).map(a => a.getAttribute('href')));
        semak(hrefs.some(h => h.startsWith('#/nota/' + id)), `Cari "${q}": nota ${id} dalam tiga hasil nota teratas (${hrefs.join(', ')})`);
      }
      await pg.evaluate(() => { location.hash = '#/diari'; }); await pg.waitForTimeout(250);
      await pg.evaluate(() => { diari().ngaji.pos = keGlobal(18, 1); simpanDiari(); kemasDiari(); });
      await pg.click('text=Rekod bacaan hari ini'); await pg.waitForTimeout(150); await pg.click('.helai .cip >> text=Surah dan ayat'); await pg.waitForTimeout(100);
      await pg.click('.helai .set .suis'); await pg.selectOption('#ng-shingga', '18'); await pg.waitForTimeout(100);
      semak(!(await pg.isChecked('.helai .set .suis')), 'Diari: pilihan pengguna pada suis kedudukan khatam tidak diubah semula');
      await pg.keyboard.press('Escape');
      const hijriLancar = await pg.evaluate(() => { MEM_WAKTU.clear(); for (const k of Object.keys(localStorage)) if (/^poket-waktu-/.test(k)) localStorage.removeItem(k); let p = null, bad = 0; for (let i = 0; i < 730; i++) { const x = hijri(new Date(2026, 0, 1 + i)); if (p && !((x.y === p.y && x.m === p.m && x.d === p.d + 1) || (x.d === 1 && p.d >= 29))) bad++; p = x; } return bad; });
      semak(hijriLancar === 0, `Tarikh Hijri tanpa data JAKIM berturutan tanpa lompatan (${hijriLancar})`);
      // sandaran: eksport kemudian pulihkan
      await pg.evaluate(() => { diari().ngaji.khatam = 3; simpanDiari(); });
      const [fail] = await Promise.all([pg.waitForEvent('download'), pg.evaluate(() => eksportSandaran())]);
      const pathSandaran = await fail.path(), sandaran = JSON.parse(fs.readFileSync(pathSandaran, 'utf8'));
      semak(sandaran.app === 'poket-yaasin' && sandaran.data.diari && sandaran.data.diari.ngaji.khatam === 3, 'Sandaran: fail JSON mengandungi diari');
      await pg.evaluate(() => { localStorage.removeItem('poket-diari'); });
      const [pemilih] = await Promise.all([pg.waitForEvent('filechooser'), pg.evaluate(() => importSandaran())]);
      await pemilih.setFiles(pathSandaran); await pg.waitForTimeout(300); await pg.click('.helai .btn.utama'); await pg.waitForLoadState('load'); await pg.waitForTimeout(500);
      semak(await pg.evaluate(() => diari().ngaji.khatam === 3 && keadaanHafal(cariHafalan('kafirun')).hafal), 'Sandaran: data dipulihkan selepas dipadam');
      const rosak = path.join(require('os').tmpdir(), 'sandaran-rosak.json');
      fs.writeFileSync(rosak, JSON.stringify({app: 'poket-yaasin', jenis: 'sandaran', data: {bintang: 5}}));
      const [pemilih2] = await Promise.all([pg.waitForEvent('filechooser'), pg.evaluate(() => importSandaran())]);
      await pemilih2.setFiles(rosak); await pg.waitForTimeout(300);
      semak((await pg.textContent('#roti')).includes('rosak') && !(await pg.isVisible('.helai')), 'Sandaran: fail rosak ditolak sebelum mengubah data');
      // keluarga: profil dengan gambar (dalam telefon sahaja), diari berasingan setiap ahli, sandaran semua ahli
      const gambarUjian = path.join(require('os').tmpdir(), 'avatar-ujian.png');
      fs.writeFileSync(gambarUjian, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
      await pg.evaluate(() => { location.hash = '#/keluarga'; }); await pg.waitForTimeout(250);
      await pg.click('.ahli-kad .ib'); await pg.waitForTimeout(150); await pg.fill('#ahli-nama', 'Abah');
      const [pilihGambar] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('text=Pilih gambar')]); await pilihGambar.setFiles(gambarUjian); await pg.waitForTimeout(300);
      await pg.click('.helai .btn.utama'); await pg.waitForTimeout(250);
      semak(await pg.evaluate(() => /^data:image\/jpeg;base64,/.test(keluarga().ahli[0].gambar || '')) && await pg.locator('.ahli-kad .avatar img').count() === 1, 'Keluarga: gambar profil dikecilkan dan disimpan dalam telefon');
      await pg.click('text=Tambah ahli keluarga'); await pg.waitForTimeout(150); await pg.fill('#ahli-nama', 'Aisyah'); await pg.click('.helai .btn.utama'); await pg.waitForTimeout(250);
      await pg.click('text=Guna profil Aisyah'); await pg.waitForTimeout(250);
      const asing = await pg.evaluate(() => {
        const id = keluarga().aktif, abahSebelum = JSON.stringify(SIMPAN.baca('diari', {}));
        simpanNgaji(hariIniIso(), 1, 20, true);
        return id !== 'utama' && SIMPAN.baca('diari-' + id, {}).ngaji.pos === 21 && JSON.stringify(SIMPAN.baca('diari', {})) === abahSebelum;
      });
      semak(asing, 'Keluarga: diari setiap ahli disimpan berasingan');
      await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(250);
      semak(await pg.locator('.ahli-tumpuk .avatar').count() === 2 && (await pg.textContent('.widget')).includes('(Aisyah)'), 'Utama: avatar keluarga dan rekod ahli aktif dipaparkan');
      await pg.click('.ahli-tumpuk'); await pg.waitForTimeout(150); await pg.click('.pilih-ahli .ahli-b >> nth=0'); await pg.waitForTimeout(200);
      semak(await pg.evaluate(() => keluarga().aktif === 'utama'), 'Utama: tukar profil melalui avatar');
      const [fail3] = await Promise.all([pg.waitForEvent('download'), pg.evaluate(() => eksportSandaran())]);
      const s3 = JSON.parse(fs.readFileSync(await fail3.path(), 'utf8'));
      semak(s3.data.keluarga && s3.data.keluarga.ahli.length === 2 && Object.keys(s3.data).filter(k => /^diari/.test(k)).length === 2, 'Sandaran: semua ahli keluarga dan diari mereka disertakan');
      await pg.evaluate(() => { location.hash = '#/hafalan/kahfi'; }); await pg.waitForTimeout(250);
      await pg.click('text=Rekod bacaan Al-Kahfi hari ini'); await pg.waitForTimeout(150);
      semak(await pg.evaluate(() => { const d = diari(), ng = (d.hari[hariIniIso()] || {}).ng || []; return ng.some(([a, b, gerak]) => a === keGlobal(18, 1) && b === keGlobal(18, 110) && gerak !== 1); }), 'Surah pilihan: bacaan Al-Kahfi direkod tanpa menggerakkan kedudukan khatam');
      // pek watak keluarga PERIBADI (fail sintetik: imej 1 piksel, bukan wajah sebenar)
      const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      const PNG2 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
      const pekUjian = path.join(require('os').tmpdir(), 'pek-ujian.json'), pekRosak = path.join(require('os').tmpdir(), 'pek-rosak.json');
      fs.writeFileSync(pekUjian, JSON.stringify({app: 'poket-yaasin', jenis: 'pek-watak', v: 1, nama: 'Keluarga Ujian', dibuat: '2026-11-02',
        watak: [{id: 'baba', nama: 'Baba', peranan: 'abah', muka: PNG, pose: {syabas: PNG, tulis: PNG, asal: PNG2, ingat: PNG}}, {id: 'ibu', nama: 'Ibu', peranan: 'ummi', muka: PNG}],
        kumpulan: [{id: 'bersama', fail: PNG, konteks: ['utama'], ahli: ['baba', 'ibu']}, {id: 'berdiri', fail: PNG, konteks: ['keluarga']}, {id: 'mengaji', fail: PNG, konteks: ['hafalan']}, {id: 'musafir', fail: PNG, konteks: ['musafir']},
          {id: 'peluk', fail: PNG2, konteks: ['utama']}, {id: 'bincang', fail: PNG, konteks: ['cari']}, {id: 'syabas', fail: PNG, konteks: ['syabas']}]}));
      fs.writeFileSync(pekRosak, JSON.stringify({app: 'poket-yaasin', jenis: 'lain', watak: []}));
      await pg.evaluate(() => { location.hash = '#/keluarga'; }); await pg.waitForTimeout(250);
      const [pilihPek] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('.pek-kad .btn')]); await pilihPek.setFiles(pekUjian); await pg.waitForTimeout(400);
      semak((await pg.textContent('.helai h3').catch(() => '')) === 'Telefon ini milik siapa?' && await pg.locator('.pilih-milik .ahli-b').count() === 2, 'Pek peribadi: ditanya telefon ini milik siapa');
      await pg.click('.helai >> text=Bukan dalam senarai'); await pg.waitForTimeout(300);
      semak(await pg.evaluate(() => SIMPAN.baca('pek', {}).jenis === 'pek-watak' && PEK().length === 2 && /^data:image\//.test(watakBagi({watak: 'baba'}).muka)), 'Pek peribadi: diimport dan disimpan dalam telefon (data URL, bukan fail repo)');
      semak(await pg.evaluate(() => { const k = keluarga(); return k.ahli.filter(a => a.watak).map(a => a.nama).join() === 'Baba,Ibu' && /^data:image\/jpeg/.test(k.ahli[0].gambar || ''); }), 'Pek peribadi: profil Baba dan Ibu dicipta; profil yang ada gambar sendiri tidak diubah');
      semak(await pg.locator('.kumpulan-keluarga').count() === 1 && (await pg.textContent('.pek-kad')).includes('2 watak, 7 gambar keluarga'), 'Pek peribadi: gambar keluarga di skrin Keluarga');
      await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(300);
      semak(await pg.locator('.widget-foto img').count() === 1, 'Pek peribadi: widget foto keluarga di skrin Utama');
      await pg.evaluate(() => { location.hash = '#/doa?k=musafir'; }); await pg.waitForTimeout(250);
      semak(await pg.locator('.kumpulan-doa').count() === 1, 'Pek peribadi: gambar keluarga dalam doa Perjalanan');
      await pg.evaluate(() => { location.hash = '#/hafalan'; }); await pg.waitForTimeout(250);
      semak(await pg.locator('.hf-ringkas .kumpulan-kad').count() === 1, 'Pek peribadi: gambar keluarga mengaji dalam ringkasan Hafalan');
      await pg.evaluate(() => { location.hash = '#/keluarga'; }); await pg.waitForTimeout(250);
      await pg.click('.ahli-kad .ib >> nth=0'); await pg.waitForTimeout(150); await pg.click('.pilih-watak .ahli-b >> text=Baba'); await pg.click('.helai .btn.utama'); await pg.waitForTimeout(250);
      semak(await pg.evaluate(() => { const k = keluarga(); return k.ahli[0].watak === 'baba' && !k.ahli[0].gambar && k.ahli.filter(a => a.watak === 'baba').length === 1; }) && (await pg.textContent('#roti')).includes('dipindahkan'), 'Watak: satu watak untuk satu profil (dipindahkan, gambar diganti)');
      await pg.evaluate(() => roti('Ujian', 'syabas')); semak(await pg.locator('#roti .pelekat-roti').count() === 1, 'Watak: pose syabas dalam mesej kejayaan');
      await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(300);
      const plJam = await pg.evaluate(() => { const p = $('.pelekat-jam'), b = $('.jam-badan'); if (!p || !b) return null; const r = p.getBoundingClientRect(), k = b.getBoundingClientRect(), am = $('.jam .ampm').getBoundingClientRect();
        return {jarak: Math.round(r.left - k.right), tinggi: Math.round(r.height), kanan: Math.round(innerWidth - r.right), jam: Math.round(r.left - am.right), limpah: document.documentElement.scrollWidth > innerWidth}; });
      semak(plJam && plJam.jarak >= 0 && plJam.jarak <= 12 && plJam.tinggi >= 170 && plJam.kanan >= 0 && plJam.jam >= 0 && !plJam.limpah,
        `Watak: pelekat di Utama berdiri rapat di sebelah jam (jarak ${plJam && plJam.jarak}px, tinggi ${plJam && plJam.tinggi}px), dalam skrin`);
      const bulanPl = await pg.evaluate(async () => { const asal = T.gaya; T.gaya = 'sinematik'; simpanT(); pasangTema(); lukisSemula(); await new Promise(r => setTimeout(r, 150));
        const b = $('.langit.berpelekat .langit-bulan'), p = $('.pelekat-jam'), j = $('.jam .jj'); let r = null;
        if (b && p && j) { const x = b.getBoundingClientRect(), y = p.getBoundingClientRect(), z = j.getBoundingClientRect(); scrollTo(0, 300); await new Promise(q => setTimeout(q, 450));
          r = {bebas: x.right <= y.left + 24 && x.left >= z.right - 2, pudar: getComputedStyle(b).opacity === '0'}; scrollTo(0, 0); }
        T.gaya = asal; simpanT(); pasangTema(); lukisSemula(); return r; });
      semak(bulanPl && bulanPl.bebas && bulanPl.pudar, 'Watak: bulan tema pemandangan tidak terlindung di belakang pelekat, dan pudar apabila ditatal');
      await pg.evaluate(() => { location.hash = '#/diari'; }); await pg.waitForTimeout(300);
      semak(await pg.locator('.kad-ngaji .pelekat-ngaji').count() === 1, 'Watak: pose menulis dalam Diari');
      // tempat tambahan: Cari (gambar konteks 'cari'), Nota (pose baca → asal), Waktu Solat (pose ingat), papan Keluarga (konteks 'syabas')
      await pg.evaluate(() => { location.hash = '#/cari'; }); await pg.waitForTimeout(250);
      const adaCari = await pg.locator('.cari-ilustrasi .pelekat-kumpulan').count() === 1;
      await pg.evaluate(() => { location.hash = '#/nota'; }); await pg.waitForTimeout(250);
      const adaNota = await pg.locator('.nota-atas .pelekat-nota').count() === 1;
      await pg.evaluate(() => { T.zon = T.zon || 'WLY01'; simpanT(); location.hash = '#/solat'; }); await pg.waitForTimeout(300);
      const adaSolat = await pg.locator('.sek-pelekat .pelekat-sek').count() === 1;
      semak(adaCari && adaNota && adaSolat, 'Watak: pelekat di skrin Cari, Nota dan Waktu Solat');
      const ganti = await pg.evaluate(([a, b]) => {
        const src = (n, x) => { const el = pose({watak: 'baba'}, n); return el && el.getAttribute('src') === x; };
        const g1 = gambarKonteks('utama', '', new Date(2026, 10, 2)).getAttribute('src'), g2 = gambarKonteks('utama', '', new Date(2026, 10, 3)).getAttribute('src');
        return src('baca', b) && src('doa', b) && src('ingat', a) && g1 !== g2 && !!gambarKonteks('syabas') && gambarKonteks('lain') === null;
      }, [PNG, PNG2]);
      semak(ganti, 'Watak: pose yang tiada diganti (baca → asal); gambar konteks sama bertukar setiap hari');
      const [fail4] = await Promise.all([pg.waitForEvent('download'), pg.evaluate(() => eksportSandaran())]);
      const s4 = JSON.parse(fs.readFileSync(await fail4.path(), 'utf8'));
      semak(s4.data.pek && s4.data.pek.jenis === 'pek-watak' && s4.data.pek.watak.length === 2 && s4.data.keluarga.ahli[0].watak === 'baba', 'Sandaran: pek peribadi dan pautan watak disertakan');
      await pg.evaluate(() => { location.hash = '#/keluarga'; }); await pg.waitForTimeout(250);
      const [pilihRosak] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('.pek-kad .btn >> nth=0')]); await pilihRosak.setFiles(pekRosak); await pg.waitForTimeout(300);
      semak((await pg.textContent('#roti')).includes('tidak dapat dibaca') && await pg.evaluate(() => PEK().length === 2), 'Pek peribadi: fail yang bukan pek ditolak tanpa mengubah pek sedia ada');
      await pg.click('text=Buang pek'); await pg.click('.helai .btn.utama'); await pg.waitForTimeout(250);
      await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(250);
      semak(await pg.evaluate(() => SIMPAN.baca('pek', null) === null) && await pg.locator('.widget-foto').count() === 0, 'Pek peribadi: dibuang daripada telefon');
      // telefon ahli lain (profil lalai "Saya"): pek yang sama, pilih watak sendiri (bukan watak pertama)
      await pg.evaluate(() => { localStorage.removeItem('poket-keluarga'); location.hash = '#/keluarga'; location.reload(); }); await pg.waitForTimeout(800);
      const [pilihPek2] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('.pek-kad .btn')]); await pilihPek2.setFiles(pekUjian); await pg.waitForTimeout(400);
      await pg.click('.pilih-milik .ahli-b >> text=Ibu'); await pg.waitForTimeout(300);
      semak(await pg.evaluate(() => { const k = keluarga(), u = k.ahli.find(a => a.id === 'utama'); return u.watak === 'ibu' && u.nama === 'Ibu' && k.ahli.length === 2 && k.ahli.some(a => a.id !== 'utama' && a.watak === 'baba'); }), 'Pek peribadi: telefon Ibu memakai watak Ibu (dipilih), Baba menjadi profil lain');
      await pg.evaluate(() => { localStorage.removeItem('poket-keluarga'); localStorage.removeItem('poket-pek'); location.reload(); }); await pg.waitForTimeout(600);
      // carian pintar (dalam telefon, tanpa model bahasa)
      await pg.evaluate(() => { location.hash = '#/cari?q=' + encodeURIComponent('anak demam'); }); await pg.waitForTimeout(300);
      semak(await pg.locator('.hasil-cari a[href="#/doa/ziarah-sakit"]').count() === 1 && (await pg.textContent('.faham')).includes('sakit'), 'Cari: "anak demam" difahami sebagai sakit dan menemui doa menziarahi pesakit');
      await pg.evaluate(() => { location.hash = '#/cari?q=istikhara'; }); await pg.waitForTimeout(250);
      semak((await pg.textContent('.faham')).includes('istikharah') && await pg.locator('.hasil-cari a[href="#/doa/istikharah"]').count() === 1, 'Cari: salah ejaan dibetulkan ("istikhara" → istikharah)');
      await pg.evaluate(() => { location.hash = '#/cari?q=' + encodeURIComponent('bila asar'); }); await pg.waitForTimeout(250);
      semak((await pg.textContent('.jp')).includes('Asar 4:20 PM') && await pg.locator('.jp .jw').count() === 6, 'Cari: jawapan pantas waktu Asar daripada data JAKIM');
      await pg.evaluate(() => { location.hash = '#/cari?q=' + encodeURIComponent('puasa sunat bila'); }); await pg.waitForTimeout(250);
      semak((await pg.textContent('.hasil-cari')).includes('Puasa sunat') && await pg.locator('.jp-senarai li').count() >= 1, 'Cari: jawapan pantas puasa sunat seterusnya');
      await pg.evaluate(() => { location.hash = '#/cari?q=' + encodeURIComponent('hukum korban'); }); await pg.waitForTimeout(250);
      semak(await pg.locator('.laman-rasmi a[href*="site%3Amuftiwp.gov.my"]').count() === 1 && await pg.locator('.laman-rasmi a[href*="site%3Ae-smaf.islam.gov.my"]').count() === 1, 'Cari: soalan hukum memaparkan carian laman rasmi mufti');
      await pg.evaluate(() => { location.hash = '#/cari?q=' + encodeURIComponent('enam hari syawal'); }); await pg.waitForTimeout(250);
      const pautNota = await pg.getAttribute('.hasil-cari a[href^="#/nota/puasa-sunat"]', 'href').catch(() => '');
      semak(/\?b=\d+$/.test(pautNota || ''), 'Cari: hasil nota menunjuk perenggan yang sepadan');
      if (pautNota) { await pg.click(`.hasil-cari a[href="${pautNota}"]`); await pg.waitForTimeout(250); semak(await pg.locator('.isi-nota .sorot-blok').count() === 1, 'Nota: perenggan hasil carian diserlahkan'); }
      await pg.evaluate(() => { location.hash = '#/doa?q=demam'; }); await pg.waitForTimeout(250);
      semak(await pg.locator('#skrin a.doa-k[href="#/doa/ziarah-sakit"]').count() === 1 && await pg.locator('.kiraan a[href^="#/cari"]').count() === 1, 'Doa: carian guna enjin yang sama dan pautan ke carian penuh');
      // Ringkasan AI: tersembunyi tanpa URL; dengan URL: kod keluarga, Worker tiruan, rujukan, simpanan, ralat kod
      {
        const qAI = 'hukum puasa hari jumaat sahaja';
        await pg.evaluate(q => { D.dasar.ai = ''; location.hash = '#/cari?q=' + encodeURIComponent(q); }, qAI); await pg.waitForTimeout(250);
        const tiadaTanpaUrl = await pg.locator('.kad-ai').count() === 0;
        let panggilAI = 0, statusAI = 200;
        await pg.route('https://ujian-ai.workers.dev/**', async route => {
          panggilAI++; const b = JSON.parse(route.request().postData() || '{}');
          if (statusAI !== 200) return route.fulfill({status: statusAI, json: {ralat: 'Kod keluarga salah.'}, headers: {'Access-Control-Allow-Origin': '*'}});
          return route.fulfill({json: {teks: `Makruh berpuasa sunat pada hari Jumaat sahaja [1]. Sertakan Khamis atau Sabtu [2].\n\nSoalan: ${b.soalan}; kod ${b.kod}`, tiada: false,
            sumber: [{n: 1, url: 'https://muftiwp.gov.my/artikel/1', tajuk: 'Irsyad Al-Fatwa: Puasa Jumaat'}, {n: 2, url: 'https://muftiselangor.gov.my/x', tajuk: 'Fatwa Selangor yang tajuknya sangat panjang untuk menguji balutan baris pada skrin kecil'}],
            bacaan: [{url: 'https://e-smaf.islam.gov.my/y', tajuk: 'e-SMAF: Puasa sunat'}]}, headers: {'Access-Control-Allow-Origin': '*'}});
        });
        await pg.evaluate(q => { D.dasar.ai = 'https://ujian-ai.workers.dev/'; SIMPAN.buang('ai'); SIMPAN.buang('ai-simpan'); location.hash = '#/tetapan'; }, qAI); await pg.waitForTimeout(200);
        await pg.evaluate(q => { location.hash = '#/cari?q=' + encodeURIComponent(q); }, qAI); await pg.waitForTimeout(250);
        const mintaKod = await pg.locator('.kad-ai a[href="#/tetapan?b=ai"]').count() === 1;
        await pg.click('.kad-ai a[href="#/tetapan?b=ai"]'); await pg.waitForTimeout(250);
        await pg.fill('#kod-ai', 'kod-ujian'); await pg.press('#kod-ai', 'Tab'); await pg.waitForTimeout(100);
        const kodDisimpan = await pg.evaluate(() => SIMPAN.baca('ai', {}).kod === 'kod-ujian');
        semak(tiadaTanpaUrl && mintaKod && kodDisimpan, 'Ringkasan AI: tersembunyi tanpa URL Worker; tanpa kod, pautan ke Tetapan; kod disimpan dalam telefon');
        await pg.evaluate(q => { location.hash = '#/cari?q=' + encodeURIComponent(q); }, qAI); await pg.waitForTimeout(250);
        await pg.click('.kad-ai button:has-text("Dapatkan ringkasan")'); await pg.waitForTimeout(400);
        const tx = await pg.textContent('.kad-ai');
        semak(panggilAI === 1 && tx.includes('Makruh berpuasa') && tx.includes('kod kod-ujian') && await pg.locator('.kad-ai a.ruj-ai[href="https://muftiwp.gov.my/artikel/1"]').count() === 1
          && await pg.locator('.kad-ai .ai-sumber li').count() === 3 && tx.includes('Semak sumber'), 'Ringkasan AI: jawapan dengan rujukan [n], sumber, bacaan lanjut dan amaran semak sumber');
        semak(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Ringkasan AI: tiada limpahan mendatar (tajuk sumber panjang)');
        await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(150);
        await pg.evaluate(q => { location.hash = '#/cari?q=' + encodeURIComponent(q.toUpperCase() + '  '); }, qAI); await pg.waitForTimeout(250);
        semak(panggilAI === 1 && (await pg.textContent('.kad-ai')).includes('Makruh berpuasa'), 'Ringkasan AI: soalan sama dipaparkan daripada simpanan tanpa panggilan baharu');
        statusAI = 401;
        await pg.evaluate(() => { location.hash = '#/cari?q=' + encodeURIComponent('hukum zakat emas perhiasan'); }); await pg.waitForTimeout(250);
        await pg.click('.kad-ai button:has-text("Dapatkan ringkasan")'); await pg.waitForTimeout(400);
        semak((await pg.textContent('.kad-ai')).includes('Kod keluarga salah') && await pg.locator('.kad-ai button:has-text("Cuba lagi")').count() === 1, 'Ringkasan AI: kod salah memberi mesej jelas dan butang cuba lagi');
        if (process.argv.includes('--gambar')) { await pg.evaluate(() => { location.hash = '#/cari?q=' + encodeURIComponent('hukum puasa hari jumaat sahaja'); }); await pg.waitForTimeout(300); await pg.screenshot({path: `tests/gambar/ai-${skema}.png`, fullPage: true}); }
        await pg.unroute('https://ujian-ai.workers.dev/**');
        await pg.evaluate(() => { D.dasar.ai = ''; SIMPAN.buang('ai'); SIMPAN.buang('ai-simpan'); });
      }
      // skrin Utama: jalur waktu solat dan khat harian
      await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(300);
      semak(await pg.locator('.jam-waktu .jw').count() === 6 && await pg.locator('.jam-waktu .jw.kini').count() === 1, 'Utama: jalur enam waktu solat, solat seterusnya ditonjolkan');
      const khat = await pg.evaluate(() => { const k = khatHari(), e = document.querySelector('.widget-khat .kh-ar'); return k && e && getComputedStyle(e).fontFamily.includes('Aref Ruqaa') && e.textContent.length > 5 ? k.id : null; });
      semak(!!khat, `Utama: kad khat harian (${khat})`);
      semak(await pg.evaluate(() => { const j = new Date(2026, 10, 6); return khatHari(j).jenis === 'selawat' && khatHari(j).jumaat; }), 'Khat: hari Jumaat sentiasa selawat');
      await pg.evaluate(() => { const s = D.khat.selawat; BINTANG.clear(); BINTANG.add(s[1]); }); 
      semak(await pg.evaluate(() => { const s = D.khat.selawat, ids = []; for (let i = 0; i < 12; i++) { const k = khatHari(new Date(2026, 10, 2 + 2 * i)); if (k.jenis === 'selawat') ids.push(k.id); } const n = ids.filter(x => x === s[1]).length; return n >= ids.length / 2 && n < ids.length; }), 'Khat: bacaan bertanda bintang lebih kerap, yang lain masih muncul');
      await pg.evaluate(() => { BINTANG.clear(); simpanBintang(); });
      await pg.click('.widget-khat .kh-kira'); await pg.waitForTimeout(300);
      semak(await pg.evaluate(() => location.hash === '#/tasbih' && SIMPAN.baca('tasbih', {}).p === 'doa:' + khatHari().id && [...document.querySelectorAll('.gulung .cip[aria-pressed="true"]')].map(e => e.textContent).join() === cariDoa(khatHari().id).tj), 'Khat: butang Kira membuka Tasbih dengan bacaan itu');
      semak(await pg.evaluate(() => { const d = cariDoa(khatHari().id); return d.ul ? !document.querySelector('[aria-label="Sasaran"]') : !!document.querySelector('[aria-label="Sasaran"]'); }), 'Tasbih: sasaran ikut hadis jika ada bilangan; jika tiada, pengguna memilih');
      await pg.click('.cincin-t'); await pg.click('.cincin-t');
      semak((await pg.textContent('.cincin-t .bil b')) === '2', 'Tasbih: bacaan khat dikira');
      // Tazkirah hari ini (kandungan/tazkirah.yaml): di bawah zikir, bertukar ikut tarikh, rujukan disemak
      await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(250);
      semak(await pg.evaluate(() => { const t = tazkirahHari(); return !!t && $('.widget-tz .tz-tajuk').textContent === t.tajuk && $('#tz-t').textContent === 'Tazkirah hari ini' && $('.widget-tz .tz-tema').textContent === namaTemaTz(t.tema) && $('.widget-tz .tz-amalan').textContent.includes(t.amalan); }), 'Tazkirah: kad Utama memaparkan tazkirah hari ini, tema dan amalan');
      const gil = await pg.evaluate(() => { const L = TZ.senarai, n = L.length, ids = [], tema = [];
        for (let i = 0; i < 2 * n; i++) { const t = tazkirahHari(new Date(2026, 11, 21 + i)); ids.push(t.id); tema.push(t.tema); }
        const kira = {}; for (const x of tema.slice(0, n)) kira[x] = (kira[x] || 0) + 1;
        return {n, unik: new Set(ids.slice(0, n)).size, ulang: ids[n] === ids[0], sama: tema.some((x, i) => i && x === tema[i - 1]), kira, mula: ids[0], tengahMalam: tazkirahHari(new Date(2026, 11, 22, 0, 1)).id === ids[1] && tazkirahHari(new Date(2026, 11, 21, 23, 59)).id === ids[0]}; });
      semak(gil.n >= 60 && gil.unik === gil.n && gil.ulang && !gil.sama && gil.mula === 'sedekah-tidak-kurang' && gil.tengahMalam, `Tazkirah: ${gil.n} hari berlainan sebelum berulang, bertukar tengah malam, tiada dua hari berturut-turut dengan tema sama`);
      semak(gil.kira.sedekah === Math.max(...Object.values(gil.kira)) && gil.kira.hati >= 10 && gil.kira.sangka >= 8 && Object.keys(gil.kira).length === 7, `Tazkirah: sedekah paling kerap, diikuti hati dan sangka baik (${JSON.stringify(gil.kira)})`);
      semak(await pg.evaluate(() => TZ.senarai.every(t => !/[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdf9\ufdfb-\ufdff\ufe70-\ufeff]/.test(t.tajuk + t.isi + t.amalan) && t.ruj.some(r => r.j !== 'baca')
        && t.ruj.every(r => r.j !== 'hadis' || /^https:\/\/sunnah\.com\/[a-z]+:\d+[a-z]?$/.test(r.u)) && t.ruj.every(r => r.j !== 'ayat' || (!r.u && /^Surah .+, ayat \d+/.test(r.t))))), 'Tazkirah: tiada tulisan Arab (kecuali ﷺ), setiap satu ada rujukan hadis/ayat, hadis dipaut ke sunnah.com, ayat tanpa teks');
      const tzA = await pg.evaluate(() => $('.widget-tz .tz-tajuk').textContent);
      semak(await pg.evaluate(() => $('.widget-tz .tz-isi').classList.contains('ringkas') && !$('.widget-tz .tz-lanjut')), 'Tazkirah: isi diringkaskan sebelum dibuka');
      await pg.click('.widget-tz .kh-tindakan .btn >> text=Baca lagi'); await pg.waitForTimeout(100);
      semak(await pg.evaluate(() => !$('.widget-tz .tz-isi').classList.contains('ringkas') && $$('.widget-tz .tz-rujuk li').length === tazkirahHari().ruj.length && !!$('.widget-tz a[href^="https://sunnah.com/"]') && !!$('.widget-tz a[href="#/tazkirah"]') && $('.widget-tz [aria-expanded]').getAttribute('aria-expanded') === 'true'), 'Tazkirah: Baca lagi memaparkan isi penuh, rujukan sunnah.com dan pautan Semua tazkirah');
      await pg.evaluate(() => { window.__kongsi = null; navigator.share = async x => { window.__kongsi = x; }; });
      await pg.click('.widget-tz .tz-kongsi'); await pg.waitForTimeout(100);
      semak(await pg.evaluate(() => { const x = window.__kongsi, t = tazkirahHari(); return !!x && x.text.startsWith(t.tajuk) && x.text.includes('Amalan: ' + t.amalan) && x.text.includes('Rujukan: ') && x.url.endsWith('#/tazkirah/' + t.id); }), 'Tazkirah: Kongsi menghantar tajuk, isi, amalan, rujukan dan pautan tazkirah');
      await pg.evaluate(() => { delete navigator.share; });
      await pg.click('.widget-tz .kh-tindakan .btn >> text=Lain'); await pg.waitForTimeout(100);
      semak(await pg.evaluate(t => $('.widget-tz .tz-tajuk').textContent !== t && $('#tz-t').textContent === 'Tazkirah' && $('.widget-tz .tz-isi').classList.contains('ringkas'), tzA), 'Tazkirah: Lain memaparkan tazkirah seterusnya (bukan lagi "hari ini")');
      await pg.evaluate(() => { location.hash = '#/tazkirah'; }); await pg.waitForTimeout(200);
      semak(await pg.evaluate(() => $$('.tz-k').length === TZ.senarai.length + 1 && $$('.tz-k.hari-ini').length === 2 && $$('h2.sek').length === TZ.tema.length + 1 && /belum disemak oleh guru/.test($('.tz-nota').textContent)), 'Tazkirah: senarai ikut tema, tazkirah hari ini ditanda, nota draf belum disemak guru');
      await pg.evaluate(() => { location.hash = '#/tazkirah/titik-hitam'; }); await pg.waitForTimeout(200);
      semak(await pg.evaluate(() => $('.tz-butir h2').textContent === TZ_PETA.get('titik-hitam').tajuk && $$('.tz-butir .tz-rujuk a[href^="https://sunnah.com/"]').length === 2 && /hasan menurut Darussalam/.test($('.tz-butir .tz-rujuk').textContent) && !!$('.tz-butir a[href="#/doa/istighfar-100"]')), 'Tazkirah: skrin butiran dengan darjat hadis sunan dan pautan doa istighfar');
      await pg.evaluate(() => { location.hash = '#/cari?q=buruk%20sangka'; }); await pg.waitForTimeout(250);
      semak(await pg.evaluate(() => { const s = $('.kump-hasil'); return !!s && s.getAttribute('aria-label') === 'Tazkirah' && !!s.querySelector('a[href="#/tazkirah/jauhi-sangkaan"]'); }), 'Cari: "buruk sangka" menemui tazkirah Elak buruk sangka dahulu');
      await pg.evaluate(() => { location.hash = '#/cari?q=hasad'; }); await pg.waitForTimeout(250);
      semak(await pg.locator('.hasil-cari a[href="#/tazkirah/jangan-dengki"]').count() === 1, 'Cari: sinonim "hasad" menemui tazkirah Jangan saling mendengki');
      await pg.evaluate(() => { location.hash = '#/cari?q=tazkirah'; }); await pg.waitForTimeout(250);
      semak(await pg.evaluate(() => { const a = $('.hasil-cari a.kad'); return !!a && a.getAttribute('href') === '#/tazkirah'; }), 'Cari: "tazkirah" membuka senarai tazkirah');
      // kandungan baharu: nota solat sunat dan amalan harian, selawat susunan ulama
      await pg.evaluate(() => { location.hash = '#/cari?q=tahajud'; }); await pg.waitForTimeout(250);
      semak(await pg.locator('.hasil-cari a[href^="#/nota/solat-sunat?b="]').count() === 1, 'Cari: "tahajud" menemui perenggan qiyamullail dalam nota solat sunat');
      await pg.evaluate(() => { location.hash = '#/cari?q=tafrijiah'; }); await pg.waitForTimeout(250);
      semak(await pg.locator('.hasil-cari a[href="#/doa/selawat-tafrijiyah"]').count() === 1, 'Cari: "tafrijiah" menemui Selawat Tafrijiyah');
      semak(await pg.evaluate(() => ['selawat-tafrijiyah', 'selawat-syifa', 'selawat-ibrahimiyah'].every(id => D.khat.selawat.includes(id)) && D.khat.zikir.every(id => cariDoa(id))), 'Khat: Tafrijiyah, Syifa\' dan Ibrahimiyah dalam giliran selawat');
      await pg.evaluate(() => { location.hash = '#/doa/selawat-syifa'; }); await pg.waitForTimeout(250);
      semak((await pg.textContent('.sumber')).includes('Perlis') && await pg.locator('.lihat a[href="#/nota/selawat"]').count() === 1, 'Selawat Syifa\': pandangan berbeza dan pautan nota dipaparkan');
      // rujukan
      await pg.evaluate(() => { location.hash = '#/rujukan'; }); await pg.waitForTimeout(200);
      semak(await pg.locator('.rujuk-k').count() >= 8 && (await pg.textContent('#skrin')).includes('Pejabat Mufti Wilayah Persekutuan'), 'Rujukan: sumber dikumpul ikut penerbit');
      semak(ralat.length === 0, 'Tiada ralat JavaScript' + (ralat.length ? ': ' + ralat.slice(0, 3).join(' | ') : ''));
    } else semak(ralat.length === 0, 'Tiada ralat JavaScript (mod gelap)' + (ralat.length ? ': ' + ralat.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }
  // penafian kali pertama, dan waktu anggaran apabila API tidak dapat dicapai
  console.log('\n== Kali pertama dibuka, API waktu solat gagal');
  {
    const ctx = await b.newContext({viewport: {width: 390, height: 844}, timezoneId: 'Asia/Kuala_Lumpur', serviceWorkers: 'block'});
    const bil = await apiTiruan(ctx, true);
    const pg = await ctx.newPage(); const ralat = []; pg.on('pageerror', e => ralat.push(String(e)));
    await pg.goto(URL + '#/'); await pg.waitForTimeout(1000);
    semak((await pg.textContent('.helai h3').catch(() => '')) === 'Sebelum mula', 'Penafian dipaparkan semasa kali pertama dibuka');
    await pg.click('text=Saya faham'); await pg.reload(); await pg.waitForTimeout(1000);
    semak(await pg.locator('.helai').count() === 0, 'Penafian tidak diulang selepas dibaca');
    await pg.evaluate(() => { T.zon = 'SBH07'; simpanT(); location.hash = '#/solat'; }); await pg.waitForTimeout(600);
    semak(await pg.locator('.kad-solat .b-beza').count() === 1 && await pg.locator('.senarai-solat li').count() >= 6, 'Tanpa data JAKIM: waktu anggaran dipaparkan dan ditanda');
    semak(bil() > 0, 'App cuba mengambil waktu JAKIM apabila dalam talian');
    semak(ralat.length === 0, 'Tiada ralat JavaScript' + (ralat.length ? ': ' + ralat.join(' | ') : ''));
    await ctx.close();
  }
  console.log('\n== Storan telefon penuh, dan lukis semula selepas data tiba');
  {
    const ctx = await b.newContext({viewport: {width: 390, height: 844}, timezoneId: 'Asia/Kuala_Lumpur', serviceWorkers: 'block'});
    const bil = await apiTiruan(ctx);
    await ctx.addInitScript(() => {
      localStorage.setItem('poket-penafian', '"ujian"');
      const asal = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (/^poket-(waktu|peringatan)/.test(k)) throw new DOMException('penuh', 'QuotaExceededError'); return asal.call(this, k, v); };
    });
    const pg = await ctx.newPage(); const ralat = []; pg.on('pageerror', e => ralat.push(String(e)));
    await pg.goto(URL + '#/solat'); await pg.waitForTimeout(300);
    await pg.selectOption('#pilih-negeri', 'Selangor'); await pg.selectOption('#pilih-zon', 'SGR01'); await pg.waitForTimeout(3000);
    semak(bil() <= 2 && await pg.locator('.kad-solat .b-sahih').count() === 1, `Storan penuh: waktu JAKIM dipaparkan tanpa gelung pengambilan (${bil()} panggilan API)`);
    await pg.evaluate(() => { MEM_WAKTU.clear(); location.hash = '#/yaasin'; }); await pg.waitForTimeout(500);
    await pg.click('#a36-1 .w'); await pg.evaluate(() => segarWaktu()); await pg.waitForTimeout(500);
    semak(await pg.isVisible('.helai .kata-besar'), 'Data waktu yang tiba tidak menutup helaian di skrin lain');
    await pg.keyboard.press('Escape');
    await pg.evaluate(() => { const asal = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'poket-diari') throw new DOMException('penuh', 'QuotaExceededError'); return asal.call(this, k, v); }; });
    await pg.evaluate(() => simpanNgaji(hariIniIso(), 1, 7, true)); await pg.waitForTimeout(100);
    semak((await pg.textContent('#roti')).includes('Storan telefon penuh'), 'Storan penuh: amaran tidak ditimpa mesej "Direkod"');
    const [fail2] = await Promise.all([pg.waitForEvent('download'), pg.evaluate(() => eksportSandaran())]);
    const s2 = JSON.parse(fs.readFileSync(await fail2.path(), 'utf8'));
    semak(s2.data.diari.ngaji.pos === 8, 'Storan penuh: sandaran diambil daripada memori (rekod terkini ada)');
    semak(ralat.length === 0, 'Tiada ralat JavaScript' + (ralat.length ? ': ' + ralat.join(' | ') : ''));
    await ctx.close();
  }
  // waktu solat Mesir (kaedah ESA, dikira dalam telefon; tests/data/esa-mesir-2026.json daripada esa.gov.eg)
  console.log('\n== Waktu solat Mesir');
  {
    const ESA = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'esa-mesir-2026.json'), 'utf8')).tarikh;
    const ctx = await b.newContext({viewport: {width: 390, height: 844}, locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', serviceWorkers: 'block', permissions: ['geolocation'], geolocation: {latitude: 30.79, longitude: 31.0}, acceptDownloads: true});
    const panggilan = await apiTiruan(ctx); await ctx.addInitScript(() => localStorage.setItem('poket-penafian', '"ujian"'));
    const pg = await ctx.newPage(); const ralat = []; pg.on('pageerror', e => ralat.push(String(e)));
    await pg.goto(URL + '#/solat'); await pg.waitForSelector('#pilih-negeri');
    await pg.selectOption('#pilih-negeri', 'Mesir');
    const pilihan = await pg.evaluate(() => ({lbl: $('label[for="pilih-zon"]').textContent, n: $$('#pilih-zon option').length - 1, kaherah: [...$$('#pilih-zon option')].some(o => /Kaherah/.test(o.textContent))}));
    semak(pilihan.lbl === 'Bandar' && pilihan.n === 31 && pilihan.kaherah, `Mesir dalam senarai: label "Bandar", ${pilihan.n} bandar`);
    await pg.selectOption('#pilih-zon', 'MSR01'); await pg.waitForTimeout(250);
    const skrin = await pg.evaluate(() => ({zon: T.zon, lencana: $('.ks-atas .lencana').textContent, status: $('.status-solat').textContent, sub: $('.bar .sub, .bar small') ? $('.bar .sub, .bar small').textContent : '', jadual: $$('.jadual-bulan tbody tr').length,
      esa: !!$('a[href="https://www.esa.gov.eg/praytimes.aspx"]'), imsak: [...$$('.senarai-solat .nm')].some(e => e.textContent === 'Imsak')}));
    semak(skrin.zon === 'MSR01' && skrin.lencana === 'Kaedah Mesir' && /waktu Mesir \(GMT\+[23]\)/.test(skrin.status) && /esa\.gov\.eg/.test(skrin.status) && skrin.esa && !skrin.imsak && skrin.jadual >= 28,
      `Skrin Waktu Solat Kaherah: lencana, waktu Mesir, pautan jadual rasmi, jadual bulan, tiada Imsak (${skrin.status.slice(0, 60)}...)`);
    // ketepatan: kod JavaScript sebenar berbanding jadual rasmi ESA (10 tarikh, termasuk peralihan waktu musim panas)
    const banding = await pg.evaluate(ESA => {
      const K = ['fajr', 'syuruk', 'dhuhr', 'asr', 'maghrib', 'isha']; let jum = 0, sama = 0, maks = 0; const contoh = [];
      for (const z of ZON.values()) {
        if (!z.esa) continue;
        for (const [tk, baris] of Object.entries(ESA)) {
          const r = baris[z.esa]; if (!r) continue;
          const [y, m, d] = tk.split('-').map(Number), w = waktuHari(new Date(Date.UTC(y, m - 1, d, 10)), z.kod);
          K.forEach((k, i) => { const b = bahagianZon(w.t[k], 'Africa/Cairo'), e = Math.abs(b.j * 60 + b.mn - r[i]); jum++; sama += !e; maks = Math.max(maks, e); if (e > 1 && contoh.length < 3) contoh.push(`${z.ringkas} ${tk} ${k}`); });
        }
      }
      return {jum, sama, maks, contoh};
    }, ESA);
    semak(banding.jum >= 1700 && banding.maks <= 1 && banding.sama / banding.jum >= 0.97, `Mesir: ${banding.sama}/${banding.jum} waktu sama tepat dengan jadual rasmi ESA, beza maksimum ${banding.maks} minit` + (banding.contoh.length ? ': ' + banding.contoh.join(', ') : ''));
    const paparan = await pg.evaluate(() => { const w = waktuHari(new Date('2026-06-21T12:00:00+03:00')), x = waktuHari(new Date('2026-12-05T12:00:00+02:00'));
      return [fmtWaktu(w.t.dhuhr), fmtWaktu(w.t.isha), fmtWaktu(x.t.fajr), fmtWaktu(x.t.maghrib), isoZon(new Date('2026-12-05T23:30:00+02:00'))].join('|'); });
    semak(paparan === '12:57 PM|9:33 PM|5:04 AM|4:55 PM|2026-12-05', `Mesir: paparan dalam waktu Mesir termasuk musim panas (${paparan})`);
    semak(panggilan() === 0, 'Mesir: tiada panggilan ke pelayan JAKIM');
    // tarikh Hijri Mesir: jadual permulaan bulan Mesir (kandungan/hijri-mesir.yaml) berbanding lajur Hijri jadual ESA
    const ESA_HJ = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'esa-hijri-2026.json'), 'utf8')).tarikh;
    const hj = await pg.evaluate(ESA_HJ => {
      const salah = []; for (const [tk, [y, m, d]] of Object.entries(ESA_HJ)) { const [Y, M, DD] = tk.split('-').map(Number), x = hijri(new Date(Y, M - 1, DD), 'mesir'); if (x.y !== y || x.m !== m || x.d !== d) salah.push(`${tk}: ${x.d}/${x.m}/${x.y}`); }
      const zon = T.zon, puasa = z => { T.zon = z; const r = statusPuasa(new Date(2027, 2, 9)).ramadan; T.zon = zon; return r; };
      return {salah, n: Object.keys(ESA_HJ).length, auto: kawasanHijri(), rejabMsr: fmtHijri(hijri(new Date(2026, 11, 10), 'mesir')), rejabMy: fmtHijri(hijri(new Date(2026, 11, 11), 'malaysia')),
        syawal: fmtHijri(hijri(new Date(2027, 2, 9), 'mesir')), ramadanMy: hijri(new Date(2027, 2, 9), 'malaysia').m, puasaMsr: puasa('MSR01'), puasaMy: puasa('JHR01')};
    }, ESA_HJ);
    semak(!hj.salah.length && hj.auto === 'mesir', `Mesir: tarikh Hijri sama dengan jadual ESA pada ${hj.n} tarikh (2026)` + (hj.salah.length ? ': ' + hj.salah.slice(0, 3).join(', ') : ''));
    semak(hj.rejabMsr === '1 Rejab 1448H' && hj.rejabMy === '1 Rejab 1448H' && hj.syawal === '1 Syawal 1448H' && hj.ramadanMy === 9 && hj.puasaMsr === false && hj.puasaMy === true,
      `Mesir: permulaan bulan ikut Mesir (Rejab 10 Dis, Syawal 9 Mac 2027); Malaysia kekal (Rejab 11 Dis, 9 Mac masih Ramadan)`);
    await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(250);
    const widget = await pg.evaluate(() => { const t = q => $(q) ? $(q).textContent : ''; return {pil: t('.jam-solat'), zon: t('.jam-waktu .jz-tx'), sumber: t('.jam-waktu .jz-sumber')}; });
    semak(/waktu Mesir/.test(widget.pil) && widget.zon === 'Kaherah dan Giza, Mesir' && widget.sumber === 'Dikira ikut kaedah rasmi Mesir (ESA)' && !/MSR|[\u0600-\u06FF]/.test(widget.pil + widget.zon),
      `Utama: pil menyebut waktu Mesir; kawasan "${widget.zon}" dan sumber "${widget.sumber}" di bawah jalur waktu`);
    // kalendar telefon
    await pg.evaluate(() => { location.hash = '#/solat'; }); await pg.waitForTimeout(250);
    const [muat] = await Promise.all([pg.waitForEvent('download'), pg.click('text=Tambah ke kalendar telefon')]);
    const ics = fs.readFileSync(await muat.path(), 'utf8');
    semak((ics.match(/BEGIN:VEVENT/g) || []).length >= 140 && ics.includes('SUMMARY:Subuh (Kaherah)') && ics.includes('kaedah rasmi Mesir') && ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75), 'Mesir: fail kalendar .ics 30 hari');
    // kesan lokasi di Mesir (Tanta) tanpa pelayan JAKIM
    await pg.evaluate(() => { T.zon = ''; simpanT(); location.hash = '#/solat'; }); await pg.waitForTimeout(200);
    await pg.click('text=Kesan lokasi saya'); await pg.waitForTimeout(400);
    semak(await pg.evaluate(() => T.zon) === 'MSR05' && panggilan() === 0, 'Mesir: Kesan lokasi memilih bandar terdekat (Tanta) tanpa pelayan JAKIM');
    // kembali ke zon Malaysia: paparan dan data JAKIM seperti biasa
    await pg.evaluate(() => { T.zon = 'WLY01'; simpanT(); lukisSemula(); segarWaktu(); });   // hash sudah #/solat: lukis semula terus
    const balik = await pg.waitForFunction(() => $('.ks-atas .lencana') && $('.ks-atas .lencana').textContent === 'JAKIM', null, {timeout: 4000}).then(() => true, () => false);
    const kini = await pg.evaluate(() => ({lencana: $('.ks-atas .lencana').textContent, status: $('.status-solat').textContent, tz: tzZon(), bar: $('.bar') ? $('.bar').textContent : ''}));
    semak(balik && kini.tz === 'Asia/Kuala_Lumpur' && !/Mesir/.test(kini.status + kini.bar), `Selepas kembali ke WLY01: data JAKIM, tiada label Mesir (${kini.lencana}; ${kini.status.slice(0, 50)})`);
    semak(ralat.length === 0, 'Mesir: tiada ralat JavaScript' + (ralat.length ? ': ' + ralat.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }
  // tema warna (kandungan/tema.yaml -> poket.css / poket.js melalui tools/tema.py)
  console.log('\n== Tema warna, cerah dan gelap');
  for (const skema of ['light', 'dark']) {
    const ctx = await b.newContext({viewport: {width: 390, height: 844}, colorScheme: skema, locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', serviceWorkers: 'block'});
    await apiTiruan(ctx); await ctx.addInitScript(() => { if (!localStorage.getItem('poket-penafian')) localStorage.setItem('poket-penafian', '"ujian"'); });
    const pg = await ctx.newPage(); const ralat = [];
    pg.on('pageerror', e => ralat.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) ralat.push(m.text()); });
    const mod = skema === 'light' ? 'cerah' : 'gelap';
    await pg.goto(URL + '#/tetapan'); await pg.waitForSelector('.pilih-gaya');
    const ids = await pg.evaluate(() => TEMA.map(x => x.id));
    semak(await pg.evaluate(g => document.documentElement.hasAttribute('data-gelap') === g, skema === 'dark'), `Tema (${mod}): atribut data-gelap ikut mod telefon`);
    if (skema === 'light') {
      semak(ids.length >= 14 && ids[0] === 'asal' && await pg.locator('.gaya-b').count() === ids.length, `Tetapan: pemilih ${ids.length} tema dengan kad contoh`);
      semak(await pg.locator('.pilih-gaya').count() === 2 && (await pg.locator('.gaya-kumpulan').allTextContents()).join('|') === 'Warna|Pemandangan di skrin Utama', 'Tetapan: tema dikumpul kepada Warna dan Pemandangan');
      semak(await pg.getAttribute('html', 'data-gaya') === 'asal' && await pg.getAttribute('.gaya-b[aria-pressed="true"]', 'data-gaya-pilih') === 'asal', 'Tema lalai ialah Asal');
    }
    // kontras sebenar dalam pelayar (token yang benar-benar dipakai), limpahan dan teks ayat untuk setiap tema
    const kontras = () => pg.evaluate(() => {
      const cs = getComputedStyle(document.documentElement), v = k => cs.getPropertyValue('--' + k).trim();
      const L = hx => { const c = [1, 3, 5].map(i => parseInt(hx.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
      const k = (a, b) => { const [x, y] = [L(v(a)), L(v(b))].sort((p, q) => q - p); return (x + .05) / (y + .05); };
      return [['dakwat', 'kertas', 7], ['dakwat', 'muka', 7], ['kabur', 'muka', 4.5], ['hijau', 'muka', 4.5], ['hijau-dakwat', 'hijau', 4.5], ['atas-dinding', 'dinding', 4.5], ['ikon-dakwat', 'ikon-latar', 4.5]]
        .filter(([a, b, had]) => !(k(a, b) >= had)).map(([a, b]) => `${a}/${b} ${k(a, b).toFixed(2)} (${v(a)} atas ${v(b)})`);
    });
    const masalah = [];
    for (const id of ids) {
      await pg.evaluate(() => { location.hash = '#/tetapan'; }); await pg.waitForTimeout(120);
      await pg.click(`.gaya-b[data-gaya-pilih="${id}"]`); await pg.waitForTimeout(120);
      const ok = await pg.evaluate(id => document.documentElement.dataset.gaya === id && SIMPAN.baca('tetapan', {}).gaya === id && $('.gaya-b[aria-pressed="true"]').dataset.gayaPilih === id
        && $('meta[name="theme-color"]').content === getComputedStyle(document.documentElement).getPropertyValue('--meta').trim(), id);
      if (!ok) masalah.push(`${id}: tidak dipasang/disimpan`);
      const lemah = await kontras(); if (lemah.length) masalah.push(`${id}: kontras ${lemah.join(', ')}`);
      for (const r of ['#/', '#/yaasin', '#/doa/doa-arwah']) {
        await pg.evaluate(h => { location.hash = h; }, r); await pg.waitForTimeout(r === '#/yaasin' ? 450 : 180);
        const lebar = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (lebar > 0) masalah.push(`${id} ${r}: limpahan ${lebar}px`);
        if (r === '#/yaasin' && !/Amiri Quran/.test(await pg.evaluate(() => getComputedStyle($('#a36-1 .qr')).fontFamily))) masalah.push(`${id}: ayat tidak memakai Amiri Quran`);
        if (r === '#/') { const langit = await pg.locator('.langit').count(), pd = await pg.evaluate(id => !!TEMA.find(x => x.id === id).pd, id); if (langit !== (pd ? 1 : 0)) masalah.push(`${id}: pemandangan ${langit}`); }
      }
    }
    semak(!masalah.length, `${ids.length} tema (${mod}): dipasang dan disimpan, kontras teks >= 7 / 4.5, tiada limpahan di Utama, Yaasin dan Doa, ayat kekal Amiri Quran` + (masalah.length ? ': ' + masalah.slice(0, 4).join(' | ') : ''));
    // pilihan kekal selepas dibuka semula; skrip dalam index.html memasang tema sebelum app dilukis
    await pg.evaluate(() => { T.gaya = 'lazuardi'; simpanT(); location.hash = '#/'; }); await pg.reload(); await pg.waitForSelector('#skrin > *');
    semak(await pg.evaluate(() => document.documentElement.dataset.gaya === 'lazuardi'), `Tema (${mod}): pilihan kekal selepas app dibuka semula`);
    if (skema === 'dark') {
      // langit Sinematik
      await pg.evaluate(() => { T.gaya = 'sinematik'; simpanT(); pasangTema(); location.hash = '#/doa'; }); await pg.waitForTimeout(150);
      await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(250);
      const L = await pg.evaluate(() => ({bintang: $$('.langit .bintang').length, fasa: $('.langit').dataset.fasa, bulan: !!$('.langit-bulan svg'), aria: $('.langit').getAttribute('aria-hidden'),
        fon: getComputedStyle($('.jam .jj')).fontFamily, kedudukan: getComputedStyle($('.langit')).position}));
      semak(L.bintang === 26 && ['malam', 'fajar', 'siang', 'senja'].includes(L.fasa) && L.bulan && L.aria === 'true' && L.kedudukan === 'fixed', `Sinematik: langit di Utama (fasa ${L.fasa}, bintang, bulan, tersembunyi daripada pembaca skrin)`);
      semak(/Fraunces/.test(L.fon), 'Sinematik: jam besar memakai fon serif Fraunces');
      const fasa = await pg.evaluate(() => { const zon = T.zon; T.zon = ''; const t = (j, m) => fasaLangit(new Date(2026, 11, 4, j, m)); const r = [t(21, 30), t(4, 0), t(6, 30), t(11, 0), t(18, 45)].join(); T.zon = zon; return r; });
      semak(fasa === 'malam,malam,fajar,siang,senja', `Sinematik: fasa langit tanpa zon (${fasa})`);
      const fasaZon = await pg.evaluate(async () => { T.zon = 'WLY01'; await pastikanWaktu('WLY01'); const n = new Date(); return fasaLangit(new Date(n.getFullYear(), n.getMonth(), n.getDate(), 20, 15)); });
      semak(fasaZon === 'malam', 'Sinematik: fasa ikut waktu Isyak zon (8:15 PM selepas Isyak 8:09 PM = malam)');
      const bulan = await pg.evaluate(() => [1, 8, 15, 22, 29].map(d => svgBulan({d})));
      semak(new Set(bulan).size === 5 && bulan.every(s => !/NaN|undefined/.test(s)), 'Sinematik: rupa bulan berubah ikut hari bulan Hijri');
      await pg.evaluate(() => { location.hash = '#/doa'; }); await pg.waitForTimeout(150);
      semak(await pg.locator('.langit').count() === 0, 'Sinematik: langit hanya di skrin Utama');
      // pemandangan: kontras teks atas latar sebenar (piksel tangkapan skrin), setiap tema pemandangan dan setiap fasa langit
      await pg.emulateMedia({reducedMotion: 'reduce'});          // awan, bintang dan air pegun: gambar boleh diulang
      const pdTema = await pg.evaluate(() => TEMA.filter(x => x.pd).map(x => x.id)), lemahPd = [];
      for (const id of pdTema) {
        await pg.evaluate(id => { T.gaya = id; simpanT(); pasangTema(); location.hash = '#/tetapan'; }, id); await pg.waitForTimeout(80);
        await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(250);
        const info = await pg.evaluate(() => ({ada: !!$(`.langit.pd-${document.documentElement.dataset.pd}`), fon: getComputedStyle($('.jam .jj')).fontFamily}));
        if (!info.ada) lemahPd.push(`${id}: pemandangan tiada`); if (!/Fraunces/.test(info.fon)) lemahPd.push(`${id}: jam bukan Fraunces`);
        for (const fasa of ['malam', 'fajar', 'siang', 'senja']) {
          const kotak = await pg.evaluate(fasa => {
            $('.langit').dataset.fasa = fasa;
            const PILIH = '.grid-apl .apl-l, .jam-tarikh span, .jam-waktu .jz-tx, .jam-waktu .jz-sumber, .jam-amalan .ja-tx b, .jam-amalan .ja-tx span, .jam .jj, .kh-nama b, .kh-makna, .tz-tajuk, .tz-isi, .tz-amalan';
            const el = [...$$(PILIH)].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.top >= 0 && b.bottom <= innerHeight; });
            const r = el.map(e => { const b = e.getBoundingClientRect(); return {x: b.x, y: b.y, w: b.width, h: b.height, had: e.matches('.jj') ? 3 : 4.5, n: e.textContent.trim().slice(0, 14), warna: getComputedStyle(e).color}; });
            // sorok teks melalui helaian gaya, bukan gaya sebaris: jam, tarikh dan jalur waktu dilukis semula setiap minit, dan unsur baharu mesti kekal tersorok
            if (!$('#uji-sorok')) document.head.append(Object.assign(document.createElement('style'), {id: 'uji-sorok', textContent: PILIH + '{visibility:hidden!important}'}));
            return r;
          }, fasa);
          await pg.waitForTimeout(60);
          const png = await pg.screenshot();
          const r = await pg.evaluate(async ({b64, kotak}) => {
            const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
            const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
            const sk = img.width / innerWidth, f = x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4, L = ([r, g_, b]) => .2126 * f(r) + .7152 * f(g_) + .0722 * f(b);
            return kotak.map(k => {
              const d = g.getImageData(Math.round(k.x * sk), Math.round(k.y * sk), Math.max(1, Math.round(k.w * sk)), Math.max(1, Math.round(k.h * sk))).data, px = [];
              for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]);
              px.sort((a, b) => L(a) - L(b)); const bg = px[Math.floor(px.length * .9)];            // latar paling terang (persentil 90) di bawah teks
              const m = k.warna.match(/[\d.]+/g).map(Number), a = m[3] == null ? 1 : m[3], tx = [0, 1, 2].map(i => a * m[i] + (1 - a) * bg[i]);
              const [h1, h2] = [L(tx), L(bg)].sort((x, y) => y - x); return {n: k.n, k: (h1 + .05) / (h2 + .05), had: k.had};
            }).filter(x => x.k < x.had).map(x => `"${x.n}" ${x.k.toFixed(2)}`);
          }, {b64: png.toString('base64'), kotak});
          if (r.length) lemahPd.push(`${id}/${fasa}: ${r.slice(0, 3).join(', ')}`);
        }
      }
      semak(!lemahPd.length, `${pdTema.length} pemandangan x 4 fasa: teks Utama jelas atas latar sebenar (label >= 4.5, jam >= 3), jam Fraunces` + (lemahPd.length ? ': ' + lemahPd.slice(0, 5).join(' | ') : ''));
      await pg.emulateMedia({reducedMotion: null});
      await pg.evaluate(() => { const g = $('#uji-sorok'); if (g) g.remove(); T.gaya = 'sinematik'; simpanT(); pasangTema(); });
      await pg.emulateMedia({reducedMotion: 'reduce'}); await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(200);
      semak(await pg.evaluate(() => getComputedStyle($('.langit .bintang')).animationName === 'none' && getComputedStyle($('.langit-awan')).animationName === 'none'), 'Sinematik: bintang dan awan tidak bergerak jika telefon meminta kurangkan gerakan');
      await pg.emulateMedia({reducedMotion: null, media: 'print'});
      semak(await pg.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--kertas').trim().toUpperCase() === '#F3F5F1' && getComputedStyle($('.langit')).display === 'none'), 'Cetak: warna Asal cerah dipakai walaupun tema gelap, langit tidak dicetak');
      await pg.emulateMedia({media: null});
    }
    semak(ralat.length === 0, `Tema (${mod}): tiada ralat JavaScript` + (ralat.length ? ': ' + ralat.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }
  // Amalan harian (kandungan/amalan.yaml): tempoh ikut waktu solat zon, baris dalam widget jam, skrin #/amalan, tanda sudah
  // (Diari), peringatan lembut (kad / notifikasi senyap), fail .ics, Jumaat, tanpa zon, Mesir, carian. Jam tiruan Playwright.
  console.log('\n== Amalan harian');
  {
    const ctx = await b.newContext({viewport: {width: 390, height: 844}, locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', serviceWorkers: 'block', acceptDownloads: true});
    await apiTiruan(ctx); await ctx.addInitScript(() => { if (!localStorage.getItem('poket-penafian')) localStorage.setItem('poket-penafian', '"ujian"'); });
    const pg = await ctx.newPage(); const ralat = [];
    pg.on('pageerror', e => ralat.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) ralat.push(m.text()); });
    const masa = s => new Date(s + ':00+08:00');
    await pg.clock.install({time: masa('2026-12-21T22:05')});   // Isnin, selepas Isyak tiruan (8:09 PM) dan waktu tidur lalai (10:00 PM)
    await pg.goto(URL + '#/'); await pg.waitForSelector('.jam-amalan');
    await pg.evaluate(async () => { T.zon = 'WLY01'; T.amalanIngat = true; simpanT(); await pastikanWaktu('WLY01'); location.hash = '#/solat'; });
    await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(200);
    const baris = () => pg.evaluate(() => $('.jam-amalan').innerText.replace(/\s*\n\s*/g, ' | '));
    let br = await baris();
    semak(br.startsWith('Sebelum tidur | Al-Mulk, Ayat al-Kursi dan 4 lagi') && await pg.locator('.widget-jam > .jam-waktu + .jam-amalan[href="#/amalan"]').count() === 1, `Utama: baris amalan di bawah jalur waktu (${br})`);
    semak(await pg.evaluate(() => !D.kalendar.some(k => ['pagi', 'petang', 'tidur'].includes(k.id)) && D.amalan.senarai.length >= 15), 'Zikir pagi, petang dan bacaan sebelum tidur dipindah daripada kalendar.yaml ke amalan.yaml');
    // baris yang belum dibaca: kekal gelap dengan garis luar seperti kad Tazkirah, kilau sangat lembut setiap 5 s; tiada kilau jika kurangkan gerakan
    const sr = await pg.evaluate(() => { const e = $('.jam-amalan'), sb = getComputedStyle(e, '::before');
      return {kelas: e.classList.contains('belum'), garis: getComputedStyle(e).boxShadow, tz: getComputedStyle(e).boxShadow.includes('inset'), kilau: sb.animationName, tempoh: sb.animationDuration, bg: sb.backgroundImage}; });
    semak(sr.kelas && sr.tz && /rgba\(255, 255, 255, 0\.2\)/.test(sr.garis) && sr.kilau === 'silau' && sr.tempoh === '5s' && /rgba\(255, 255, 255, 0\.1\)/.test(sr.bg), `Utama: baris amalan yang belum dibaca bergaris luar (seperti kad Tazkirah) dan berkilau lembut setiap 5 saat (${sr.kilau} ${sr.tempoh})`);
    await pg.emulateMedia({reducedMotion: 'reduce'});
    const tenang = await pg.evaluate(() => getComputedStyle($('.jam-amalan'), '::before').display);
    await pg.emulateMedia({reducedMotion: null});
    semak(tenang === 'none', 'Kilau: tiada jika telefon memilih kurangkan gerakan');
    const kontrasBaris = await pg.evaluate(() => {   // teks putih atas baris lut sinar di atas dinding paling terang (--dinding-2), semasa rehat dan di puncak kilau
      const f = x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4, L = m => .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]);
      const ws = v => { const c = document.createElement('i'); c.style.color = v; document.body.append(c); const r = getComputedStyle(c).color.match(/[\d.]+/g).map(Number); c.remove(); return r; };
      const atas = (a, b) => { const t = a[3] == null ? 1 : a[3]; return [0, 1, 2].map(i => a[i] * t + b[i] * (1 - t)); };
      const k = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); }, lemah = [], asal = [T.gaya, T.tema];
      for (const t of TEMA.filter(x => !x.pd)) for (const tema of ['cerah', 'malam']) {   // tema pemandangan: ujian piksel atas latar sebenar
        T.gaya = t.id; T.tema = tema; pasangTema();
        const e = $('.jam-amalan'), din = ws(getComputedStyle(document.documentElement).getPropertyValue('--dinding-2').trim());
        const rehat = atas(getComputedStyle(e).backgroundColor.match(/[\d.]+/g).map(Number), din), puncak = atas([255, 255, 255, .1], rehat);
        for (const sel of ['.ja-tx b', '.ja-tx span']) { const tx = atas(getComputedStyle(e.querySelector(sel)).color.match(/[\d.]+/g).map(Number), puncak), kk = Math.min(k(tx, rehat), k(tx, puncak)); if (kk < 4.5) lemah.push(`${t.id}/${tema} ${sel}: ${kk.toFixed(2)}`); }
      }
      [T.gaya, T.tema] = asal; pasangTema(); return lemah;
    });
    semak(!kontrasBaris.length, 'Baris amalan: teks >= 4.5 atas dinding paling terang, juga di puncak kilau, dalam 6 tema warna x cerah/malam' + (kontrasBaris.length ? ': ' + kontrasBaris.slice(0, 4).join(' | ') : ''));
    const bn = await pg.evaluate(() => { dahAmalan = null; SIMPAN.buang('amalan-dah'); semakAmalan(); const e = $('#banner-amalan'); return e ? [e.getAttribute('role'), e.innerText] : null; });
    semak(bn && bn[0] === 'status' && bn[1].includes('Sebelum tidur') && bn[1].includes('Al-Mulk') && !(await pg.locator('.banner-solat').count()), 'Peringatan lembut: kad kecil (bukan amaran solat) pada waktu tidur 10:00 PM');
    semak(await pg.evaluate(() => { $('#banner-amalan').remove(); for (let i = 0; i < 4; i++) semakAmalan(); return !$('#banner-amalan'); }), 'Peringatan lembut: sekali sahaja bagi setiap tempoh');
    const notif = await pg.evaluate(async () => {
      const rekod = [], asalN = window.Notification;
      Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'hidden'});
      window.Notification = function (t, o) { rekod.push([t, o]); }; window.Notification.permission = 'granted';
      await beritahuAmalan('Pagi', 'Zikir pagi dan 10 ayat Al-Kahfi.');
      delete document.visibilityState; window.Notification = asalN;
      return rekod[0] ? {t: rekod[0][0], senyap: rekod[0][1].silent, tag: rekod[0][1].tag, url: rekod[0][1].data.url, kad: !!$('#banner-amalan')} : null;
    });
    semak(notif && notif.senyap === true && notif.tag === 'poket-amalan' && notif.url === '#/amalan' && !notif.kad, 'Peringatan lembut: notifikasi senyap apabila app di latar, sentuh membuka #/amalan');
    const ingat = await pg.evaluate(() => { const w = AM.waktu.find(x => x.id === 'malam'), p = tempohAmalan(w, '2026-12-21'), r = []; for (const t of ['22:00', '00:30', '20:30']) { T.tidur = t; r.push(fmtWaktu(masaIngat(p)) + ' ' + isoZon(masaIngat(p))); } T.tidur = '22:00'; simpanT();
      const pagi = masaIngat(tempohAmalan(AM.waktu.find(x => x.id === 'pagi'), '2026-12-22')); return [...r, fmtWaktu(pagi)].join(', '); });
    semak(ingat === '10:00 PM 2026-12-21, 12:30 AM 2026-12-22, 8:30 PM 2026-12-21, 6:08 AM', `Masa peringatan: waktu tidur pilihan (selepas tengah malam = esok) dan 20 minit selepas Subuh (${ingat})`);
    // skrin senarai
    await pg.evaluate(() => { bannerAmalan('Sebelum tidur', 'Ujian.'); location.hash = '#/amalan'; }); await pg.waitForTimeout(250);
    const sk = await pg.evaluate(() => ({kad: !!$('#banner-amalan'), sek: [...$$('.am-sek')].map(s => s.querySelector('h2').textContent + (s.classList.contains('aktif') ? '*' : '')), bil: $$('.am-sek.aktif .am-kad').length,
      mulk: $('#am-mulk .lencana').textContent, sq: !!$('#am-mulk a[href*="smart-quran"], #am-mulk a[href*="madcatworld"]'), dengar: !!$('#am-akhir-baqarah a[href="#/hafalan/akhir-baqarah"]'),
      waqiah: ($('#am-waqiah .am-awas') || {}).textContent || '', akta: $('.am-nota').textContent}));
    semak(!sk.kad && sk.sek[0] === 'Sebelum tidur*' && sk.bil === 7 && sk.sek.length === 6, `Skrin Amalan: tempoh sekarang di atas, 7 amalan sebelum tidur, 6 tempoh (${sk.sek.join(', ')})`);
    semak(sk.mulk === 'Hadis hasan' && sk.sq && sk.dengar && /da'if/.test(sk.waqiah) && /Silsilah/.test(sk.waqiah) && /Akta 326/.test(sk.akta), "Skrin Amalan: darjat, Smart Quran untuk Al-Mulk (teks tidak dimuatkan), audio Hafalan untuk Al-Baqarah, catatan da'if Al-Waqi'ah dipaparkan");
    semak(await pg.evaluate(() => { dahAmalan = null; SIMPAN.buang('amalan-dah'); semakAmalan(); return !$('#banner-amalan') && !!SIMPAN.baca('amalan-dah', {})['2026-12-21:malam']; }), 'Peringatan lembut: tiada kad jika senarai Amalan sudah di skrin');
    await pg.click('#am-mulk .am-sudah'); await pg.waitForTimeout(120);
    const rek = await pg.evaluate(() => [$('#am-mulk .am-sudah').getAttribute('aria-pressed'), JSON.stringify(diari().hari['2026-12-21'] || {})]);
    semak(rek[0] === 'true' && rek[1] === '{"am":{"mulk":[1325]}}', `Tanda sudah: direkod dalam Diari pada jam telefon (${rek[1]})`);
    await pg.click('#am-waqiah .am-ingat input'); await pg.waitForTimeout(100);
    semak(await pg.evaluate(() => T.amalan.waqiah === false && $('#am-waqiah').classList.contains('tak-dipilih')), 'Ingatkan saya: pilihan setiap amalan disimpan dalam tetapan');
    await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(150); br = await baris();
    semak(br === 'Sebelum tidur | Ayat al-Kursi, 2 ayat akhir Al-Baqarah dan 2 lagi', `Utama: amalan yang sudah ditanda atau tidak dipilih tidak disenaraikan (${br})`);
    await pg.evaluate(() => { location.hash = '#/amalan'; }); await pg.waitForTimeout(150);
    for (const id of ['ayat-kursi', 'akhir-baqarah', 'tiga-qul', 'doa-tidur']) { await pg.click(`#am-${id} .am-sudah`); await pg.waitForTimeout(60); }
    const roti_ = await pg.textContent('#roti');
    await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(150); br = await baris();
    semak(br === 'Sebelum tidur | Semua sudah dibaca. Alhamdulillah.' && roti_.includes('semua sudah dibaca') && await pg.locator('.jam-amalan.selesai:not(.belum)').count() === 1 && await pg.evaluate(() => getComputedStyle($('.jam-amalan'), '::before').animationName === 'none'), `Semua ditanda: baris tenang (tiada kilau) dan mesej Alhamdulillah (${br})`);
    await pg.evaluate(() => { location.hash = '#/amalan'; }); await pg.waitForTimeout(150); await pg.click('#am-doa-tidur .am-sudah'); await pg.waitForTimeout(80);
    semak(await pg.evaluate(() => $('#am-doa-tidur .am-sudah').getAttribute('aria-pressed') === 'false' && !(diari().hari['2026-12-21'].am || {})['doa-tidur']), 'Tanda sudah boleh dibatalkan');
    const [fail] = await Promise.all([pg.waitForEvent('download'), pg.click('text=Tambah ke kalendar telefon')]);
    const ics = fs.readFileSync(await fail.path(), 'utf8'), ev = ics.split('BEGIN:VEVENT').slice(1);
    const tidur = ev.find(e => e.includes('UID:amalan-2026-12-22-malam@poket-yaasin')) || '', khamis = ev.find(e => e.includes('UID:amalan-2026-12-24-malam-jumaat@poket-yaasin')) || '';
    semak(fail.suggestedFilename() === 'amalan-harian-2026-12-21.ics' && ev.length >= 85 && tidur.includes('DTSTART:20261222T140000Z') && tidur.includes('TRIGGER:PT0M') && /SUMMARY:Sebelum tidur: Al-Mulk\\, Ayat al-Kursi dan 3 lagi/.test(tidur.replace(/\r\n /g, '')) && !ics.includes("Al-Waqi'ah"),
      `Fail kalendar: ${ev.length} peringatan 30 hari, waktu tidur 10:00 PM, koma di-escape, amalan tidak dipilih tiada`);
    semak(/SUMMARY:Malam Jumaat: Yaasin\\, Al-Kahfi dan Selawat/.test(khamis.replace(/\r\n /g, '')) && khamis.includes('DTSTART:20261224T111800Z'), 'Fail kalendar: malam Jumaat 20 minit selepas Maghrib (7:18 PM)');
    // Diari
    await pg.evaluate(() => { location.hash = '#/diari/2026-12'; }); await pg.waitForTimeout(250);
    const di = await pg.evaluate(() => [!!$('.kal-sel[data-iso="2026-12-21"] .t-amalan'), $('.kal-petunjuk').textContent.includes('Amalan'), $('.kal-sel[data-iso="2026-12-21"]').getAttribute('aria-label')]);
    semak(di[0] && di[1] && di[2].includes('Amalan harian'), 'Diari: titik Amalan pada kalendar dan petunjuk');
    await pg.click('.kal-sel[data-iso="2026-12-21"]'); await pg.waitForTimeout(200);
    const lh = await pg.evaluate(() => [...$$('.helai .senarai-hari li')].map(x => x.textContent));
    semak(lh.includes('Surah Al-Mulk, 10:05 PM') && lh.length === 4, `Diari: helaian hari menyenaraikan amalan yang ditanda (${lh.length})`);
    await pg.click('.helai .senarai-hari li:has-text("Al-Mulk") .ib'); await pg.waitForTimeout(100);
    semak(await pg.evaluate(() => !diari().hari['2026-12-21'].am.mulk), 'Diari: rekod amalan boleh dipadam'); await pg.keyboard.press('Escape');
    // Khamis malam dan Jumaat
    await pg.clock.setSystemTime(masa('2026-12-24T19:30')); await pg.evaluate(() => { location.hash = '#/doa'; }); await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(150); br = await baris();
    semak(br === 'Malam Jumaat | Yaasin, Al-Kahfi dan Selawat', `Khamis selepas Maghrib: malam Jumaat (${br})`);
    await pg.clock.setSystemTime(masa('2026-12-24T22:30')); await pg.evaluate(() => { location.hash = '#/doa'; }); await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(150); br = await baris();
    semak(br.startsWith('Sebelum tidur, malam Jumaat | Yaasin, Al-Kahfi dan '), `Khamis sebelum tidur: tajuk gabungan (${br})`);
    await pg.clock.setSystemTime(masa('2026-12-25T07:10')); await pg.evaluate(() => { location.hash = '#/amalan'; }); await pg.waitForTimeout(200);
    await pg.click('#am-kahfi-jumaat .am-sudah'); await pg.waitForTimeout(100);
    semak((await pg.textContent('#am-kahfi-sepuluh .am-oleh').catch(() => '')).includes('bersama Al-Kahfi'), 'Jumaat: Al-Kahfi penuh dikira untuk 10 ayat awal dan akhir pagi itu');
    await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(150); br = await baris();
    semak(br === 'Pagi Jumaat | Selawat dan Zikir pagi', `Pagi Jumaat (${br})`);
    await pg.clock.setSystemTime(masa('2026-12-22T14:00')); await pg.evaluate(() => { location.hash = '#/doa'; }); await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(150); br = await baris();
    semak(br === 'Selepas Asar, 4:20 PM | Petang: Zikir petang' && await pg.locator('.jam-amalan.belum').count() === 0, `Antara tempoh: amalan seterusnya, tanpa kilau (${br})`);
    // tanpa zon: anggaran Kuala Lumpur, tiada notifikasi; zon Mesir: waktu ESA
    const tz = await pg.evaluate(() => { T.zon = ''; simpanT(); const n = new Date(); const r = [tempohAktif(n).length, waktuAmalan(isoZon(n)).sumber]; dahAmalan = null; SIMPAN.buang('amalan-dah'); semakAmalan(); return r; });
    await pg.evaluate(() => { location.hash = '#/doa'; }); await pg.evaluate(() => { location.hash = '#/'; }); await pg.waitForTimeout(150); br = await baris();
    semak(tz[0] === 0 && tz[1] === 'anggaran' && br.startsWith('Selepas Asar, ') && br.includes('(anggaran)'), `Tanpa zon: waktu anggaran ditanda (${br})`);
    await pg.evaluate(() => { location.hash = '#/amalan'; }); await pg.waitForTimeout(150);
    semak(await pg.evaluate(() => $('.am-skrin').textContent.includes('Belum pilih zon') && $('.kad-tetapan .suis').disabled), 'Tanpa zon: skrin meminta pilih zon, peringatan dimatikan');
    await pg.clock.setSystemTime(new Date('2026-12-21T20:30:00Z'));   // 10:30 PM Kaherah
    const mesir = await pg.evaluate(() => { T.zon = 'MSR01'; simpanT(); const n = new Date(), p = tempohAktif(n).find(x => x.w.id === 'malam'); return p ? [p.sumber, fmtWaktu(p.mula), isoZon(n)] : null; });
    semak(mesir && mesir[0] === 'esa' && mesir[2] === '2026-12-21', `Zon Mesir: tempoh malam ikut Isyak kiraan ESA (${mesir && mesir[1]}, waktu Mesir)`);
    await pg.evaluate(() => { T.zon = 'WLY01'; simpanT(); });
    // carian
    await pg.evaluate(() => { location.hash = '#/cari?q=al%20mulk'; }); await pg.waitForTimeout(250);
    const c1 = await pg.evaluate(() => [$('.kump-hasil h2').textContent, ($('.kump-hasil a.hasil-k') || {}).getAttribute?.('href')]);
    semak(c1[0].startsWith('Amalan harian') && c1[1] === '#/amalan?a=mulk', `Cari "al mulk": Amalan harian di atas (${c1.join(', ')})`);
    await pg.click('.kump-hasil a.hasil-k'); await pg.waitForTimeout(250);
    semak(await pg.locator('#am-mulk.sorot').count() === 1, 'Hasil carian membuka skrin Amalan dan menyerlahkan amalan itu');
    for (const [q, id] of [['surah waqiah', 'waqiah'], ['baca kahfi hari jumaat', 'kahfi-jumaat'], ['amalan sebelum tidur', '']]) {
      await pg.evaluate(q => { location.hash = '#/cari?q=' + encodeURIComponent(q); }, q); await pg.waitForTimeout(250);
      const hr = await pg.$$eval('a[href^="#/amalan"]', as => as.map(a => a.getAttribute('href')));
      semak(id ? hr.includes('#/amalan?a=' + id) : hr.length > 0, `Cari "${q}": ${id ? 'amalan ' + id : 'skrin Amalan harian'} ditemui`);
    }
    semak(ralat.length === 0, 'Amalan harian: tiada ralat JavaScript' + (ralat.length ? ': ' + ralat.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }
  // Kiblat, Mengingati arwah, Khatam keluarga, Hafal Doa (23 Dis 2026). Jam tiruan; penderia kompas disimulasi dengan acara sintetik.
  console.log('\n== Kiblat, arwah, khatam keluarga, hafal doa');
  {
    const buka = async (opt = {}) => { const ctx = await b.newContext(Object.assign({viewport: {width: 390, height: 844}, locale: 'ms-MY', timezoneId: 'Asia/Kuala_Lumpur', serviceWorkers: 'block', acceptDownloads: true, permissions: ['accelerometer', 'gyroscope', 'magnetometer']}, opt));
      await apiTiruan(ctx); await ctx.addInitScript(() => { if (!localStorage.getItem('poket-penafian')) localStorage.setItem('poket-penafian', '"ujian"'); }); return ctx; };
    const ctx = await buka(), pg = await ctx.newPage(), ralat = [];
    pg.on('pageerror', e => ralat.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) ralat.push(m.text()); });
    await pg.clock.install({time: new Date('2026-12-23T09:00:00+08:00')});
    await pg.goto(URL + '#/'); await pg.waitForSelector('.grid-apl');
    const pergi = async hsh => { await pg.evaluate(x => { location.hash = x; }, hsh); await pg.waitForTimeout(220); };
    semak(await pg.evaluate(() => ['kiblat', 'amalan', 'hafaldoa', 'khatam'].every(k => $(`.grid-apl .apl[data-apl="${k}"] svg`))), 'Utama: ikon Kiblat, Amalan, Hafal Doa dan Khatam dalam grid');
    // ---- Kiblat
    const sudut = await pg.evaluate(() => [arahKiblat(1.4927, 103.7414), arahKiblat(3.139, 101.6869), arahKiblat(30.0444, 31.2357), arahKiblat(21.4225, 39.8262 + 10), jarakKaabah(3.139, 101.6869)]);
    semak(Math.abs(sudut[0] - 292.97) < 0.05 && Math.abs(sudut[1] - 292.54) < 0.05 && Math.abs(sudut[2] - 136.14) < 0.05 && sudut[3] > 265 && sudut[3] < 275 && Math.abs(sudut[4] - 6974) < 15,
      `Kiblat: sudut bulatan besar Johor Bahru ${sudut[0].toFixed(1)}°, Kuala Lumpur ${sudut[1].toFixed(1)}°, Kaherah ${sudut[2].toFixed(1)}°; jarak KL ${Math.round(sudut[4])} km`);
    await pergi('#/kiblat');
    semak((await pg.textContent('.kb')).includes('perlu tahu lokasi') && await pg.locator('.kb a[href="#/solat"]').count() === 1, 'Kiblat tanpa zon: minta pilih zon atau guna lokasi telefon');
    await pg.evaluate(async () => { T.zon = 'JHR02'; simpanT(); await pastikanWaktu('JHR02'); }); await pergi('#/'); await pergi('#/kiblat');
    const kb = await pg.evaluate(() => { const z = ZON.get('JHR02'); return [$('.kb-sudut b').textContent, arahKiblat(z.lat, z.lon).toFixed(1) + '°', $('.kb-sudut span').textContent, $('.kb-status').textContent, !!$('.kb a[href="#/nota/kiblat"]')]; });
    semak(kb[0] === kb[1] && kb[2].includes('barat-barat laut') && kb[3].includes('Utara di atas') && kb[4], `Kiblat: sudut zon ${kb[0]}, arah dan pautan nota; tanpa kompas utara di atas`);
    await pg.click('.kb button:has-text("Hidupkan kompas")'); await pg.waitForTimeout(120);
    const hantar = (jenis, nilai) => pg.evaluate(([j, v]) => { const e = new Event(j === 'ios' ? 'deviceorientation' : 'deviceorientationabsolute'); if (j === 'ios') e.webkitCompassHeading = v; else { e.absolute = true; e.alpha = 360 - v; } for (let i = 0; i < 14; i++) window.dispatchEvent(e); }, [jenis, nilai]);
    await hantar('android', 293); await pg.waitForTimeout(350);
    const k1 = await pg.evaluate(() => [$('.kb').classList.contains('tepat'), $('.kb-status').textContent, $('.kb-mawar').style.transform]);
    semak(k1[0] && k1[1].includes('panduan kasar') && /rotate\((67|-293)/.test(k1[2]), `Kompas (Android): telefon menghala 293°, tanda Kaabah di atas, ditanda panduan kasar (${k1[2]})`);
    await hantar('ios', 200); await pg.waitForTimeout(350);
    semak(await pg.evaluate(() => !$('.kb').classList.contains('tepat') && $('.kb-status').textContent.includes('Pusingkan')), 'Kompas (iPhone, webkitCompassHeading): arah lain, tidak ditanda tepat');
    await pergi('#/');   // tinggalkan skrin: pendengar kompas dibuang
    semak(await pg.evaluate(() => { const e = new Event('deviceorientationabsolute'); e.absolute = true; e.alpha = 0; window.dispatchEvent(e); return bersihSkrin.length; }) >= 0 && ralat.length === 0, 'Kiblat: pendengar kompas dibersihkan apabila keluar skrin');
    await pg.evaluate(() => { T.zon = 'MSR01'; simpanT(); }); await pergi('#/kiblat');
    const ms = await pg.evaluate(() => { const z = ZON.get('MSR01'); return arahKiblat(z.lat, z.lon); });
    await pg.click('.kb button:has-text("Hidupkan kompas")'); await pg.waitForTimeout(120); await hantar('android', ms - 5); await pg.waitForTimeout(350);
    semak(Math.abs(ms - 136.1) < 0.6 && await pg.locator('.kb.tepat').count() === 1 && (await pg.textContent('.kb')).includes('Mesir'), `Kiblat Kaherah ${ms.toFixed(1)}°: bacaan magnet dibetulkan kira-kira 5° (anggaran deklinasi Mesir)`);
    await pg.evaluate(() => { T.zon = 'JHR02'; simpanT(); });
    await pergi('#/nota/kiblat');
    semak(/Istiwa A'zam/.test(await pg.textContent('#skrin')) && /panduan kasar/.test(await pg.textContent('#skrin')) && await pg.locator('#skrin a[href*="mufti.perak.gov.my"]').count() >= 1, 'Nota kiblat: kompas panduan kasar, semakan Istiwa A\'zam, sumber Jabatan Mufti Perak');
    // ---- Mengingati arwah
    const hj = await pg.evaluate(() => { const n = new Date(), h0 = hijri(n), A = mulaBulanHijri(h0.y - 5, h0.m); let t = tambahH(A.S, h0.d - 1); for (const dd of [0, 1, -1, 2, -2]) { const u = hijri(tambahH(t, dd)); if (u.y === h0.y - 5 && u.m === h0.m && u.d === h0.d) { t = tambahH(t, dd); break; } } const balik = hijri(t);
      ARWAH = [{n: 'Ahmad', b: 'Ali', j: 'l', t: '2020-12-23', k: 'm'}, {n: 'Fatimah', b: 'Hasan', j: 'p', t: isoTarikh(t), k: 'h'}, {n: 'Zainab', b: '', j: 'p', t: '2019-12-24', k: 'm'}, {n: 'Umar', b: '', j: 'l'}]; simpanArwah();
      return [ARWAH.map(x => { const u = ulangArwah(x); return u ? [u.hari, u.tahun, u.k] : null; }), `${balik.d}/${balik.m}/${balik.y}`, `${h0.d}/${h0.m}/${h0.y - 5}`]; });
    semak(JSON.stringify(hj[0]) === '[[0,6,"m"],[0,5,"h"],[1,7,"m"],null]' && hj[1] === hj[2], `Mengingati arwah: ulang tahun Masihi (6 tahun, hari ini), Hijri (5 tahun, hari ini), esok, dan tanpa tarikh (${JSON.stringify(hj[0])})`);
    await pergi('#/tahlil');
    const ia = await pg.evaluate(() => [$$('.ingat-arwah .ia-teks').length, $('.ingat-arwah').textContent, !!$('.ingat-arwah a[href="#/susunan/tahlil-ringkas"]'), $$('.senarai-arwah li').length]);
    semak(ia[0] === 3 && ia[1].includes('Hari ini genap 6 tahun Allahyarham Ahmad bin Ali') && ia[1].includes('genap 5 tahun Hijri Allahyarhamah Fatimah binti Hasan') && ia[1].includes('Esok genap 7 tahun Allahyarhamah Zainab') && /bila-bila masa/.test(ia[1]) && /bukan hari yang ada kelebihan khusus/.test(ia[1]) && ia[2] && ia[3] === 3,
      'Tahlil: kad Mengingati arwah (hari ini dan esok), nota bahawa tarikh hanya peringatan, pautan Tahlil ringkas, senarai tarikh');
    await pergi('#/');
    semak(await pg.locator('.widget .w-arwah').count() === 3 && (await pg.textContent('.widget .w-arwah')).includes('Mengingati arwah'), 'Utama: baris Mengingati arwah dalam "Untuk saat ini"');
    await pergi('#/tahlil'); await pg.click('.kad-nama button:has-text("Ubah nama")'); await pg.waitForTimeout(200);
    const ed = await pg.evaluate(() => [$$('.helai input[type="date"]').length, $$('.helai .arwah-t .jan').length]);
    await pg.fill('.helai #tk3', '2024-06-01'); await pg.waitForTimeout(100); await pg.click('.helai .arwah-l:nth-child(4) .arwah-t button:has-text("Ikut tarikh Masihi")'); await pg.click('.helai button:has-text("Simpan nama")'); await pg.waitForTimeout(200);
    const sv = await pg.evaluate(() => [JSON.stringify(ARWAH[3]), JSON.stringify(SIMPAN.baca('arwah', [])[3]), Object.keys(majlisDaripadaTemplat('tahlil-arwah').nama[0]).join()]);
    semak(ed[0] === 4 && ed[1] === 3 && sv[0] === '{"n":"Umar","b":"","j":"l","t":"2024-06-01","k":"m"}' && sv[0] === sv[1] && sv[2] === 'n,b,j', 'Nama arwah: tarikh meninggal dunia dan pilihan Hijri/Masihi disimpan; nama majlis tidak membawa tarikh');
    // ---- Khatam keluarga
    await pg.evaluate(() => { KELUARGA = normalKeluarga({nama: 'Keluarga Ujian', aktif: 'utama', ahli: [{id: 'utama', nama: 'Abah', peranan: 'abah'}, {id: 'ummi', nama: 'Ummi', peranan: 'ummi'}, {id: 'along', nama: 'Along', peranan: 'anak'}, {id: 'adik', nama: 'Adik', peranan: 'anak'}]}); simpanKeluarga(); });
    await pergi('#/khatam');
    semak(await pg.locator('button:has-text("Mula khatam keluarga")').count() === 1, 'Khatam keluarga: skrin permulaan');
    await pg.click('button:has-text("Mula khatam keluarga")'); await pg.waitForTimeout(200);
    semak(await pg.evaluate(() => [...$$('.helai .ktm-baris input')].map(i => i.value).join()) === 'Abah,Ummi,Along,Adik', 'Khatam: borang diisi dengan nama profil keluarga');
    await pg.click('.helai button:has-text("Agih 30 juzuk")'); await pg.waitForTimeout(250);
    const k0 = await pg.evaluate(() => { const k = khatam(); return [k.ahli.map(a => a.j.length).join(), k.ahli[0].j[0], k.ahli[3].j[6], k.saya, $$('.ktm-j').length, $('.ktm-ahli.saya h3').textContent]; });
    semak(k0[0] === '8,8,7,7' && k0[1] === 1 && k0[2] === 30 && k0[3] === 0 && k0[4] === 30 && k0[5].includes('Abah'), `Khatam: 30 juzuk diagih 8, 8, 7, 7 mengikut turutan; bahagian telefon ini ditanda (${k0[0]})`);
    for (const n of [1, 2, 9]) { await pg.click(`.ktm-j[aria-label^="Juzuk ${n}"]`); await pg.waitForTimeout(60); }
    await pg.click('.ktm-j[aria-label^="Juzuk 9,"]'); await pg.waitForTimeout(60);   // batal
    const k1b = await pg.evaluate(() => [Object.keys(khatam().siap).join(), $('.ktm-kira').textContent, $('.ktm-ahli.saya > p.kecil').textContent, !!$('a[href*="smart-quran"], a[href*="madcatworld"]')]);
    semak(k1b[0] === '1,2' && k1b[1].includes('2 daripada 30') && k1b[2].includes('Juzuk 3 bermula pada Surah Al-Baqarah ayat 253') && k1b[3], `Khatam: tanda dan batal juzuk; juzuk seterusnya dengan surah, ayat dan muka surat; pautan Smart Quran (${k1b[2]})`);
    await pg.click('button:has-text("Kongsi agihan dan kemajuan")'); await pg.waitForTimeout(250);
    const kg = await pg.evaluate(() => { const k = khatam(), kod = kodKhatam(k), d = bacaKodKhatam(kod); return [!!$('.helai .qr-kotak svg'), kod.length, JSON.stringify(d.k.ahli) === JSON.stringify(k.ahli), d.dari, Object.keys(d.k.siap).join(), teksKhatam(k)]; });
    semak(kg[0] && kg[1] < 600 && kg[2] && kg[3] === 'Abah' && kg[4] === '1,2' && kg[5].includes('Abah: juzuk 1 hingga 8 (selesai 1 hingga 2)') && kg[5].includes('Adik: juzuk 24 hingga 30'), `Khatam: kod QR dan pautan (${kg[1]} aksara) membawa agihan dan kemajuan; teks untuk WhatsApp`);
    await pg.keyboard.press('Escape');
    const kodAbah = await pg.evaluate(() => kodKhatam(khatam()));
    // telefon kedua (Ummi) menyertai melalui pautan, menanda juzuk 9 dan 10, dan mengongsi semula
    const ctx2 = await buka(), pg2 = await ctx2.newPage(); const ralat2 = []; pg2.on('pageerror', e => ralat2.push(String(e)));
    await pg2.goto(URL + '#/khatam/k/' + kodAbah); await pg2.waitForSelector('button:has-text("Sertai khatam ini")');
    semak((await pg2.textContent('#skrin')).includes('2 daripada 30 juzuk sudah selesai') && (await pg2.textContent('.bar, header')).includes('Dikongsi oleh Abah'), 'Khatam: telefon lain membuka pautan dan melihat agihan sebelum menyertai');
    await pg2.click('.cip:has-text("Ummi")'); await pg2.click('button:has-text("Sertai khatam ini")'); await pg2.waitForSelector('.ktm-ahli.saya');
    await pg2.click('.ktm-j[aria-label^="Juzuk 9"]'); await pg2.waitForTimeout(80); await pg2.click('.ktm-j[aria-label^="Juzuk 10"]'); await pg2.waitForTimeout(80);
    const k2 = await pg2.evaluate(() => [khatam().saya, $('.ktm-ahli.saya h3').textContent, Object.keys(khatam().siap).join(), kodKhatam(khatam())]);
    semak(k2[0] === 1 && k2[1].includes('Ummi') && k2[2] === '1,2,9,10' && ralat2.length === 0, 'Khatam: telefon kedua menyertai sebagai Ummi dengan kemajuan sedia ada, kemudian menanda juzuknya');
    await ctx2.close();
    await pergi('#/khatam/k/' + k2[3]); await pg.waitForTimeout(250);
    const k3 = await pg.evaluate(() => [location.hash, Object.keys(khatam().siap).join(), khatam().saya, $('#roti').textContent]);
    semak(k3[0] === '#/khatam' && k3[1] === '1,2,9,10' && k3[2] === 0 && k3[3].includes('2 juzuk baharu') && k3[3].includes('Ummi'), `Khatam: membuka pautan Ummi menggabungkan kemajuan tanpa menukar bahagian telefon ini (${k3[3]})`);
    await pergi('#/khatam/k/bukan-kod-sah');
    semak((await pg.textContent('#skrin')).includes('rosak atau tidak lengkap'), 'Khatam: pautan rosak ditolak dengan mesej');
    await pergi('#/');
    semak((await pg.textContent('.widget')).includes('4 daripada 30 juzuk selesai; bahagian Abah: juzuk 3 seterusnya'), 'Utama: baris khatam keluarga dengan juzuk seterusnya');
    const sandar = await pg.evaluate(() => { const asal = khatam(), n = normalKhatam(JSON.parse(JSON.stringify(asal))); return [KUNCI_ASAS.includes('khatam'), JSON.stringify(n) === JSON.stringify(asal), normalKhatam({id: 'abcd12', ahli: [{n: 'A', j: [1, 2]}]}) === null]; });
    semak(sandar.every(Boolean), 'Khatam: termasuk dalam sandaran; data rosak (agihan tidak lengkap) ditolak');
    await pg.evaluate(() => { const k = khatam(); for (let n = 1; n <= 29; n++) k.siap[n] = '2026-12-23'; simpanKhatam(k); }); await pergi('#/khatam');
    await pg.click('.ktm-j[aria-label^="Juzuk 30"]'); await pg.waitForTimeout(200);
    semak((await pg.textContent('.ktm-selesai')).includes('30 juzuk selesai') && await pg.locator('button:has-text("Pusingan baharu")').count() === 1, 'Khatam: 30 juzuk selesai, mesej Alhamdulillah dan pilihan pusingan baharu');
    // ---- Hafal Doa
    await pergi('#/hafal-doa');
    const h0 = await pg.evaluate(() => [HD_SEMUA.length, $$('.hd-kad').length, HD_SEMUA.every(id => ['Sahih', 'Hasan', 'Al-Quran'].includes(cariDoa(id).s.d)), $$('.hd-ahli .cip').length, $('.hd-kira').textContent]);
    semak(h0[0] === 21 && h0[1] === 21 && h0[2] && h0[3] === 4 && h0[4].includes('0 daripada 21'), 'Hafal Doa: 21 doa pendek (Sahih, Hasan atau Al-Quran sahaja) dalam 8 kumpulan, cip setiap profil');
    await pg.click('#hd-doa-makan-sebelum .hd-status button:has-text("Sudah hafal")'); await pg.click('#hd-doa-tidur .hd-status button:has-text("Sedang belajar")'); await pg.waitForTimeout(120);
    const h1 = await pg.evaluate(() => [JSON.stringify(diari().hd), $('.hd-kira').textContent, $('#hd-doa-makan-sebelum').classList.contains('hafal'), $('#hd-doa-makan-sebelum .hd-tajuk').getAttribute('href'), JSON.stringify(normalDiari(JSON.parse(JSON.stringify(diari()))).hd) === JSON.stringify(diari().hd)]);
    semak(h1[0] === '{"makan-sebelum":[2,"2026-12-23"],"tidur":[1,"2026-12-23"]}' && h1[1].includes('1 daripada 21') && h1[1].includes('1 sedang dipelajari') && h1[2] && h1[3] === '#/doa/makan-sebelum' && h1[4], `Hafal Doa: status direkod dalam diari ahli (${h1[0]})`);
    await pg.click('.hd-ahli .cip:has-text("Adik")'); await pg.waitForTimeout(250);
    const h2 = await pg.evaluate(() => [ahliAktif().nama, $('.hd-kira').textContent, kiraHafalDoa(diariAhli('utama'))]);
    semak(h2[0] === 'Adik' && h2[1].includes('0 daripada 21') && h2[2] === 1, 'Hafal Doa: rekod berasingan bagi setiap ahli');
    await pergi('#/keluarga');
    const kl = await pg.evaluate(() => [...$$('.am-pautan-k')].map(a => a.getAttribute('href') + ' ' + a.textContent).join(' | '));
    semak(kl.includes('#/khatam') && kl.includes('30 daripada 30 juzuk selesai') && kl.includes('#/hafal-doa') && kl.includes('Abah 1/21') && kl.includes('Adik 0/21'), 'Keluarga: pautan Khatam keluarga dan Hafal Doa dengan kemajuan setiap ahli');
    for (const [q, href] of [['arah kiblat', '#/kiblat'], ['khatam keluarga', '#/khatam'], ['hafal doa anak', '#/hafal-doa'], ['kompas', '#/kiblat']]) {
      await pergi('#/cari?q=' + encodeURIComponent(q)); await pg.waitForTimeout(120);
      semak((await pg.$$eval('#skrin a', as => as.map(a => a.getAttribute('href')))).some(x => x === href || (href === '#/kiblat' && x && x.startsWith('#/nota/kiblat'))), `Cari "${q}": ${href} ditemui`);
    }
    semak(ralat.length === 0, 'Kiblat, arwah, khatam, hafal doa: tiada ralat JavaScript' + (ralat.length ? ': ' + ralat.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }
  // luar talian (service worker)
  console.log('\n== Luar talian');
  const ctx = await b.newContext({viewport: {width: 390, height: 844}});
  const pg = await ctx.newPage(); await pg.goto(URL); await pg.waitForSelector('#skrin > *');
  await pg.evaluate(() => navigator.serviceWorker.ready); await pg.waitForTimeout(800);
  await ctx.setOffline(true); await pg.reload(); await pg.waitForSelector('#skrin > *', {timeout: 5000}).catch(() => {});
  semak(await pg.locator('.grid-apl').count() === 1, 'App dibuka tanpa internet selepas lawatan pertama');
  await pg.evaluate(() => { location.hash = '#/yaasin'; }); await pg.waitForTimeout(400);
  semak(await pg.locator('.ayat').count() === 83, 'Yaasin (83 ayat) tersedia tanpa internet');
  await b.close(); srv.close();
  console.log(gagal ? `\n${gagal} semakan GAGAL` : '\nSemua semakan lulus'); process.exit(gagal ? 1 : 0);
})();
