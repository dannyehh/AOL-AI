# Deteksi Dini Risiko Kanker Kulit

**Alat bantu skrining awal risiko kanker kulit dari foto — bukan pengganti diagnosis dokter.**

Dikembangkan untuk AoL mata kuliah Artificial Intelligence (COMP6892051), dengan laporan berformat PKM (SDG 3 — Kesehatan dan Kesejahteraan).

Ringkasan produk lengkap: **[docs/prd.md](docs/prd.md)**. Pemetaan ketentuan penilaian: **[docs/assessment.md](docs/assessment.md)**.

---

## Masalah

Keterbatasan akses ke dermatolog, terutama di luar kota besar, membuat deteksi dini kanker kulit sering terlambat. ABCD rule (Asymmetry, Border, Color, Diameter) sudah lama dipakai dokter kulit secara manual untuk menilai kecurigaan lesi — tapi butuh keahlian yang tidak semua orang bisa akses dengan mudah.

## Yang dilakukan aplikasi ini

Pengguna mengunggah foto lesi kulit dari kamera HP (dan, kalau form metadata dipakai, umur, jenis kelamin, dan lokasi lesi). Sistem:
1. Memeriksa kualitas foto (ukuran, blur, terlalu gelap/terang). Foto yang tidak layak ditolak dengan saran memotret ulang.
2. Menebak 7 jenis lesi kulit (HAM10000) dengan dua model: **EfficientNet-B2** dari foto dan **XGBoost** dari metadata.
3. Menggabungkan kedua tebakan dengan **orchestrator** (Logistic Regression), lalu mengkalibrasi probabilitasnya.
4. Menentukan **status triase** dengan aturan if/else yang bisa diaudit: risiko tinggi, perlu pemeriksaan, tidak pasti, risiko rendah, atau foto tidak valid.
5. Menyediakan **chatbot** (LLM via OpenRouter) untuk menjelaskan hasil dan menjawab pertanyaan lanjutan. LLM tidak ikut memutuskan status.

## Yang membedakan pendekatan ini

- **Bukan biner ganas/jinak** — 7 kelas klinis (mengikuti label `dx` HAM10000), lalu diringkas jadi status yang jelas tindak lanjutnya.
- **Keputusan bisa diaudit** — status ditentukan model kecil dan aturan dengan ambang yang dipilih dari data, bukan oleh LLM.
- **Confidence yang jujur** — probabilitas dikalibrasi dan dibaca bersama risiko ganas serta selisih antar kelas, bukan sekadar angka tertinggi.
- **Chatbot dengan pengaman** — gambar dan data pribadi tidak dikirim ke LLM, jawaban yang bertentangan dengan status diganti template, dan sistem tetap jalan dengan teks template kalau LLM gagal.

Rasional lengkap di balik tiap keputusan desain: **[docs/domain-knowledge.md](docs/domain-knowledge.md)**.

## Tech stack

| Layer | Teknologi | Kenapa |
|---|---|---|
| Frontend | React, TypeScript, Vite | Iterasi cepat, konsisten dengan tooling tim |
| API gateway | NestJS, TypeScript | Auth, validasi, rate limit, endpoint chatbot ke OpenRouter (API key hanya di sini) |
| ML service | Python — PyTorch (timm), XGBoost, scikit-learn, OpenCV, FastAPI | Gerbang foto, inferensi, orchestrator, kalibrasi, triase |
| Model | EfficientNet-B2 (input 288×384, 5 fold) + XGBoost metadata (5 fold) + Logistic Regression, dilatih offline di Kaggle dari HAM10000 | Inference cukup di CPU; training butuh GPU (tier gratis cukup) |
| Chatbot | LLM gratis via OpenRouter, dengan fallback template | Penjelasan dan konsultasi, tidak ikut memutuskan |

## Arsitektur

```
Website: upload foto (+ metadata)
   ▼
apps/api: auth, validasi
   ▼
apps/ml-service:
  [0] gerbang foto ── tidak valid ──► FOTO_TIDAK_VALID
  [1] EfficientNet-B2 ─┐
  [2] XGBoost metadata ┴► [3] orchestrator (LR) ► [4] kalibrasi ► [5] aturan triase ► JSON hasil
   ▼
Website: tampilkan status + tombol "Tanya Chatbot"
   ▼
apps/api ► OpenRouter (JSON hasil + pertanyaan) ► pengaman ► jawaban
```

Status sudah final sebelum LLM dipanggil. Detail lengkap, kontrak API, dan aturan triase: **[docs/architecture.md](docs/architecture.md)**. Sumber rancangan: `notebook/Rancangan_Pipeline_Skrining_Kanker_Kulit.pdf`.

## Struktur repo

```
.
├── apps/
│   ├── web/            React frontend
│   ├── api/             NestJS API gateway
│   └── ml-service/      Python — preprocessing, model, inference (bukan bagian npm workspace)
├── docs/
│   ├── prd.md            Ringkasan produk, fitur, risiko & mitigasi
│   ├── methodology.md    Prinsip kerja tim & kolaborasi
│   ├── installation.md  Panduan setup lengkap
│   ├── architecture.md  Alur data & keputusan desain
│   ├── training.md      Training EfficientNet-B2 di Kaggle, output, pembagian data
│   ├── assessment.md    Pemetaan ketentuan penilaian AoL ke rencana
│   ├── ai-use-log.md    Catatan penggunaan AI generatif (untuk AI Use Declaration Form)
│   ├── glosarium.md     Arti istilah model & metrik (AUC, logit, fold, OOF, T, ...)
│   ├── roadmap.md        Rencana eksekusi & jadwal formal PKM-KC
│   └── domain-knowledge.md  7 kelas HAM10000, ABCD rule (konteks klinis), keterbatasan
├── .env.example
├── .gitignore
├── .nvmrc
├── CLAUDE.md             Konteks project untuk Claude Code
└── package.json          npm workspaces root (apps/web + apps/api)
```

## Mulai cepat

**Requirement:** Node.js 20+ (lihat `.nvmrc`), Python 3.10+, npm, pip, git.

```bash
git clone <url-repo-kalian>
cd <nama-folder-repo>

npm install
cp env.example .env          # Windows: copy env.example .env
npm run dev:api              # API gateway di http://localhost:3000
```

Panduan setup lengkap (termasuk ml-service Python): **[docs/installation.md](docs/installation.md)**. Detail API gateway (endpoint, konfigurasi, tes): **[apps/api/README.md](apps/api/README.md)**.

## Data

Model dilatih dari **HAM10000** (Tschandl, P., Rosendahl, C. dan Kittler, H. 2018), diakses via Kaggle untuk eksperimen, disitasi dari sumber akademik (Harvard Dataverse) di laporan. Dataset tidak punya pembagian train/test resmi: seluruh 10.015 gambar berlabel, jadi pembagian dibuat sendiri per `lesion_id` (train/val/test 80/10/10, dan 5 fold untuk train+val di `folds.csv`). Detail dan alur training di Kaggle: **[docs/training.md](docs/training.md)**. Notebook ada di folder `notebook/` (root repo): EfficientNet 5 fold (`maksimalin-effnett-aol-ai-v3.ipynb`) dan XGBoost metadata 5 fold (`xgboost-metadata-oof.ipynb`). Notebook orchestrator sedang dibuat.

## Batasan — dinyatakan terbuka

- **Bukan alat diagnosis** — alat skrining awal, hasil tetap harus dikonfirmasi dokter.
- **Bias populasi dataset** — HAM10000 mayoritas dari populasi kulit terang (Eropa/Australia); akurasi untuk warna kulit lebih gelap kemungkinan lebih rendah dan belum divalidasi.
- **Baseline model, bukan hasil klinis tervalidasi** — dimaksudkan sebagai prototipe PKM-KC, bukan produk medis siap pakai.

## Roadmap

Rencana eksekusi teknis dan jadwal formal PKM-KC: **[docs/roadmap.md](docs/roadmap.md)**. Prinsip kerja tim (co-pilot area, code review lintas peran, dst): **[docs/methodology.md](docs/methodology.md)**.

## Tim

| Peran | Nama | Institusi |
|---|---|---|
| Ketua | *TBD* | *TBD* |
| ML/data lead | *TBD* | *TBD* |
| Backend lead | *TBD* | *TBD* |
| Frontend lead | *TBD* | *TBD* |
| Dokumentasi & QA | *TBD* | *TBD* |

**Dosen pendamping:** *TBD*
