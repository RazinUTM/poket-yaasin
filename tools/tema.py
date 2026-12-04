#!/usr/bin/env python3
"""Tema warna Usrati: kandungan/tema.yaml -> blok CSS dalam docs/app/poket.css dan senarai TEMA dalam docs/app/poket.js.

    python3 -I tools/tema.py           # semak kontras, kemudian tulis kedua-dua blok
    python3 -I tools/tema.py --semak   # semak kontras dan pastikan blok dalam fail sudah terkini (tidak menulis)

Kontras dikira mengikut WCAG 2.x (nisbah luminans relatif). Ambang dipilih untuk pengguna warga emas:
teks utama >= 7 (AAA), teks kecil, pautan dan butang >= 4.5 (AA), penanda emas dan ikon >= 3.
Warna rgba() (dok) tidak disemak kerana ia lut sinar di atas dinding.
"""
import json, re, sys
from pathlib import Path
import yaml

ROOT = Path(__file__).resolve().parent.parent
SUMBER = ROOT / 'kandungan/tema.yaml'
CSS = ROOT / 'docs/app/poket.css'
JS = ROOT / 'docs/app/poket.js'
MULA, TAMAT = '/* TEMA:MULA', '/* TEMA:TAMAT */'

TOKEN = ['kertas', 'muka', 'muka-2', 'dakwat', 'kabur', 'garis', 'hijau', 'hijau-dalam', 'hijau-lembut', 'hijau-dakwat',
         'emas', 'emas-lembut', 'emas-dakwat', 'dinding', 'dinding-2', 'dinding-3', 'atas-dinding',
         'ikon-latar', 'ikon-dakwat', 'ikon-yaasin', 'dok', 'meta']
# (teks, latar, ambang, sebab)
PASANGAN = [
    ('dakwat', 'kertas', 7, 'teks utama'), ('dakwat', 'muka', 7, 'teks dalam kad'), ('dakwat', 'muka-2', 4.5, 'teks atas latar lembut'),
    ('kabur', 'kertas', 4.5, 'teks kecil'), ('kabur', 'muka', 4.5, 'teks kecil dalam kad'),
    ('hijau', 'muka', 4.5, 'pautan dalam kad'), ('hijau', 'kertas', 4.5, 'pautan'), ('hijau', 'hijau-lembut', 4.5, 'pilihan aktif'),
    ('hijau-dakwat', 'hijau', 4.5, 'teks butang utama'),
    ('emas-dakwat', 'emas-lembut', 4.5, 'teks atas latar emas'), ('emas', 'muka', 3, 'penanda emas'),
    ('atas-dinding', 'dinding', 4.5, 'teks skrin Utama'), ('atas-dinding', 'dinding-2', 4.5, 'teks skrin Utama (terang)'),
    ('atas-dinding', 'dinding-3', 4.5, 'teks skrin Utama (gelap)'),
    ('ikon-dakwat', 'ikon-latar', 4.5, 'ikon aplikasi'), ('#D9B45E', 'ikon-yaasin', 3, 'glif emas ikon Yaasin'),
]
# Lencana darjat hadis: warna makna (sahih hijau, da'if merah ...) dikekalkan dalam semua tema kecuali b-quran = warna utama.
LENCANA = {
    'cerah': {'b-sahih': '#2F6B3C', 'b-hasan': '#2E5F86', 'b-beza': '#8A5F0E', 'b-dhaif': '#8E3B3B', 'b-ulama': '#5A5786'},
    'gelap': {'b-sahih': '#86C694', 'b-hasan': '#8DB7DE', 'b-beza': '#E0B060', 'b-dhaif': '#E39B9B', 'b-ulama': '#B4B1E3'},
}
KUMPULAN = ('warna', 'pemandangan')
# Pemandangan yang dilukis oleh pemandangan() dalam poket.js (gaya .pd-* dalam poket.css). Tambah di sana dahulu sebelum di sini.
PEMANDANGAN = ('langit', 'angkasa', 'pantai', 'air-terjun', 'hutan', 'sawah', 'gunung', 'gurun')
HEX = re.compile(r'#[0-9A-Fa-f]{6}')
RGBA = re.compile(r'rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(0|1|0?\.\d+)\s*\)')


def luminans(hx):
    c = [int(hx[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def kontras(a, b):
    la, lb = sorted([luminans(a), luminans(b)], reverse=True)
    return (la + 0.05) / (lb + 0.05)


def rgb(hx):
    return ','.join(str(int(hx[i:i + 2], 16)) for i in (1, 3, 5))


def muat():
    data = yaml.safe_load(SUMBER.read_text(encoding='utf-8')) or []
    masalah, ids = [], set()
    for t in data:
        tid = t.get('id', '')
        if not re.fullmatch(r'[a-z][a-z-]{1,19}', tid): masalah.append(f'id tidak sah: {tid!r}')
        if tid in ids: masalah.append(f'id berulang: {tid}')
        ids.add(tid)
        for k in ('nama', 'ket'):
            if not str(t.get(k, '')).strip(): masalah.append(f'{tid}: {k} kosong')
        kum, pd = t.setdefault('kumpulan', 'warna'), t.get('pemandangan')
        if kum not in KUMPULAN: masalah.append(f'{tid}: kumpulan mesti {" atau ".join(KUMPULAN)}: {kum!r}')
        if (kum == 'pemandangan') != bool(pd): masalah.append(f'{tid}: medan pemandangan wajib bagi kumpulan pemandangan sahaja')
        if pd and pd not in PEMANDANGAN: masalah.append(f'{tid}: pemandangan tidak dikenali {pd!r} (ada: {", ".join(PEMANDANGAN)})')
        for mod in ('cerah', 'gelap'):
            p = t.get(mod) or {}
            for k in TOKEN:
                v = str(p.get(k, ''))
                if k == 'dok':
                    if not RGBA.fullmatch(v) and not HEX.fullmatch(v): masalah.append(f'{tid}/{mod}: {k} mesti #RRGGBB atau rgba(): {v!r}')
                elif not HEX.fullmatch(v): masalah.append(f'{tid}/{mod}: {k} mesti #RRGGBB: {v!r}')
            lebih = set(p) - set(TOKEN)
            if lebih: masalah.append(f'{tid}/{mod}: token tidak dikenali {sorted(lebih)}')
    if not data or data[0].get('id') != 'asal': masalah.append('tema pertama mesti "asal" (lalai)')
    return data, masalah


def semak_kontras(data):
    masalah, laporan = [], []
    for t in data:
        for mod in ('cerah', 'gelap'):
            p = t[mod]
            for a, b, had, sebab in PASANGAN:
                k = kontras(p.get(a, a), p[b])   # a boleh jadi warna tetap (#RRGGBB)
                laporan.append((t['id'], mod, a, b, k, had))
                if k < had - 1e-9: masalah.append(f'{t["id"]}/{mod}: {a} atas {b} = {k:.2f} < {had} ({sebab})')
    return masalah, laporan


def blok_token(p, mod):
    baris = [f'--{k}:{p[k]}' for k in TOKEN]
    baris += [f'--b-quran:{p["hijau"]}'] + [f'--{k}:{v}' for k, v in LENCANA[mod].items()]
    baris.append(f'--atas-dinding-2:rgba({rgb(p["atas-dinding"])},.8)')
    if mod == 'cerah': baris.append(f'--bayang:0 1px 2px rgba({rgb(p["dakwat"])},.06),0 6px 18px rgba({rgb(p["dakwat"])},.07)')
    else: baris.append('--bayang:0 1px 2px rgba(0,0,0,.35),0 8px 22px rgba(0,0,0,.3)')
    baris.append(f'color-scheme:{"light" if mod == "cerah" else "dark"}')
    return ';'.join(baris)


def jana_css(data):
    out = [f'{MULA} (dijana oleh tools/tema.py daripada kandungan/tema.yaml; jangan edit di sini) */',
           '/* Tema: <html data-gaya="id">; mod gelap: <html data-gelap> (dipasang oleh skrip dalam index.html dan pasangTema()).',
           '   .pratonton[data-gaya] memakai token tema itu untuk kad contoh dalam Tetapan. */']
    for t in data:
        i = t['id']
        out.append(f':root[data-gaya="{i}"],.pratonton[data-gaya="{i}"]{{{blok_token(t["cerah"], "cerah")}}}')
        out.append(f':root[data-gaya="{i}"][data-gelap],:root[data-gelap] .pratonton[data-gaya="{i}"]{{{blok_token(t["gelap"], "gelap")}}}')
    asal = data[0]['cerah']
    out.append(f'@media print{{:root[data-gaya],:root[data-gaya][data-gelap]{{{blok_token(asal, "cerah")}}}}}')
    out.append(TAMAT)
    return '\n'.join(out)


def jana_js(data):
    senarai = json.dumps([dict({'id': t['id'], 'nama': t['nama'], 'ket': t['ket'], 'k': t['kumpulan']}, **({'pd': t['pemandangan']} if t.get('pemandangan') else {}))
                          for t in data], ensure_ascii=False, separators=(',', ':'))
    return f'{MULA} (dijana oleh tools/tema.py daripada kandungan/tema.yaml; jangan edit di sini) */\nconst TEMA = {senarai};\n{TAMAT}'


def ganti(teks, baru, nama):
    m = re.search(re.escape(MULA) + r'.*?' + re.escape(TAMAT), teks, re.S)
    if not m: sys.exit(f'Penanda {MULA} ... {TAMAT} tiada dalam {nama}')
    return teks[:m.start()] + baru + teks[m.end():]


def main():
    semak = '--semak' in sys.argv[1:]
    data, masalah = muat()
    if masalah: sys.exit('tema.yaml tidak sah:\n- ' + '\n- '.join(masalah))
    lemah, laporan = semak_kontras(data)
    paling = {}
    for tid, mod, a, b, k, had in laporan:
        key = (tid, mod); r = k / had
        if key not in paling or r < paling[key][0]: paling[key] = (r, f'{a}/{b} {k:.2f}')
    for (tid, mod), (_, s) in paling.items(): print(f'  {tid:<12} {mod:<5} kontras paling rendah: {s}')
    if lemah: sys.exit('\nKontras tidak cukup:\n- ' + '\n- '.join(lemah))
    css, js = CSS.read_text(encoding='utf-8'), JS.read_text(encoding='utf-8')
    css_b, js_b = ganti(css, jana_css(data), CSS.name), ganti(js, jana_js(data), JS.name)
    if semak:
        lapuk = [f.name for f, a, b in ((CSS, css, css_b), (JS, js, js_b)) if a != b]
        if lapuk: sys.exit(f'Blok tema lapuk dalam {", ".join(lapuk)}: jalankan python3 -I tools/tema.py')
        print(f'{len(data)} tema: kontras lulus, blok terkini.'); return
    CSS.write_text(css_b, encoding='utf-8'); JS.write_text(js_b, encoding='utf-8')
    print(f'{len(data)} tema: kontras lulus; {CSS.relative_to(ROOT)} dan {JS.relative_to(ROOT)} dikemas kini.')


if __name__ == '__main__':
    main()
