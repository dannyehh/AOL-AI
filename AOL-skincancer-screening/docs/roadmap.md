# Roadmap

> **Catatan:** tenggat utama adalah **presentasi AoL di minggu terakhir kuliah** (tanggal belum dipastikan, tanyakan ke dosen). Bagian PKM-KC (jadwal resmi 3–4 bulan, PKP2, Belmawa) hanya berlaku kalau tim juga mengajukan PKM-KC sungguhan. Lihat `docs/assessment.md`.

## Luaran AoL yang harus dikumpulkan

| Luaran | Penanggung jawab | Catatan |
|---|---|---|
| Source code + instruction manual | Semua (manual: P1), dicek P5 | `docs/installation.md` diuji di komputer bersih |
| Laporan format PKM (≥5 sitasi tepercaya) | Semua per bab, dikompilasi P5 | Latar belakang, definisi masalah, solusi, hasil, pembahasan, kesimpulan |
| Form kontribusi per anggota | P5 | Disetujui semua anggota; bukti dari riwayat git |
| AI Use Declaration Form | P5 | Diisi dari `docs/ai-use-log.md` |
| Video demo | P2 | Rekam dari aplikasi yang sudah berjalan end-to-end |
| Presentasi live | Semua | Masalah → teknik AI → hasil → etika dan batasan |

## Ringkasan alur

Pengembangan teknis inti dikompres jadi **1 bulan, alur sekuensial** — seluruh tim bergerak bersama per tahap (bukan silo per role), supaya semua anggota paham gambaran besar tiap bagian sistem. Sisa waktu formal (bulan ke-2 sampai ke-4) dipakai untuk kewajiban administratif PKM-KC yang jadwalnya sudah dipatok Belmawa.

## Minggu 1 — Fondasi bersama

Seluruh tim, bukan cuma ML/backend lead.

- Eksplorasi dataset HAM10000 bersama
- Menyepakati konfigurasi model (EfficientNet-B2, resolusi input 260, augmentasi, strategi class imbalance)
- Menulis kontrak API (lihat `docs/architecture.md`) sebelum kerja dipisah
- Menyepakati wireframe UI bersama

**Output:** skema fitur final, kontrak API tertulis, wireframe UI disepakati bersama.

## Minggu 2 — Bangun paralel dengan checkpoint harian

Checkpoint harian ~15 menit menggantikan sync mingguan.

- ML lead: pipeline data gambar + fine-tuning EfficientNet-B2 (Kaggle/Colab GPU) + model awal
- Backend lead: implementasi endpoint sesuai kontrak Minggu 1
- Frontend lead: bangun UI sesuai wireframe, connect ke dummy endpoint dulu

**Output:** model awal, API nyata (bukan dummy), UI fungsional dengan data asli.

## Minggu 3 — Integrasi & testing lintas peran

Setiap anggota **wajib** mencoba alur end-to-end sendiri minimal sekali.

- Gabungkan semua komponen
- Uji dengan foto kamera HP asli (bukan cuma dataset dermatoskop)
- Tambahkan Grad-CAM, confidence score (terkalibrasi), ringkasan naratif

**Output:** prototipe fungsional utuh.

## Minggu 4 — Finalisasi & evaluasi

- Perbaikan bug dari testing Minggu 3
- Evaluasi akhir model pada set test: akurasi, balanced accuracy, macro-F1, recall `mel`, confusion matrix
- Tabel eksperimen pembanding (LO 5) dan bagian etika (LO 6) masuk laporan
- Dokumentasi teknis lengkap, instruction manual diuji orang lain

**Output:** prototipe siap demo.

## Bulan 2–4 (formal) — PKP2 & pelaporan *(hanya kalau diajukan ke PKM-KC)*

Bukan pengembangan inti lagi — kewajiban administratif dengan jadwal tetap dari Belmawa:

- Penilaian Kemajuan Pelaksanaan PKM (PKP2)
- Revisi berdasarkan masukan penilai
- Unggahan media sosial wajib (tanggal ditentukan Belmawa)
- Laporan akhir + video prototipe

## Alur kerja teknis (disepakati)

Urutan dalam fase pengembangan:

1. **Kontrak API dulu**: satu orang menetapkan struktur API (format request/response).
2. **Paralel setelah kontrak beku**: FE membangun UI dengan respons dummy, ML lead melatih model di Kaggle, dan peran serving membangun `apps/ml-service` (dengan model dummy dulu).
3. **Backend**: logic `apps/api` dijalankan setelah FE dan ml-service siap, lalu integrasi.
4. **Evaluasi**: satu orang lain mengevaluasi seluruhnya (recall melanoma, confusion matrix, uji end-to-end, foto HP).

Pembagian di bawah adalah usulan; isi nama tiap orang setelah tim sepakat.

| Orang | Peran teknis | Folder | Tugas teknis | Luaran AoL | Co-pilot (area sekunder) |
|---|---|---|---|---|---|
| P1 | Kontrak API + backend | `apps/api` | Tulis kontrak `/predict` (termasuk format error) **paling awal**; NestJS: terima upload, validasi tipe/ukuran file, teruskan ke ml-service, rate limiting | Instruction manual (`README.md`, `docs/installation.md`) yang diuji dari nol | ml-service |
| P2 | Frontend | `apps/web` | UI dengan respons dummy dulu: panduan foto, unggah, disclaimer + persetujuan, tampilan hasil (probabilitas, Grad-CAM, urgensi, narasi); lalu sambung ke API asli | Video demo | backend |
| P3 | ML lead (training) | `EDA/` notebook | Training EfficientNet-B2 di Kaggle pada data asli, simpan `.pth` + `model_meta.json` + metrik; eksperimen pembanding LO 5 (baseline, B0 vs B2, hair removal) | Bab metode dan hasil eksperimen di laporan | serving |
| P4 | ML serving | `apps/ml-service` | FastAPI `/predict`: muat `.pth` (model dummy dulu), praproses, validasi foto (buram/gelap/bukan lesi), Grad-CAM, narasi template + urgensi | Bab arsitektur sistem di laporan | training |
| P5 | Evaluator + koordinator laporan | lintas folder | Evaluasi akhir pada set test (dibuka sekali), confusion matrix, uji foto HP, uji end-to-end, uji instalasi dari nol | Latar belakang, definisi masalah, etika (LO 6), sitasi, kompilasi laporan; form kontribusi; AI Use Declaration (dari `docs/ai-use-log.md`); slide presentasi | frontend |

Presentasi live dibawakan semua orang, masing-masing menjelaskan bagiannya. Setiap orang menulis sendiri bagian laporannya; P5 menyatukan dan merapikan.

## Urutan per fase

| Fase | P1 | P2 | P3 | P4 | P5 |
|---|---|---|---|---|---|
| 1. Fondasi | Kontrak API final | Wireframe UI | Cek data asli + run training awal | Kerangka FastAPI | Kerangka laporan, kumpulkan sitasi |
| 2. Bangun paralel | Endpoint NestJS | UI dengan dummy | Training penuh + eksperimen pembanding | `/predict` dengan model dummy, Grad-CAM | Bab latar belakang + etika, rencana uji |
| 3. Integrasi | Sambung web ↔ api ↔ ml-service | Sambung ke API asli | Serahkan `.pth` final + metadata | Pasang model final | Uji end-to-end + foto HP |
| 4. Finalisasi | Uji instalasi dari nol | Rekam video demo | Tulis bab hasil | Tulis bab arsitektur | Evaluasi set test, kompilasi laporan, form kontribusi, deklarasi AI, slide |

**Catatan:** setiap orang wajib punya 1 area sekunder (kolom co-pilot), review kode lintas peran wajib sebelum merge, dan bantuan AI dicatat di `docs/ai-use-log.md`.
