# CLAUDE.md

Konteks project ini untuk Claude Code. Baca dulu sebelum mulai kerja — ini menggantikan versi CLAUDE.md sebelumnya, lebih lengkap.

## Tentang project

Alat bantu skrining awal risiko kanker kulit dari foto, untuk PKM-KC 2025 (SDG 3). **Bukan** alat diagnosis — bukan produk medis siap pakai. Prototipe akademik mahasiswa, tim 5 orang, jendela eksekusi teknis inti ~1 bulan (roadmap sekuensial per minggu), sisa waktu formal 3–4 bulan dipakai untuk PKP2, revisi, dan pelaporan sesuai panduan PKM-KC.

**Konteks penilaian:** project ini dinilai sebagai AoL mata kuliah Artificial Intelligence (COMP6892051). Luaran yang dinilai: source code + instruction manual, laporan berformat PKM (minimal 5 sitasi tepercaya), form kontribusi, presentasi live, dan video demo. **Repo ini termasuk yang dinilai**, jadi README dan `docs/installation.md` harus bisa diikuti orang lain dari nol. Bagian PKM-KC (PKP2, jadwal Belmawa, RAB) hanya berlaku kalau tim juga mengajukan PKM-KC sungguhan; ini belum dipastikan. Pemetaan lengkap ketentuan AoL ke rencana: `docs/assessment.md`.

**Aturan AI generatif (berlaku juga untuk Claude):** AI maksimal 50% dari proses pengerjaan dan tidak boleh menggantikan analisis masalah, formulasi masalah AI, desain solusi, keputusan implementasi, evaluasi, dan pemikiran kritis tim. Jadi tawarkan opsi dan penjelasan, biarkan tim yang memutuskan. Jangan pernah mengarang data, hasil eksperimen, angka metrik, referensi, atau sitasi; angka dari ingatan harus ditandai "perlu diverifikasi". Bantuan AI yang berarti dicatat di `docs/ai-use-log.md`.

## Stack — dan alasan tiap pilihan

| Bagian | Teknologi | Kenapa |
|---|---|---|
| `apps/web` | React, TypeScript, Vite | Iterasi cepat, tipe data ketat sejak awal |
| `apps/api` | NestJS, TypeScript | Gateway: validasi request, routing, rate limiting, endpoint `/chat` ke OpenRouter + pengamannya (API key hanya di sini). Bahasa sama dengan frontend |
| `apps/ml-service` | Python — PyTorch + timm, XGBoost, scikit-learn, OpenCV, FastAPI | Ekosistem olah gambar & ML paling matang di Python, bukan soal selera |

`apps/web` dan `apps/api` di npm workspace (root `package.json`). `apps/ml-service` **bukan** bagian npm workspace — `venv` + `requirements.txt` sendiri, komunikasi ke `apps/api` murni lewat HTTP (Python gak bisa diimpor ke TypeScript).

## Model ML — detail (penting, sering ditanya penguji/dosen)

**Sumber rancangan pipeline: `notebook/Rancangan_Pipeline_Skrining_Kanker_Kulit.pdf`**, diringkas di `docs/architecture.md`. Alurnya: gerbang kualitas foto → **EfficientNet-B2** (foto) + **XGBoost metadata** (umur, jenis kelamin, lokasi lesi; 5 fold) → **orchestrator Logistic Regression** → **kalibrasi** (temperature scaling) → **aturan triase if/else** → JSON hasil → **chatbot LLM** (OpenRouter) yang hanya menjelaskan. Orchestrator hanya dipakai kalau terbukti mengalahkan "EfficientNet saja" dan "rata-rata berbobot". Ambang triase dipilih dari data (OOF/val), bukan ditebak.

**Model utama: EfficientNet-B2 (CNN, transfer learning dari ImageNet, timm)** — di-fine-tune pada HAM10000 untuk 7 kelas. Bukan Random Forest dengan fitur ABCD. Alasan pemilihan:

1. **Belajar langsung dari piksel** — tidak perlu merancang dan mengekstrak fitur (asimetri, border, warna, diameter) secara manual, dan tidak butuh segmentasi lesi yang rapuh pada foto HP.
2. **Transfer learning cocok untuk dataset sedang** — ~10.000 gambar cukup untuk fine-tuning bobot pretrained, tapi kurang untuk melatih CNN dari nol.
3. **Ringan untuk inference** — ~7,7 juta parameter, file ~31 MB per fold (5 fold), jalan di CPU. GPU hanya dibutuhkan saat training.
4. **Explainability** — Grad-CAM pernah direncanakan, tapi tidak ada di skema JSON PDF. Statusnya belum diputuskan (lihat `docs/architecture.md`, keputusan terbuka).

Konfigurasi yang dipakai (v3, `notebook/maksimalin-effnett-aol-ai-v3.ipynb`): `timm.create_model('efficientnet_b2', num_classes=7)`, dropout 0,3, input 288×384 (tinggi×lebar, resize bicubic tanpa crop), normalisasi ImageNet, urutan kelas abjad (`akiec, bcc, bkl, df, mel, nv, vasc`), `CrossEntropyLoss` dengan class weights (pangkat 0,75) tanpa label smoothing, EMA, tanpa TTA. Dilatih 5 kali (5 fold, 20 epoch per fold); bobot yang disimpan adalah EMA di epoch terakhir, karena fold yang disembunyikan dipakai untuk OOF, bukan untuk memilih checkpoint. Tiap `effnet_fold{0..4}.pth` berisi `model_state_dict` + metadata. Saat inference: rata-rata logit 5 fold, lalu dikalibrasi. Arsitektur, ukuran input, normalisasi, dan urutan kelas saat inference **harus identik** dengan saat training (detail di `inference_config.json`). Versi lama (v1, `best_effnet.pth`, 240×320, torchvision) tidak dipakai lagi.

- **Training di Kaggle (GPU)**: notebook di folder `notebook/` — EfficientNet 5 fold `maksimalin-effnett-aol-ai-v3.ipynb` (v1 `maksimalin-effnett-aol-ai.ipynb` disimpan sebagai riwayat), XGBoost `xgboost-metadata-oof.ipynb`. Notebook orchestrator sedang dibuat. Detail di `docs/training.md`.
- **Pembagian data**: HAM10000 tidak punya split resmi, dibuat sendiri per `lesion_id`: 80/10/10, dan 5 fold untuk train+val di `folds.csv` (file bersama, semua model wajib memakainya). Set test dibuka sekali di akhir.
- **Opsi A (sekarang)**: EfficientNet dan XGBoost sama-sama 5 fold dengan `folds.csv` yang sama, jadi orchestrator, kalibrasi, dan ambang triase dipelajari dari OOF 9.010 gambar. Opsi B (belajar dari val 1.009 gambar) tidak dipakai lagi.
- **Hair removal opsional** (`apps/ml-service/preprocessing.py`, env `HAIR_REMOVAL`), diputuskan lewat perbandingan di set val dan harus sama di training dan serving.

**Jangan ganti arsitektur model tanpa diskusi dulu.** Kembali ke fitur ABCD + Random Forest + SHAP berarti mengubah pendekatan explainability dan klaim keaslian di proposal, bukan cuma tukar satu baris kode.

### 7 kelas (label `dx` HAM10000) — jangan disederhanakan ke biner tanpa diskusi

`mel`, `bcc`, `akiec`, `bkl`, `nv`, `df`, `vasc`. Menyederhanakan ke biner (ganas/jinak) mengurangi nilai keaslian proposal dan bertentangan dengan keputusan desain yang sudah disepakati.

### Prinsip arah kesalahan

False negative (model bilang aman padahal `mel`) jauh lebih berbahaya daripada false positive (model bilang berbahaya padahal jinak). Sistem harus didesain condong ke sisi waspada saat ragu — ini memengaruhi threshold keputusan dan metrik evaluasi (recall `mel`, macro-F1), bukan cuma catatan di laporan.

## Kontrak API (jangan diubah sepihak)

Kontrak dibuat lebih dulu, sebelum FE, ML, dan serving bekerja paralel. Sumber kebenaran: **`docs/architecture.md` bagian Kontrak API** (mengikuti PDF bagian 10). Ringkasnya:

```
GET /health
Response: { status: "ok" | "tidak_siap", api, ml_service: { terhubung, siap, versi_model } }   (200 / 503)

POST /predict
Request:  multipart/form-data { image: File JPG/PNG ≤15 MB, age?, sex?, localization? }   (dari form website, boleh "unknown")
Response: { status, kelas_teratas, nama_kelas, kategori, probabilitas{7}, risiko_ganas,
            tingkat_keyakinan, saran, alasan_tidak_valid, disclaimer, versi_model,
            top_3_kelas, validasi_metadata }
status ∈ FOTO_TIDAK_VALID | RISIKO_TINGGI | PERLU_PEMERIKSAAN | TIDAK_PASTI | RISIKO_RENDAH

POST /chat   (versi 1)
Request:  { hasil_skrining: <JSON /predict>, pesan: 1–500 karakter, riwayat: [{peran, isi}] (10 terakhir dipakai) }
Response: { jawaban (≤1500 karakter), sumber: "llm" | "template", alasan_template, disclaimer }

Error: { statusCode, error, message: string (bahasa Indonesia), detail: string[] }; kode 400, 404, 413, 415, 429, 500, 502, 503, 504
```

Implementasi gateway: `apps/api/src/`. Teks chatbot (system prompt, template, daftar kata pengaman): `apps/api/src/chat/chat-content.ts`.

## Dataset & limitasi yang harus tetap terbuka

**HAM10000** (Tschandl, P., Rosendahl, C. dan Kittler, H. 2018) — ~10.000 gambar dermatoskop, 7 kelas. Mayoritas dari populasi kulit terang (Eropa/Australia). Akurasi untuk warna kulit lebih gelap **belum divalidasi** dan kemungkinan lebih rendah — ini dicatat sebagai limitasi riset di laporan, bukan disembunyikan atau diklaim "akurat 90%" tanpa konteks.

Model dilatih pada foto dermatoskop, sedangkan aplikasi dipakai pada foto kamera HP. Performa pada foto HP belum terukur dan harus diuji terpisah, jangan diklaim sama dengan hasil di set test HAM10000.

## Batasan keras — jangan dilanggar tanpa tanya dulu

- **LLM hanya untuk penjelasan dan chatbot, tidak pernah untuk keputusan.** Sesuai arahan dosen, chatbot memakai LLM gratis via OpenRouter, dipanggil dari `apps/api` setelah status triase final. LLM tidak boleh mengubah status; jawaban yang bertentangan diganti template; selalu ada fallback template kalau LLM gagal. Jangan kirim gambar, data pribadi, atau API key ke LLM. Jangan tambahkan API LLM **berbayar** tanpa diskusi (biaya).
- **Jangan commit bobot model (`.pth`, `.pt`, `.onnx`, `.pkl`) atau dataset mentah** ke git — sudah di-`.gitignore`, jangan di-override.
- **Jangan ubah framing produk** jadi "mendiagnosis" — selalu "membantu skrining awal, tetap harus dikonfirmasi dokter".
- **Jangan ganti arsitektur model** dari EfficientNet-B2 tanpa diskusi (lihat alasan di atas).
- **Jangan sederhanakan 7 kelas jadi biner** tanpa diskusi.

## Metodologi & alur kerja tim

- Roadmap eksekusi teknis: 1 bulan, sekuensial per minggu (Minggu 1 fondasi bersama & kontrak API, Minggu 2 bangun paralel dengan checkpoint harian, Minggu 3 integrasi & testing lintas peran, Minggu 4 finalisasi). Jadwal resmi proposal tetap 3–4 bulan sesuai panduan PKM-KC — sisanya untuk PKP2 dan pelaporan.
- Alur teknis: kontrak API dulu; lalu FE (respons dummy), ML lead (training), dan serving `ml-service` jalan paralel; terakhir logic backend `apps/api`; satu orang lagi mengevaluasi seluruhnya. Detail di `docs/roadmap.md`.
- Setiap anggota tim punya 1 area sekunder di luar spesialisasinya (co-pilot), dan review kode lintas peran wajib sebelum merge.
- Commit message singkat & deskriptif, idealnya selaras dengan entri logbook PKM.

## Konvensi kode

- TypeScript strict mode di `apps/web` dan `apps/api`.
- Kontrak API di atas adalah sumber kebenaran — jangan ubah bentuk response tanpa update dokumen ini juga.

## Kalau ragu

Kalau sebuah perubahan berpotensi mengubah scope, biaya (nambah dependency berbayar), algoritma inti, atau framing medis produk — tanya dulu ke user sebelum eksekusi, jangan asumsikan.

## Pola pikir kritis yang diharapkan

Jangan asal ikut nama, struktur, atau pola dari referensi/proyek lain tanpa verifikasi maknanya di konteks project ini. Nama yang sama bisa berarti beda total di tempat lain — cek isi/tujuannya, bukan cuma cocokin namanya.

Contoh kasus nyata yang pernah kejadian di project ini: file `docs/methodology.md` sempat diisi "cara tim berkolaborasi" hanya karena nama filenya mengikuti pola repo referensi lain — padahal di repo itu, "methodology" berarti metodologi teknis produk (scoring/algoritma), bukan manajemen tim. Dua hal itu gak ada hubungannya sama sekali.

Kalau ada ambiguitas antara dua interpretasi yang sama-sama masuk akal soal apa isi/maksud sesuatu, **tunjukkan keduanya ke user dan biarkan mereka pilih** — jangan diam-diam pilih salah satu asumsi dan lanjut eksekusi. Lebih baik nanya dulu dan kelihatan lambat, daripada cepat tapi salah arah dan harus dibongkar ulang.

## Git

- **Jangan pernah `git commit` atau `git push` secara otomatis.** Selalu tanya & tunggu konfirmasi eksplisit dari user dulu sebelum commit atau push — jangan asumsikan izin dari permintaan sebelumnya.
