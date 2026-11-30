# Daftar File Siap Dikirim ke GitHub (`AOL-AI`)

Folder ini berisi kumpulan file terbaru yang siap disalin/di-push ke repo GitHub **`AOL-AI (Connect github daniel)`** dengan struktur folder yang sudah disesuaikan.

## 1. Root Repo (`AOL-AI/`)
- `arsitektur_pipeline_skrining_v1.1.png` — Diagram arsitektur terbaru (sudah memuat Gerbang Foto + CLIP 3-Kategori `ViT-B-32`, `Laplacian >= 10`, dukungan `.jxl`, `base_models.py`, Orchestrator LR, Triase If/Else, dan OpenRouter LLM).

## 2. Folder `ORCHESTRATOR (xgboost dan effnet)/`
*(Menimpa/menyinkronkan isi folder yang sama di repo GitHub, terutama `triage.py` terbaru dengan `min_lap_var=10.0`)*
- `orchestrator.py` — Modul Orchestrator Logistic Regression (mode utama 14 fitur + fallback 7 fitur, validasi metadata).
- `triage.py` — Modul Standar Triase If/Else + gerbang kualitas dasar (`min_lap_var=10.0`).
- `pipeline.py` — Penghubung `cek_kualitas_foto` -> `Orchestrator` -> `Triage` -> JSON output final.
- `orchestrator.json` — Bobot final Logistic Regression (`coef`, `intercept`, `C`, `temperature`, blok fallback LR 7f, dual MD5 `folds.csv`).
- `triage_config.json` — Ambang triase & keyakinan final terkunci dari OOF (9.010 gambar).
- `metadata_features.json` — Skema 19 kolom one-hot & daftar kategori resmi HAM10000 untuk validator.
- `final_eval.json` — Rekap lengkap metrik evaluasi OOF & TEST, ablasi LR 7f vs LR 14f, dan analisis `balanced`.
- `oof_orchestrator_predictions.csv` & `test_orchestrator_predictions.csv` — Hasil prediksi terkalibrasi & status triase.
- `orchestrator_effnet_xgb.ipynb` — Notebook lengkap Orchestrator (sudah tereksekusi penuh).
- `Ringkasan_Orchestrator_EffNet_XGBoost.pdf` — Laporan ringkas v1.1 (4 halaman).
- `plots/` — 6 grafik evaluasi resolusi tinggi (`01_*.png` s.d. `06_*.png`).

## 3. Folder `AOL-skincancer-screening/apps/ml-service/`
*(Modul Tahap 1 & Tahap 2 + kerangka server FastAPI untuk tim backend ML; sesuaikan path bobot `.pth`/`.json` di `base_models.py` saat deploy ke Hugging Face Spaces)*
- `photo_gate.py` — Gerbang kualitas dasar + CLIP `ViT-B-32` 3-Kategori Transparan (`lesi_kulit`, `kulit_polos`, `bukan_kulit`) + loader `.jxl` (`open_image_rgb`).
- `base_models.py` — Loader & inferensi 5 model EfficientNet-B2 + 5 model XGBoost.
- `server.py` — Kerangka API FastAPI (`GET /health`, `POST /predict`).
- `requirements.txt` — Daftar dependency Python yang dibutuhkan `ml-service`.

## Catatan Penting — JANGAN Di-Push ke GitHub
- Bobot berat **`*.pth` (`effnet_fold0..4.pth`)** dan arsip **`*.zip`** (`final_results.zip`, `xgb_results_untuk_orchestrator.zip`) — simpan di **Hugging Face Spaces / Kaggle** (sudah diblokir oleh `.gitignore` repo).
- Folder **`coba lokal/Gambar buat tes/`** (termasuk foto WhatsApp pribadi).
- Folder **`__pycache__/`**, serta file tes lokal murni `index.html` dan `mulai_tes_lokal.bat`.
