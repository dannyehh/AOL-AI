# Roadmap

> **Catatan:** jadwal resmi di proposal (Lampiran 1 panduan PKM-KC) tetap wajib ditulis 3–4 bulan sesuai ketentuan. Roadmap ini adalah rencana eksekusi teknis internal tim, bukan pengganti jadwal resmi di dokumen proposal.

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
- Evaluasi akhir model (accuracy, precision, recall, F1)
- Dokumentasi teknis lengkap

**Output:** prototipe siap demo.

## Bulan 2–4 (formal) — PKP2 & pelaporan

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

| Peran | Folder / tugas |
|---|---|
| 1. Kontrak lalu backend | `apps/api`: kontrak API, lalu logic NestJS |
| 2. Frontend | `apps/web`: UI dengan respons dummy dulu |
| 3. ML lead | Training EfficientNet-B2 di Kaggle (`docs/training.md`) |
| 4. Serving model *(usulan, belum dikonfirmasi tim)* | `apps/ml-service`: FastAPI `/predict`, muat `.pth`, praproses, Grad-CAM |
| 5. Evaluator | Evaluasi model dan uji end-to-end lintas peran |

## Pembagian tugas 5 orang

| Peran | Minggu 1 | Minggu 2 | Minggu 3 | Minggu 4 |
|---|---|---|---|---|
| Ketua | Kontrak API bareng, draf proposal | Pantau checkpoint, laporan kemajuan | Koordinasi testing lintas peran | Materi PKP2, evaluasi akhir |
| ML/data lead | Eksplorasi dataset, konfigurasi model | Pipeline gambar + fine-tuning awal | Testing end-to-end, Grad-CAM | Evaluasi model, dokumentasi |
| Backend lead | Kontrak API, setup skeleton | Endpoint nyata | Integrasi penuh, bugfix | Stabilisasi final |
| Frontend lead | Wireframe bareng tim | UI + dummy data | Connect API asli, uji end-to-end | Polish UI |
| Dokumentasi & QA | Draf BAB 1–2 | Update logbook harian | Uji coba foto real | Video prototipe, laporan akhir |

**Catatan:** setiap orang wajib punya 1 area sekunder di luar spesialisasinya (co-pilot), dan review kode lintas peran wajib sebelum merge.
