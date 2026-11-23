# Panduan Instalasi

## Requirement

- **Node.js 20+** (lihat `.nvmrc` di root — pakai `nvm use` kalau punya nvm)
- **npm 10+** (bundled dengan Node)
- **Python 3.10+**
- **pip**
- **git**

Opsional tapi disarankan: [Claude Code](https://code.claude.com) (extension VSCode atau CLI) untuk kerja dibantu AI, konteksnya sudah disiapkan di `CLAUDE.md`.

## 1. Clone repo

```bash
git clone <url-repo-kalian>
cd skin-cancer-detector
```

## 2. Setup frontend + backend (npm workspace)

```bash
npm install
```

Ini otomatis install dependency `apps/web` dan `apps/api` sekaligus (keduanya terdaftar di `workspaces` pada `package.json` root).

## 3. Setup ML service (Python) — terpisah dari npm

```bash
cd apps/ml-service
python -m venv venv

# aktifkan venv
source venv/bin/activate        # Mac/Linux
venv\Scripts\activate           # Windows

pip install -r requirements.txt
cd ../..
```

`requirements.txt` di `apps/ml-service` minimal berisi:
```
torch
torchvision
opencv-python
scikit-learn
xgboost
pandas
numpy
pillow
grad-cam   # hanya kalau Grad-CAM jadi dipakai
fastapi
uvicorn
python-multipart
```

## 4. Environment variables

```bash
cp .env.example .env
```

Isi sesuai kebutuhan lokal — untuk development biasanya nilai default di `.env.example` sudah cukup (tidak ada API key eksternal yang wajib diisi, karena sistem ini tidak bergantung API AI berbayar).

## 5. Jalankan development

Buka 3 terminal terpisah (atau pakai `npm run dev` untuk web+api sekaligus, ml-service tetap manual karena beda runtime):

```bash
# Terminal 1 — web + api sekaligus
npm run dev

# Terminal 2 — ml-service (Python, venv harus aktif)
cd apps/ml-service
source venv/bin/activate   # kalau belum aktif
uvicorn main:app --reload --port 8000
```

Default port:
- Frontend (Vite): `http://localhost:5173`
- API gateway (NestJS): `http://localhost:3000`
- ML service (Python): `http://localhost:8000`

## 6. Verifikasi

```bash
npm run typecheck   # cek TypeScript di web + api
npm run test        # jalankan test suite yang ada
```

Untuk ml-service, jalankan test Python dengan `pytest` dari dalam `apps/ml-service` (setelah `pip install pytest` kalau belum ada).

## Model terlatih

Bobot model EfficientNet (`.pth`) **tidak** disimpan di git (lihat `.gitignore`). Hasil fine-tuning dari Kaggle/Colab (GPU) harus diunduh manual dan ditaruh di path yang sesuai `MODEL_PATH` pada `.env` (default: `apps/ml-service/model/best_effnet.pth`). Inference berjalan di CPU, tidak butuh GPU lokal. Arsitektur saat dimuat harus sama dengan saat training: `torchvision.models.efficientnet_b2` dengan head `Dropout(0.3) + Linear(1408, 7)`, input 240×320 (tinggi×lebar, resize tanpa crop), normalisasi ImageNet. File berisi paket `state_dict` + metadata: muat dengan `ckpt = torch.load(path, map_location="cpu", weights_only=True)` lalu `model.load_state_dict(ckpt["state_dict"])`. Selain itu ml-service butuh `xgb_meta_fold{0..4}.json`, `metadata_features.json`, `orchestrator.json`, dan `triage_config.json` di folder `MODEL_DIR`. Kalau file belum ada, ml-service tidak akan bisa jalan — training pipeline ada terpisah, lihat `docs/domain-knowledge.md` untuk konteks datasetnya.

## Troubleshooting umum

| Masalah | Kemungkinan penyebab |
|---|---|
| `npm install` gagal di workspace | Pastikan Node.js versi 20+, cek dengan `node --version` |
| `ModuleNotFoundError` di ml-service | venv belum diaktifkan sebelum `pip install`/menjalankan server |
| API gateway gak bisa connect ke ml-service | Cek `ML_SERVICE_URL` di `.env` sesuai port ml-service yang aktif |
| Model gak ketemu saat inference | Path `MODEL_PATH` di `.env` belum sesuai lokasi file `.pth` yang diunduh |
