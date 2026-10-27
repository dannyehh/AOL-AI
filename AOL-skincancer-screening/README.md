# Deteksi Dini Risiko Kanker Kulit

**Alat bantu skrining awal risiko kanker kulit dari foto — bukan pengganti diagnosis dokter.**

Dikembangkan untuk AoL mata kuliah Artificial Intelligence (COMP6892051), dengan laporan berformat PKM (SDG 3 — Kesehatan dan Kesejahteraan).

Ringkasan produk lengkap: **[docs/prd.md](docs/prd.md)**. Pemetaan ketentuan penilaian: **[docs/assessment.md](docs/assessment.md)**.

---

## Masalah

Keterbatasan akses ke dermatolog, terutama di luar kota besar, membuat deteksi dini kanker kulit sering terlambat. ABCD rule (Asymmetry, Border, Color, Diameter) sudah lama dipakai dokter kulit secara manual untuk menilai kecurigaan lesi — tapi butuh keahlian yang tidak semua orang bisa akses dengan mudah.

## Yang dilakukan aplikasi ini

Pengguna mengunggah foto lesi kulit dari kamera HP. Sistem:
1. Memvalidasi kualitas foto (blur, pencahayaan, rambut menutupi lesi)
2. Praproses citra (hair removal opsional lewat env `HAIR_REMOVAL`, resize 260×260, normalisasi) berbasis OpenCV
3. Mengklasifikasikan ke salah satu dari 7 kategori lesi kulit (dataset HAM10000) dengan EfficientNet (transfer learning)
4. Menampilkan confidence score dan heatmap Grad-CAM (area citra yang paling memengaruhi prediksi)
5. Memberi ringkasan naratif dan rekomendasi tindak lanjut (template-based, bukan LLM API)

## Yang membedakan pendekatan ini

- **Bukan biner ganas/jinak** — 7 kelas klinis (mengikuti label `dx` HAM10000), lebih informatif daripada sekadar "berisiko/tidak".
- **Transparan soal keyakinan model** — confidence score ditampilkan apa adanya, bukan vonis pasti.
- **Bisa dijelaskan, bukan kotak hitam** — Grad-CAM menunjukkan bagian foto yang paling memengaruhi prediksi (bukan pembuktian kausal, hanya alat bantu sanity check).
- **Tidak bergantung API pihak ketiga berbayar** — seluruh inferensi (OpenCV + PyTorch/EfficientNet) berjalan lokal di CPU, tanpa biaya operasional berulang.

Rasional lengkap di balik tiap keputusan desain: **[docs/domain-knowledge.md](docs/domain-knowledge.md)**.

## Tech stack

| Layer | Teknologi | Kenapa |
|---|---|---|
| Frontend | React, TypeScript, Vite | Iterasi cepat, konsisten dengan tooling tim |
| API gateway | NestJS, TypeScript | Autentikasi & routing ke ML service |
| ML service | Python — PyTorch (torchvision), OpenCV, Grad-CAM, FastAPI | Preprocessing citra, klasifikasi, explainability |
| Model | EfficientNet-B2 (transfer learning dari ImageNet, bobot `.pth`, input 260×260), di-fine-tune offline di Kaggle/Colab dari HAM10000 | Akurat untuk citra, ringan (~7,7 juta parameter), inference cukup di CPU; training butuh GPU (tier gratis cukup) |

## Arsitektur

```
┌──────────────────────┐        ┌──────────────────────┐        ┌──────────────────────┐
│  apps/web  (React)   │  HTTP  │  apps/api  (NestJS)   │  HTTP  │  apps/ml-service      │
│                       │ ─────► │                       │ ─────► │  (Python)             │
│  • Upload foto        │ ◄───── │  • Auth & routing      │ ◄───── │  • Preprocessing       │
│  • Tampilkan hasil     │        │  • Validasi request    │        │  • Klasifikasi CNN     │
│  • Confidence & CAM    │        │                        │        │  • EfficientNet + CAM  │
└──────────────────────┘        └──────────────────────┘        └──────────┬───────────┘
                                                                              │ load
                                                                              ▼
                                                                   ┌──────────────────────┐
                                                                   │  model.pth            │
                                                                   │  (training offline)   │
                                                                   └──────────────────────┘
```

Detail lengkap: **[docs/architecture.md](docs/architecture.md)**.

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
cd skin-cancer-detector

npm install
cp .env.example .env
```

Panduan setup lengkap (termasuk ml-service Python): **[docs/installation.md](docs/installation.md)**.

## Data

Model dilatih dari **HAM10000** (Tschandl, P., Rosendahl, C. dan Kittler, H. 2018), diakses via Kaggle untuk eksperimen, disitasi dari sumber akademik (Harvard Dataverse) di laporan. Dataset tidak punya pembagian train/test resmi: seluruh 10.015 gambar berlabel, jadi pembagian train/val/test (80/10/10, per `lesion_id`) dibuat sendiri. Detail dan alur training di Kaggle: **[docs/training.md](docs/training.md)**. Notebook training ada di `EDA/eda_ham10000_fixed.ipynb` (root repo).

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
