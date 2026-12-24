# Panduan kandungan Poket Yaasin

Semua kandungan app ditulis dalam fail YAML/TSV dalam folder ini. App tidak membaca fail ini secara terus: `tools/bina.py` menyemak semuanya, kemudian menjana `docs/data/kandungan.js`.

```
python3 -I tools/bina.py          # semak + jana docs/data/kandungan.js (gagal jika ada ralat)
python3 -I tools/bina.py --semak  # semak sahaja
python3 -I tools/semak_hadis.py   # semak lafaz doa hadis dengan teks hadis asal (sunnah.com)
```

## Fail

| Fail | Isi |
|---|---|
| `doa/01-buku.yaml` | Doa dan zikir daripada buku *Surah Yaasiin, Tahlil & Doa* (ISBN 983-046-278-1) |
| `doa/02-harian.yaml` | Doa harian daripada hadis |
| `doa/03-hajat.yaml` | Doa hajat: kesusahan, rezeki, ilmu, keluarga, sakit, kematian |
| `doa/04-semasa.yaml` | Doa cuaca, bencana, ummah, musim |
| `doa/05-quran.yaml` | Doa daripada ayat al-Quran |
| `doa/06-zikir-selawat.yaml` | Zikir harian daripada hadis sahih (bilangan hanya jika disebut hadis) dan selawat, termasuk selawat susunan ulama (Tafrijiyah, Syifa') dengan nota pandangan |
| `templat.yaml` | Baris yang berubah ikut nama arwah (`{NAMA}`, `{BAPA}`) dan kata ganti |
| `susunan.yaml` | Susunan bacaan (Yaasin, Tahlil lengkap, Tahlil ringkas, Nisfu Syaaban) |
| `majlis.yaml` | Templat Pembina Majlis |
| `kalendar.yaml` | Peraturan cadangan "Untuk saat ini" di skrin Utama |
| `hijri.yaml` | Tarikh mula bulan Hijri di Malaysia (mengatasi kalendar Umm al-Qura) |
| `kategori.yaml` | Kategori doa: label, warna, ikon |
| `nota.yaml` | Nota hukum, adab dan kaedah (menu Nota) |
| `rumi.yaml` | Dasar Rumi: lafaz zikir/diksi yang Rumi-nya dikekalkan |
| `perkata.tsv` | Makna setiap perkataan ayat (BM). **DRAF: perlu disemak guru** |
| `hafalan.yaml` | Senarai hafalan: surah pilihan, bacaan asas, surah lazim. Teks surah TIDAK dimuatkan (Akta 326). `audio: false` = dijejak sahaja dalam Mod Selamat (audio dalam Smart Quran) |
| `dasar.yaml` | Dasar kandungan al-Quran: `mod_selamat: true` mengira teks + audio dalam had satu juzuk. Tukar hanya selepas jawapan bertulis LPPPQ |
| `avatar.yaml` | Pek watak TERBINA (awam), sengaja kosong. Imej keluarga masuk melalui pek peribadi yang diimport dalam telefon (`tools/pek.py`, folder `peribadi/` yang tidak di-commit) |
| `sinonim.yaml` | Kamus carian pintar: kumpulan istilah yang dianggap sama maksud (perkataan harian, ejaan Rumi). Istilah pertama = label |
| `laman.yaml` | Laman rasmi (domain) untuk "Cari dalam laman rasmi"; `negeri` = awalan kod zon JAKIM |
| `khat.yaml` | Senarai selawat dan zikir untuk kad khat harian di skrin Utama. Bukan petikan ayat al-Quran |
| `tazkirah.yaml` | Tazkirah hari ini (kad Utama dan `#/tazkirah`): BM sahaja, rujukan hadis/ayat/mufti, giliran ikut tema |
| `amalan.yaml` | Amalan harian (baris dalam widget jam Utama dan `#/amalan`): peringatan lembut ikut waktu solat, dalil dan darjat, rekod dalam Diari |
| `hafal-doa.yaml` | Hafal Doa (`#/hafal-doa`): kumpulan id doa sedia ada untuk dihafal; hanya Sahih, Hasan atau Al-Quran; tiada teks baharu |
| `mushaf.yaml` | Sempadan juz dan muka surat Mushaf Madinah (metadata, dijana sekali daripada quran-meta) |
| `zon-solat.yaml` | 60 zon waktu solat JAKIM dengan titik tengah (untuk kiraan anggaran) |

## Doa

```yaml
- id: musibah                       # unik, huruf kecil dan sengkang; menjadi URL #/doa/musibah
  tajuk: Ketika ditimpa musibah
  subtajuk: (pilihan)
  kat: [jiwa, kematian]             # mesti wujud dalam kategori.yaml
  tag: [musibah, sabar]             # kata kunci carian tambahan
  bila: "Ketika menerima berita kematian"   # (pilihan) dipaparkan dalam kotak "Bila"
  ulang: 3                          # (pilihan) bilangan ulangan seluruh doa
  lihat: [tahlil]                   # (pilihan) pautan ke nota.yaml
  sumber:
    jenis: hadis                    # hadis | buku | athar | ulama | quran
    ruj: "Sahih Muslim, no. 918a"   # format ini dibaca oleh semak_hadis.py
    darjat: Sahih                   # Sahih | Hasan | Diperselisihkan | Dha'if | Athar | ulama | amalan
    url: https://sunnah.com/muslim:918a
    nota: "(pilihan)"
  teks: "إِنَّا لِلَّهِ ... | اللَّهُمَّ أْجُرْنِي فِي مُصِيبَتِي"
  frasa: "Sesungguhnya kami milik Allah ... | Ya Allah, berilah aku pahala dalam musibahku"
  rumi: "Innaa lillaahi ... Allaahumma'jurnii fii mushiibatii."
  makna: "Maksud penuh."
  nota: "(pilihan) boleh guna {{2:156}} dan [[tahlil|pautan nota]]"
```

- `|` memisahkan frasa. **Bilangan frasa Arab mesti sama dengan bilangan frasa BM**, jika tidak bina gagal.
- Doa panjang dipecah kepada `bahagian:` (senarai). Setiap bahagian boleh ada `tajuk`, `teks`, `frasa`, `rumi`, `makna`, `ulang`, `pilihan: true`, atau salah satu daripada:
  - `quran: "36:82-83"`: petikan ayat. Teks diambil daripada mushaf, **tiada Rumi**, ada audio.
  - `arwah: khusus-doa`: baris nama arwah daripada `templat.yaml` (diulang bagi setiap nama).
  - `varian: arwah-ampun`: baris yang kata gantinya dipilih ikut bilangan/jantina arwah (`l`, `p`, `d`, `r`, `rp`).
- `semak: false` melangkau semakan hadis (cth. athar yang tiada dalam pangkalan). `semak_kecuali: ["frasa"]` mengecualikan frasa tertentu, dengan nota sebab.

## Rujukan ayat

`2:255` satu ayat, `2:284-286` julat, `2:201#4-` perkataan ke-4 hingga hujung ayat, `3:191#13-, 3:192-194` gabungan. Dalam teks bebas: `{{36:58}}` menjadi pautan ayat.

## Dasar Rumi

Ayat al-Quran tidak diberi Rumi (Muzakarah Fatwa Kebangsaan ke-24, 1989). `bina.py` mengesan secara automatik frasa doa yang sama dengan sekurang-kurangnya 12 huruf rasm berturut-turut daripada mana-mana ayat. Setiap petikan mesti diputuskan:

1. sembunyikan dalam Rumi dengan tanda `⟨36:82⟩` (atau `⟨4:69,1:7⟩`), app memaparkan cip "ayat 36:82" yang membuka ayat itu; atau
2. tambah lafaz ke `rumi.yaml` (`kekal`) jika ia zikir yang diajar hadis atau ungkapan doa lazim, beserta sebab.

Laporan setiap keputusan: `tools/laporan-petikan-ayat.md`. Senarai `kekal` ialah keputusan editorial dan perlu disahkan guru.

## Makna perkataan (`perkata.tsv`)

```
36:1	Yaa Siin
2:201#4-	Wahai Tuhan kami|berilah kami|di|dunia|...
```

Satu baris = satu ayat (atau julat perkataan), TAB, kemudian makna setiap perkataan dipisah `|`. Bilangan makna mesti sama dengan bilangan perkataan Uthmani; `bina.py` menyemaknya.

## Kalendar (`kalendar.yaml`)

```yaml
- id: malam-jumaat
  tajuk: Malam Jumaat
  jenis: amalan                     # waktu | amalan | musim | semasa (menentukan warna dan susunan)
  bila: [{hari: [4], dari: "19:15"}, {hari: [5], hingga: "05:45"}]   # mana-mana satu syarat
  pesan: "Teks ringkas. [[yaasin-jumaat|Baca nota]]"
  cadang: [majlis:yaasin-jumaat, doa:selawat-11]
```

Syarat: `hari` (0 = Ahad), `dari`/`hingga` (24 jam, boleh melintasi tengah malam), `hijri: {bulan, hari: [a, b]}`, `tarikh: ["YYYY-MM-DD", "YYYY-MM-DD"]`, `sentiasa: true`. Kemas kini peristiwa `semasa` (monsun, peperiksaan, seruan solat hajat) setiap kali menerbit.

Zikir pagi, zikir petang dan bacaan sebelum tidur tidak lagi dalam kalendar (dipindah ke `amalan.yaml`, 21 Dis 2026), supaya waktunya ikut waktu solat zon dan boleh ditanda sudah dibaca.

## Nota (`nota.yaml`)

`id`, `kumpulan` (hukum | amalan | adab | kaedah), `tajuk`, `ringkas`, `kata` (pilihan: kata kunci carian, cth. ejaan lain dan frasa harian), `disemak` (tarikh), `isi` (perenggan, `- ` senarai, `**tebal**`, `{{s:a}}`, `[[id]]`), `sumber` (senarai `{t: tajuk, p: penerbit dan tarikh, u: URL}`). Ringkaskan sumber dengan kata-kata sendiri; jangan salin perenggan. Setiap perenggan dan butir senarai menjadi satu unit carian: hasil carian membuka nota pada butir yang sepadan, jadi satu butir = satu topik (cth. satu solat sunat).

Nombor hadis mengikut penomboran sunnah.com (artikel mufti kadang-kadang memakai penomboran cetakan lain). Darjat hadis sunan: sebut penilai (cth. "hasan menurut Darussalam", "sahih menurut al-Albani"). Tulis rujukan sebagai "Koleksi nombor" (cth. "Sahih Muslim 1144b", "Jami' at-Tirmizi 746"; dalam `pesan` kalendar boleh "Sahih al-Bukhari no. 935"); hadis Muslim yang bernombor huruf mesti disertakan hurufnya. `python3 tools/semak_hadis.py` menyemak setiap rujukan sebegini dalam `nota.yaml` dan `kalendar.yaml` wujud dalam pangkalan sunnah.com tempatan.

Pautan ke perenggan tertentu (`#/nota/{id}?b={n}`) mengira perenggan dan butir senarai dari 0. Diari memaut `puasa-nabi?b=11` dan `?b=16`, dan skrin Waktu Solat memaut `waktu-solat?b=9`; jika perenggan sebelum itu ditambah atau dibuang, kemas kini nombor dalam `docs/app/poket.js` (ujian akan gagal jika tersasar).

## Tazkirah (`tazkirah.yaml`)

Satu tazkirah sehari di skrin Utama, di bawah Zikir/Selawat hari ini, bertukar ikut tarikh telefon (semua ahli keluarga mendapat tazkirah yang sama pada hari yang sama). `mula` ialah tarikh tazkirah pertama dalam giliran. Senarai penuh di `#/tazkirah`, butiran di `#/tazkirah/{id}`, dan carian merangkumi tazkirah.

```yaml
- id: tabayyun                 # huruf kecil dan sengkang, unik
  tema: sangka                 # id dalam senarai tema
  tajuk: Semak dahulu sebelum percaya        # ≤ 9 perkataan
  isi: >-                      # ≤ 70 perkataan (kad Utama memaparkan 4 baris, butang Baca lagi)
    Surah Al-Hujurat ayat 6 mengajar kita menyemak berita ...
  amalan: Sebelum menekan butang kongsi hari ini, semak sumber berita itu dahulu.   # ≤ 30 perkataan
  doa: istighfar-100           # pilihan: id doa berkaitan (butang "Baca: ...")
  nota: puasa-sunat            # pilihan: id nota berkaitan
  rujukan:
    - Sahih Muslim 2588                                   # Sahihain: tanpa darjat
    - Jami' at-Tirmizi 1956 (hasan menurut Darussalam)    # selain Sahihain: darjat WAJIB, ikut pangkalan
    - ayat 49:6                                           # atau ayat 2:263-264; label sahaja, tiada teks ayat
    - {u: "https://muftiwp.gov.my/...", t: "Bayan Linnas Siri ke-184: ..."}   # domain laman.yaml atau sunnah.com
```

Peraturan (bina.py gagal jika dilanggar):
- Tulis dengan kata-kata sendiri. Tiada tulisan Arab (kecuali ﷺ), tiada `{{s:a}}` atau `[[nota]]`, tiada tanda petik. Ayat al-Quran dirujuk sebagai **pengajaran** ("Surah X ayat N mengingatkan ..."), bukan terjemahan, kerana terjemahan ayat perlu diluluskan JAKIM dan dipaparkan bersama teks Arab. Rujukan ayat tidak memuatkan teks ayat, jadi tidak menambah kiraan juzuk Akta 326.
- Hadis sahih atau hasan sahaja, nombor ikut sunnah.com (Muslim dengan huruf). `python3 -I tools/semak_hadis.py` GAGAL jika rujukan tidak wujud, nombornya bukan penomboran sunnah.com (pangkalan kadang-kadang menyimpan nombor cetakan lain, cth. hadis Tirmizi tentang orang yang terbaik kepada keluarganya: pangkalan 4269, sunnah.com 3895), atau darjat berbeza dengan pangkalan.
- Jangan janjikan "pasti"; guna insya-Allah. Jangan guna hadis da'if atau kata-kata ulama sebagai hadis.
- Giliran dikira oleh bina.py: item ke-k daripada n dalam satu tema diletak pada (k + 0.5) / n, jadi tema berselang-seli, tema yang lebih banyak (sedekah) muncul lebih kerap, dan tiada dua hari berturut-turut dengan tema yang sama. Tambah tazkirah baharu di bawah temanya sahaja; menambah atau membuang tazkirah mengubah giliran hari seterusnya.
- `disemak` = tarikh rujukan disemak. `guru: null` = draf (app memaparkan "belum disemak oleh guru agama"); selepas semakan, isi `guru: {nama: ..., tarikh: YYYY-MM-DD}`.

## Amalan harian (`amalan.yaml`)

Peringatan lembut pada waktu tertentu: satu baris dalam widget jam skrin Utama (di bawah jalur waktu), senarai penuh dengan dalil di `#/amalan`, kad kecil atau notifikasi senyap pada masa peringatan, dan fail kalendar (.ics) 30 hari. Pengguna menanda "sudah dibaca"; rekodnya masuk ke Diari ahli aktif (titik Amalan pada kalendar).

```yaml
waktu:                         # tempoh ikut waktu solat zon: fajr (Subuh), syuruk, dhuhr (Zohor), asr, maghrib, isha
  - {id: pagi, nama: Pagi, dari: fajr, hingga: dhuhr, ingat: {selepas: fajr, minit: 20}}
  - {id: malam, nama: Sebelum tidur, dari: isha, hingga: fajr, ingat: tidur}     # hingga tidak lebih lewat = esok
  - {id: malam-jumaat, nama: Malam Jumaat, hari: 4, dari: maghrib, hingga: fajr, ingat: {selepas: maghrib, minit: 20}}
senarai:
  - id: mulk
    waktu: malam
    tajuk: Surah Al-Mulk         # ≤ 9 perkataan
    pendek: Al-Mulk              # ≤ 4 perkataan: dalam baris Utama, notifikasi dan kalendar
    status: hasan                # sahih | hasan | daif | umum (tiada dalil khusus bagi waktu itu)
    ringkas: >-                  # ≤ 60 perkataan, kata-kata sendiri
      Nabi ﷺ bersabda bahawa ada satu surah ...
    catatan: >-                  # ≤ 90 perkataan; WAJIB bagi daif dan umum (dipaparkan terus, bukan dalam lipatan)
      Riwayat bahawa Nabi ﷺ tidak tidur ... dinilai da'if oleh Darussalam.
    baca: [hafalan:mulk]         # doa:id | hafalan:id | nota:id | {doa: id, label: ...} | {ke: "#/yaasin", label: Baca Yaasin}
    rujukan:
      - Jami' at-Tirmizi 2891 (hasan menurut Darussalam)
      - Mishkat al-Masabih 2175 (hasan menurut al-Albani)   # Mishkat: darjat Arab al-Albani dalam pangkalan
      - Mishkat al-Masabih 2181                             # tanpa darjat hanya bagi amalan daif/umum (diterangkan dalam catatan)
      - {u: "https://muftiwp.gov.my/...", t: "Al-Kafi #990: ..."}
    lalai: true                  # false = tidak diingatkan sehingga pengguna menanda "Ingatkan saya" (cth. Dhuha, Witir)
    rangkum: [kahfi-sepuluh]     # pilihan: amalan lain yang termasuk dalam amalan ini (Al-Kahfi penuh pada pagi Jumaat)
```

Peraturan (bina.py dan semak_hadis.py gagal jika dilanggar):
- Tulis dengan kata-kata sendiri, seperti tazkirah: tiada tulisan Arab (kecuali ﷺ), tiada tanda petik, tiada "pasti". Ayat dirujuk sebagai pengajaran, bukan terjemahan.
- Teks surah (Al-Mulk, Al-Kahfi, Al-Waqi'ah) TIDAK dimuatkan (Akta 326, Mod Selamat): pautan `hafalan:` bagi surah `audio: false` memaparkan butang Smart Quran dan Rekod hafalan. Jangan tambah teks surah untuk ciri ini.
- Status ikut darjat dalil yang paling kuat bagi amalan itu; jika dalil waktu khusus lebih lemah (cth. Al-Mulk sebelum tidur, Tirmizi 2892 da'if), sebut dalam `catatan`. Amalan `daif` mesti menerangkan darjat, penilai dan syarat beramal dengan hadis da'if dalam fadhilat (Irsyad al-Hadith Siri ke-6). Amalan `umum` (cth. Yaasin malam Jumaat) mesti menyebut pandangan berbeza secara adil.
- Hadis selain Sahihain berdarjat bagi amalan `sahih`/`hasan`; darjat disemak dengan pangkalan (Mishkat memakai darjat Arab al-Albani). Nombor ikut sunnah.com.
- Tajuk gabungan dalam app (Pagi Jumaat, Petang Jumaat, Sebelum tidur malam Jumaat) memakai id waktu `pagi`, `petang`, `malam`, `malam-jumaat`, `jumaat`, `petang-jumaat`; jika id ditukar, kemas kini `tajukTempoh` dalam `docs/app/poket.js`.
- Tempoh tanpa `ingat` (cth. `jumaat`, `petang-jumaat`) diingatkan bersama tempoh lain yang aktif pada masa itu: peringatan pagi Jumaat merangkumi Al-Kahfi dan selawat.
- `disemak` = tarikh rujukan disemak. `guru: null` = draf; selepas semakan, isi `guru: {nama: ..., tarikh: YYYY-MM-DD}`.
