# Paket Modul ML, Orchestrator, & Triase (`v1.1`)

Folder ini merangkum seluruh artefak dan modul terbaru pipeline skrining kanker kulit (`effnet-b2-5fold_xgb-5fold_lr-v1.1`) yang siap diintegrasikan ke repo **`AOL-AI`**.

---

## Struktur Isi Folder

### 1. Root (`arsitektur_pipeline_skrining_v1.1.png`)
- **`arsitektur_pipeline_skrining_v1.1.png`** — Diagram arsitektur end-to-end terbaru (`FE -> apps/api -> apps/ml-service -> OpenRouter LLM -> FE`), mencakup Gerbang Validasi Foto (`cek_kualitas_foto` + `CLIP ViT-B-32`), Base Models (`EfficientNet-B2` 5-fold + `XGBoost` 5-fold), Orchestrator (`LR 14f` + `Fallback LR 7f`), dan Standar Triase If/Else.

### 2. `ORCHESTRATOR (xgboost dan effnet)/` *(Tahap 3 & Tahap 4 — Murni NumPy)*
- **`orchestrator.py`** — Inferensi Logistic Regression 14 fitur (`effnet_xgb_lr14`), otomatis beralih ke Fallback 7 fitur (`fallback_effnet_only_lr7`) bila metadata kosong/tidak valid, lengkap dengan validator 19 kolom one-hot (`validate_and_encode_metadata`).
- **`triage.py`** — Gerbang kualitas piksel dasar (`cek_kualitas_foto`, `min_lap_var=10.0`) + aturan keputusan `RISIKO_TINGGI`, `PERLU_PEMERIKSAAN`, `TIDAK_PASTI`, `RISIKO_RENDAH`, `FOTO_TIDAK_VALID` beserta `SARAN_FOTO_TIDAK_VALID` per alasan penolakan.
- **`pipeline.py`** — Penyusun JSON hasil akhir sesuai kontrak API `docs/architecture.md` (11 field wajib + info tambahan `mode_inferensi` & `top_3_kelas`).
- **`orchestrator.json`**, **`triage_config.json`**, **`metadata_features.json`** — Bobot, temperatur kalibrasi, ambang triase (terkunci dari OOF 9.010 gambar, Sensitivitas Ganas Test `96,34%`), dan skema fitur metadata.
- **`final_eval.json`**, **`oof_orchestrator_predictions.csv`**, **`test_orchestrator_predictions.csv`** — Rekap metrik evaluasi dan hasil prediksi.
- **`orchestrator_effnet_xgb.ipynb`**, **`Ringkasan_Orchestrator_EffNet_XGBoost.pdf`**, & **`plots/01..06_*.png`** — Notebook eksekusi lengkap, laporan ringkas 4 halaman, dan 6 grafik evaluasi.

### 3. `AOL-skincancer-screening/apps/ml-service/` *(Tahap 1, Tahap 2, & FastAPI Server)*
- **`photo_gate.py`** — Gerbang foto 2 lapis: kualitas piksel dasar + deteksi isi gambar `CLIP ViT-B-32` (`lesi_kulit`, `kulit_polos -> tidak_terdeteksi_lesi`, `bukan_kulit -> bukan_foto_kulit`) serta dukungan baca format JPG/PNG/WebP/JXL (`open_image_rgb`).
- **`base_models.py`** — Loader & inferensi 5 fold `EfficientNet-B2` (`384x288` bicubic) dan 5 fold `XGBoost`, otomatis mendukung `MODEL_DIR=./model` maupun `HAIR_REMOVAL` sesuai `env.example`.
- **`server.py`** — FastAPI endpoint `GET /health` dan `POST /predict` (`multipart/form-data`: `image`, opsional `age`, `sex`, `localization`). Otomatis mendeteksi lokasi folder `ORCHESTRATOR (xgboost dan effnet)` maupun `MODEL_DIR`.
- **`inference_config.json`** — Spesifikasi resmi input & preprocessing EfficientNet-B2 5-fold (`v3`).
- **`requirements.txt`** — Daftar dependency Python `apps/ml-service`.

---

## Cara Menjalankan `apps/ml-service` (Untuk Tim Backend / Deploy)

1. Install dependency:
   ```bash
   pip install -r requirements.txt
   ```
2. Buat folder `model/` di dalam `apps/ml-service/` (sesuai `MODEL_DIR=./model` pada `env.example`), lalu taruh 10 file bobot model dasar dari Hugging Face / Kaggle:
   - `effnet_fold0.pth` s.d. `effnet_fold4.pth`
   - `xgb_meta_fold0.json` s.d. `xgb_meta_fold4.json`
   *(File `.pth` & `.zip` sengaja tidak dimasukkan ke GitHub karena ukuran besar & masuk `.gitignore`.)*
3. Jalankan server:
   ```bash
   python server.py
   ```
   Server berjalan di `http://127.0.0.1:8000` (atau sesuai `ML_SERVICE_HOST` & `ML_SERVICE_PORT`).
