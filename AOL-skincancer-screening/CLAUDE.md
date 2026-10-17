## Tentang project

Alat bantu skrining awal risiko kanker kulit dari foto, untuk PKM-KC 2025 (SDG 3). **Bukan** alat diagnosis — bukan produk medis siap pakai. Ini prototipe akademik dengan budget & waktu terbatas (Rp5–8 juta, jendela eksekusi teknis inti ~1 bulan).

Lihat `README.md` untuk gambaran umum, `docs/architecture.md` untuk detail alur data, `docs/domain-knowledge.md` untuk rasional ilmiah di balik pilihan fitur.

## Stack

- `apps/web` — React + TypeScript + Vite
- `apps/api` — NestJS + TypeScript (gateway: auth, routing, validasi request)
- `apps/ml-service` — Python (PyTorch + torchvision untuk klasifikasi EfficientNet-B2 hasil fine-tuning (input 260×260, 7 kelas, urutan kelas abjad: akiec, bcc, bkl, df, mel, nv, vasc), OpenCV untuk preprocessing citra, Grad-CAM untuk explainability, FastAPI untuk serving)

`apps/web` dan `apps/api` ada di npm workspace (root `package.json`). `apps/ml-service` **bukan** bagian npm workspace — dikelola terpisah dengan `venv` + `requirements.txt`.

## Batasan keras — jangan dilanggar tanpa tanya dulu

- **Jangan tambahkan dependency API LLM berbayar** (OpenAI, Claude API, dll) untuk logic inti klasifikasi atau ringkasan naratif. Ringkasan naratif pakai pendekatan template-based, bukan LLM call — ini keputusan sadar untuk menjaga biaya operasional nol dan tidak bergantung pihak ketiga (relevan untuk justifikasi RAB proposal).
- **Jangan commit bobot model (`.pth`, `.pt`, `.onnx`) atau dataset mentah** ke git — sudah di-`.gitignore`, jangan di-override.
- **Jangan ubah framing produk** jadi "mendiagnosis" — selalu "membantu skrining awal, tetap harus dikonfirmasi dokter". Ini keputusan etis sekaligus mengurangi klaim medis yang berat dipertanggungjawabkan.
- **Model klasifikasi 7 kelas** (mengikuti label `dx` HAM10000: `mel`, `bcc`, `akiec`, `bkl`, `nv`, `df`, `vasc`) — jangan disederhanakan diam-diam jadi biner tanpa didiskusikan, itu mengurangi nilai keaslian proposal.

## Keputusan model yang sudah disepakati

- **Model: EfficientNet-B2 murni** (CNN, transfer learning). Jangan ganti arsitektur atau kembali ke pendekatan fitur ABCD + Random Forest + SHAP tanpa diskusi dulu; itu berarti mengubah explainability dan klaim keaslian di proposal.
- **Training di Kaggle (GPU)** dengan notebook resmi `EDA/eda_ham10000_fixed.ipynb`. Detail di `docs/training.md`.
- **Pembagian data**: HAM10000 tidak punya split resmi, dibuat sendiri 80/10/10 per `lesion_id`. Set test dibuka sekali di akhir.
- **Hair removal opsional** (`apps/ml-service/preprocessing.py`, env `HAIR_REMOVAL`), diputuskan lewat perbandingan di set val dan harus sama di training dan serving.
- **Pembagian kerja**: kontrak API dibuat dulu; lalu FE (dummy), ML lead (training), dan serving `ml-service` jalan paralel; terakhir logic backend `apps/api`; satu orang lagi mengevaluasi seluruhnya. Detail di `docs/roadmap.md`.

## Konvensi kode

- TypeScript strict mode di `apps/web` dan `apps/api`.
- Kontrak API (format request/response antara `apps/web` ↔ `apps/api` ↔ `apps/ml-service`) didefinisikan di awal sebelum implementasi paralel — lihat `docs/architecture.md`.
- Commit message singkat & deskriptif, idealnya selaras dengan entri logbook PKM (satu commit bermakna ≈ satu baris logbook).

## Kalau ragu

Kalau sebuah perubahan berpotensi mengubah scope, biaya (nambah dependency berbayar), atau framing medis produk — tanya dulu ke user sebelum eksekusi, jangan asumsikan.

## Git

- **Jangan pernah `git push` secara otomatis.** Commit boleh dibuat kalau diminta, tapi push selalu manual — user yang menjalankan `git push` sendiri, atau minta konfirmasi eksplisit sebelum push.
