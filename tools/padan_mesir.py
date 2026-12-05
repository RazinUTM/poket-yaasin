#!/usr/bin/env python3
"""Semak (dan jika perlu padankan semula) koordinat zon Mesir dengan jadual rasmi ESA.

    python3 -I tools/padan_mesir.py            # laporan: berapa minit sama dengan jadual ESA bagi setiap bandar
    python3 -I tools/padan_mesir.py --padan    # cari lat/lon yang paling sepadan (cetak sahaja; salin ke zon-solat.yaml sendiri)

Data rujukan: tests/data/esa-mesir-2026.json, dibaca daripada https://www.esa.gov.eg/praytimes.aspx
(الهيئة المصرية العامة للمساحة). Untuk menambah tarikh: buka laman itu, pilih tarikh dalam kalendar, salin waktu
bandar yang berkenaan ke fail JSON itu (minit selepas tengah malam, waktu tempatan Mesir).

Algoritma di bawah ialah SALINAN Python bagi kiraWaktu() dalam docs/app/poket.js (kaedah 'esa'), hanya untuk pemadanan.
Ujian sebenar app dijalankan dalam tests/asap.cjs terhadap kod JavaScript itu sendiri. Jika kiraWaktu() berubah, ubah di sini juga.
"""
import json, math, sys
from datetime import date
from pathlib import Path
import yaml

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / 'tests/data/esa-mesir-2026.json').read_text(encoding='utf-8'))['tarikh']
ZON = [z for z in yaml.safe_load((ROOT / 'kandungan/zon-solat.yaml').read_text(encoding='utf-8')) if z.get('kaedah') == 'esa']
K = ['fajr', 'syuruk', 'dhuhr', 'asr', 'maghrib', 'isha']
FAJR, ISYAK, ALT = 19.5, 17.5, 0.833

R = math.pi / 180
sin = lambda x: math.sin(x * R); cos = lambda x: math.cos(x * R); tan = lambda x: math.tan(x * R)
asin = lambda x: math.asin(x) / R; acos = lambda x: math.acos(max(-1, min(1, x))) / R
atan2 = lambda y, x: math.atan2(y, x) / R; acot = lambda x: math.atan(1 / x) / R
fixA = lambda a: a - 360 * math.floor(a / 360); fixH = lambda h: h - 24 * math.floor(h / 24)


def waktu_ut(y, m, d, lat, lon):
    """Minit UT (belum dibundar) bagi setiap waktu; sama seperti kiraWaktu()."""
    Y, M = (y - 1, m + 12) if m <= 2 else (y, m)
    A = Y // 100; Bc = 2 - A + A // 4
    jd = math.floor(365.25 * (Y + 4716)) + math.floor(30.6001 * (M + 1)) + d + Bc - 1524.5 - lon / 360

    def pos(t):
        Dd = jd + t - 2451545.0; g = fixA(357.529 + 0.98560028 * Dd); q = fixA(280.459 + 0.98564736 * Dd)
        L = fixA(q + 1.915 * sin(g) + 0.020 * sin(2 * g)); e = 23.439 - 0.00000036 * Dd
        return asin(sin(e) * sin(L)), q / 15 - fixH(atan2(cos(e) * sin(L), cos(L)) / 15)
    tengah = lambda t: fixH(12 - pos(t)[1])

    def sudut(s, t, awal=False):
        dek = pos(t)[0]; v = acos((-sin(s) - sin(dek) * sin(lat)) / (cos(dek) * cos(lat))) / 15
        return tengah(t) + (-v if awal else v)
    asar = lambda t: sudut(-acot(1 + tan(abs(lat - pos(t)[0]))), t)
    jam = {'fajr': sudut(FAJR, 5 / 24, True), 'syuruk': sudut(ALT, 6 / 24, True), 'dhuhr': tengah(12 / 24),
           'asr': asar(13 / 24), 'maghrib': sudut(ALT, 18 / 24), 'isha': sudut(ISYAK, 18 / 24)}
    return {k: (h - lon / 15) * 60 for k, h in jam.items()}


def ofset_mesir(t):
    """Jam tambah UTC: +3 dari Jumaat terakhir April hingga Khamis terakhir Oktober, selain itu +2."""
    y, m, d = map(int, t.split('-'))
    akhir = lambda bln, hari: max(date(y, bln, x) for x in range(22, 31 if bln == 4 else 32) if date(y, bln, x).weekday() == hari)
    return 3 if akhir(4, 4) <= date(y, m, d) <= akhir(10, 3) else 2


def ralat(nama, lat, lon):
    salah, maks = 0, 0
    for t, baris in DATA.items():
        if nama not in baris: continue
        y, m, d = map(int, t.split('-')); w = waktu_ut(y, m, d, lat, lon); off = ofset_mesir(t) * 60
        for i, k in enumerate(K):
            e = baris[nama][i] - round(w[k] + off); salah += e != 0; maks = max(maks, abs(e))
    return salah, maks


def padan(nama, lat0, lon0):
    terbaik = (ralat(nama, lat0, lon0), lat0, lon0)
    for langkah, julat in [(0.02, 10), (0.005, 4)]:
        _, cla, clo = terbaik
        for i in range(-julat, julat + 1):
            for j in range(-julat, julat + 1):
                la, lo = round(cla + i * langkah, 4), round(clo + j * langkah, 4)
                e = ralat(nama, la, lo)
                if e < terbaik[0]: terbaik = (e, la, lo)
    return terbaik


def main():
    jumlah = sama = 0; maks_semua = 0
    for z in ZON:
        nama = z.get('esa')
        if not nama:
            print(f"{z['kod']} {z['ringkas']:<16} tiada dalam jadual ESA (dikira daripada koordinat pusat bandar)"); continue
        n = sum(6 for b in DATA.values() if nama in b)
        (s, mx) = ralat(nama, z['lat'], z['lon']); jumlah += n; sama += n - s; maks_semua = max(maks_semua, mx)
        baris = f"{z['kod']} {z['ringkas']:<16} sama {n - s}/{n} minit, beza maksimum {mx} minit"
        if '--padan' in sys.argv:
            (s2, mx2), la, lo = padan(nama, z['lat'], z['lon'])
            baris += f"  | padanan terbaik ({la}, {lo}): sama {n - s2}/{n}, maks {mx2}"
        print(baris)
    print(f'\nJumlah: {sama}/{jumlah} waktu sama tepat dengan jadual ESA ({100 * sama / jumlah:.1f}%), beza maksimum {maks_semua} minit.')
    if maks_semua > 1: sys.exit('GAGAL: beza lebih 1 minit')


if __name__ == '__main__':
    main()
