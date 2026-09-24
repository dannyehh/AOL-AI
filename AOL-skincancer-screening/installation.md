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
opencv-python
scikit-learn
scikit-image
pandas
numpy
shap
joblib
fastapi
uvicorn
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

File model (`.pkl`) **tidak** disimpan di git (lihat `.gitignore`). Hasil training dari Google Colab harus diunduh manual dan ditaruh di path yang sesuai `MODEL_PATH` pada `.env` (default: `apps/ml-service/model/model_kanker_kulit.pkl`). Kalau file belum ada, ml-service tidak akan bisa jalan — training pipeline ada terpisah, lihat `docs/domain-knowledge.md` untuk konteks datasetnya.

## Troubleshooting umum

| Masalah | Kemungkinan penyebab |
|---|---|
| `npm install` gagal di workspace | Pastikan Node.js versi 20+, cek dengan `node --version` |
| `ModuleNotFoundError` di ml-service | venv belum diaktifkan sebelum `pip install`/menjalankan server |
| API gateway gak bisa connect ke ml-service | Cek `ML_SERVICE_URL` di `.env` sesuai port ml-service yang aktif |
| Model gak ketemu saat inference | Path `MODEL_PATH` di `.env` belum sesuai lokasi file `.pkl` yang diunduh |
