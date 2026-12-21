#!/usr/bin/env python3
"""Semak setiap frasa Arab doa bersumberkan hadis terhadap teks hadis asal (pangkalan sunnah.com, pakej npm `hadith`).

    python3 tools/semak_hadis.py          # laporan ringkas
    python3 tools/semak_hadis.py -v       # tunjuk setiap frasa

Rujukan diambil daripada medan sumber.ruj, cth. "Sahih al-Bukhari, no. 6369", "Sahih Muslim, no. 918a",
"Sunan Abi Dawud, no. 5095", "Jami' at-Tirmizi, no. 3433", "Sunan Ibn Majah, no. 925", "Hisn al-Muslim no. 120".
Frasa dianggap sepadan jika kerangka hurufnya (tanpa baris) terkandung dalam teks hadis.
"""
import re, sys, io, sqlite3, tarfile, unicodedata, urllib.request
from pathlib import Path
import yaml

ROOT = Path(__file__).resolve().parent.parent
DBP = ROOT / 'tools' / 'sumber' / 'hadith.db'
URL = 'https://registry.npmjs.org/hadith/-/hadith-1.3.0.tgz'

KOL = [(r'Sahih al-Bukhari', 1), (r'Sahih Muslim', 2), (r"Sunan an-Nasa'i", 3), (r'Sunan Abi Dawud', 10),
       (r"Jami' at-Tirmizi", 30), (r'Sunan Ibn Majah', 38), (r"Muwatta' Malik", 40), (r'Musnad Ahmad', 50),
       (r'Riyad as-Salihin', 110), (r'Mishkat al-Masabih', 113), (r'Al-Adab al-Mufrad', 115), (r'Hisn al-Muslim', 300)]
RE_RUJ = re.compile(r'(' + '|'.join(re.escape(k) for k, _ in KOL) + r'),? no\.? ?(\d+)([a-z]?)')
RE_RUJ_NOTA = re.compile(r'(' + '|'.join(re.escape(k) for k, _ in KOL) + r'),? (?:no\.? ?)?(\d+)([a-z]?)\b')

def pastikan_db():
    if DBP.exists(): return
    print('Memuat turun pangkalan hadis (~38 MB)…', flush=True)
    data = urllib.request.urlopen(URL, timeout=300).read()
    with tarfile.open(fileobj=io.BytesIO(data)) as tf:
        DBP.parent.mkdir(parents=True, exist_ok=True)
        DBP.write_bytes(tf.extractfile('package/data/hadith.db').read())

def norm(s):
    s = unicodedata.normalize('NFKC', s or '')
    s = ''.join(ch for ch in s if unicodedata.category(ch) not in ('Mn', 'Cf') and ch not in 'ـ‏‎')
    s = s.translate(str.maketrans({'أ':'ا','إ':'ا','آ':'ا','ٱ':'ا','ى':'ي','ی':'ي','ة':'ه','ؤ':'و','ئ':'ي','ء':''}))
    s = re.sub(r'[^ء-ي ]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()

def main():
    verbose = '-v' in sys.argv
    pastikan_db()
    db = sqlite3.connect(DBP)
    def teks(cid, no, huruf):
        nos = [f'{no} {huruf}', f'{no}{huruf}', no] if huruf else [no]
        for n in nos:
            rows = db.execute("select c6,c7,c8 from hadith_content where c1=? and (c4=? or c4 like ?)", (cid, n, n + ',%')).fetchall()
            if rows: return ' '.join(norm(' '.join(x or '' for x in r)) for r in rows), n
        return None, None
    jumlah = lulus = 0; masalah = []; dilangkau = []
    for fp in sorted((ROOT / 'kandungan' / 'doa').glob('*.yaml')):
        for d in yaml.safe_load(fp.read_text(encoding='utf-8')) or []:
            s = d.get('sumber') or {}
            if s.get('jenis') not in ('hadis', 'athar'): continue
            if s.get('semak') is False:
                dilangkau.append(d['id']); continue
            kecuali = {norm(x) for x in s.get('semak_kecuali') or []}
            refs = [(dict(KOL)[m.group(1)], m.group(2), m.group(3)) for m in RE_RUJ.finditer(s.get('ruj', ''))]
            if not refs:
                masalah.append(f"{d['id']}: tiada rujukan berformat (ruj={s.get('ruj')!r})"); continue
            korpus = []
            for cid, no, h in refs:
                t, n = teks(cid, no, h)
                if t is None: masalah.append(f"{d['id']}: rujukan tidak ditemui dalam pangkalan: kol {cid} no {no}{h}")
                else: korpus.append(t)
            if not korpus: continue
            semua = ' '.join(korpus)
            bah = d.get('bahagian') or [d]
            for b in bah:
                if not b.get('teks'): continue
                for fr in str(b['teks']).split('|'):
                    jumlah += 1
                    n = norm(fr)
                    if n in kecuali:
                        lulus += 1; continue
                    if n and n in semua:
                        lulus += 1
                        if verbose: print('  ✓', d['id'], fr.strip())
                    else:
                        masalah.append(f"{d['id']}: frasa tidak ditemui dalam hadis → {fr.strip()}")
    print(f'Frasa disemak: {jumlah}, sepadan: {lulus} (termasuk pengecualian bernota)')
    if dilangkau: print('Dilangkau (sumber bukan kitab hadis dalam pangkalan):', ', '.join(dilangkau))
    # Rujukan bernombor dalam nota dan pesan kalendar (cth. "Sahih Muslim 1144b", "Sahih al-Bukhari no. 935") mesti wujud.
    rn = rl = 0
    for nama in ('nota.yaml', 'kalendar.yaml'):
        teks_fail = (ROOT / 'kandungan' / nama).read_text(encoding='utf-8')
        for m in RE_RUJ_NOTA.finditer(teks_fail):
            rn += 1
            t, _ = teks(dict(KOL)[m.group(1)], m.group(2), m.group(3))
            if t is None: masalah.append(f'{nama}: rujukan tidak ditemui dalam pangkalan: {m.group(0)}')
            else: rl += 1
    print(f'Rujukan hadis dalam nota dan kalendar: {rn}, ditemui: {rl}')
    gagal_tz = semak_tazkirah(db)
    if masalah:
        print('\nUntuk semakan manusia (mungkin variasi lafaz yang disengajakan — lihat nota doa):')
        for m in masalah: print(' -', m)
    if gagal_tz:
        print('\nTAZKIRAH/AMALAN PERLU DIBETULKAN (rujukan mesti tepat kerana tiada teks hadis dipaparkan untuk dibandingkan):')
        for m in gagal_tz: print(' -', m)
        return 1
    return 0

def gred_pangkalan(db, urn, c13):
    """Darjat pangkalan sebagai (gred, penilai) huruf kecil: darjat Inggeris (cth. "Hasan (Darussalam)"); jika kosong
    (cth. Mishkat al-Masabih), darjat Arab (cth. "حسن (الألباني)" = hasan, al-albani). ('', '') jika tiada atau belum dinilai."""
    en = (db.execute('select c7 from hadith_en_content where c0=?', (urn,)).fetchone() or ('',))[0] or ''
    g = re.fullmatch(r'(.*?)\s*\((.*?)\)', en.strip())
    if g: return g.group(1).strip().lower(), g.group(2).strip().lower()
    ar = re.sub('[\u064b-\u065f\u0670]', '', c13 or '').replace('أ', 'ا').replace('إ', 'ا').strip()
    g = re.fullmatch(r'(.*?)\s*\((.*?)\)', ar)
    if not g: return '', ''
    kata, penilai = g.group(1), g.group(2)
    gred = 'hasan sahih' if 'حسن صحيح' in kata else 'sahih' if 'صحيح' in kata else 'hasan' if 'حسن' in kata else "da'if" if 'ضعيف' in kata else ''
    nama = {'الالباني': 'al-albani', 'دار السلام': 'darussalam'}.get(penilai.strip(), penilai.strip())
    return (gred, nama) if gred else ('', '')

def semak_rujukan_fail(db, fail, label, darjat_wajib):
    """Setiap rujukan hadis dalam kandungan/<fail> mesti (1) wujud dalam pangkalan, (2) memakai penomboran sunnah.com
    (pangkalan kadang-kadang menyimpan nombor cetakan lain: rujukan Inggerisnya tidak bermula dengan "Koleksi, nombor"),
    dan (3) jika darjat ditulis, sama dengan darjat dalam pangkalan (cth. "hasan menurut Darussalam" = "Hasan
    (Darussalam)"; Mishkat: darjat Arab al-Albani). darjat_wajib(x): darjat wajib bagi hadis selain Sahihain."""
    p = ROOT / 'kandungan' / fail
    if not p.exists(): return []
    data = yaml.safe_load(p.read_text(encoding='utf-8')) or {}
    re_ruj = re.compile(r'(' + '|'.join(re.escape(k) for k, _ in KOL) + r') (\d+)([a-z]?)(?: \((.+?) menurut (.+?)\))?')
    def baris(cid, no, huruf):   # padanan tepat sahaja: Muslim bernombor huruf mesti disertakan hurufnya
        for n in ([f'{no} {huruf}', f'{no}{huruf}'] if huruf else [no]):
            r = db.execute("select c0, c4, c13 from hadith_content where c1=? and (c4=? or c4 like ?)", (cid, n, n + ',%')).fetchone()
            if r: return r
        return None
    gagal, jumlah, sah = [], 0, 0
    for x in data.get('senarai') or []:
        for r in x.get('rujukan') or []:
            if not isinstance(r, str) or r.startswith('ayat '): continue
            jumlah += 1
            tag = f"{label} {x.get('id')}: {r}"
            m = re_ruj.fullmatch(r.strip())
            if not m: gagal.append(f'{tag}: format tidak dikenali'); continue
            cid = dict(KOL)[m.group(1)]
            row = baris(cid, m.group(2), m.group(3))
            if not row: gagal.append(f'{tag}: tidak ditemui dalam pangkalan (Muslim: sertakan huruf, cth. 1016c)'); continue
            urn, c4, c13 = row
            ruj = (db.execute('select c8 from hadith_en_content where c0=?', (urn,)).fetchone() or ('',))[0] or ''
            b1 = (ruj.strip().splitlines() or [''])[0].strip()
            if not re.fullmatch(r'[^,]+, ' + re.escape(c4), b1):
                gagal.append(f'{tag}: nombor pangkalan "{c4}" bukan penomboran sunnah.com (rujukan: {b1!r}); cari nombor sunnah.com yang betul'); continue
            gred, penilai = gred_pangkalan(db, urn, c13)
            if m.group(4):
                if gred != m.group(4).lower() or penilai != m.group(5).lower():
                    gagal.append(f'{tag}: darjat berbeza dengan pangkalan ({f"{gred} menurut {penilai}" if gred else "tiada darjat"})'); continue
            elif cid not in (1, 2) and darjat_wajib(x):
                gagal.append(f'{tag}: darjat tidak dinyatakan (pangkalan: {f"{gred} menurut {penilai}" if gred else "tiada"})'); continue
            sah += 1
    print(f'Rujukan hadis dalam {label}: {jumlah}, sah (wujud, penomboran sunnah.com, darjat): {sah}')
    return gagal

def semak_tazkirah(db):
    """Tazkirah (hadis sahih/hasan sahaja, darjat wajib selain Sahihain) dan amalan harian (darjat wajib bagi amalan
    berstatus sahih/hasan; amalan daif/umum boleh merujuk riwayat tanpa penilaian dalam sumber, diterangkan dalam catatan)."""
    return (semak_rujukan_fail(db, 'tazkirah.yaml', 'tazkirah', lambda x: True)
            + semak_rujukan_fail(db, 'amalan.yaml', 'amalan', lambda x: x.get('status') in ('sahih', 'hasan')))

if __name__ == '__main__':
    sys.exit(main())
