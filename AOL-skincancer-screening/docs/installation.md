# Panduan Instalasi

## Requirement

- **Node.js 24** (versi di `.nvmrc`, sama dengan deploy; minimal 20) — pakai `nvm use` kalau punya nvm
- **npm 10+** (bundled dengan Node)
- **Python 3.10+**
- **pip**
- **git**

Opsional tapi disarankan: [Claude Code](https://code.claude.com) (extension VSCode atau CLI) untuk kerja dibantu AI, konteksnya sudah disiapkan di `CLAUDE.md`.

## 1. Clone repo

```bash
git clone <url-repo-kalian>
cd <nama-folder-repo>
```

## 2. Setup frontend + backend (npm workspace)

```bash
npm install
```

Ini otomatis install dependency `apps/web` dan `apps/api` sekaligus (keduanya terdaftar di `workspaces` pada `package.json` root). Jalankan dari **root repo**, bukan dari dalam `apps/api` atau `apps/web`.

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
timm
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
cp env.example .env          # Mac/Linux
copy env.example .env        # Windows (PowerShell / cmd)
```

Satu file `.env` di root repo dipakai bersama oleh `apps/api`, `apps/ml-service`, dan `apps/web`. File ini sudah di-`.gitignore`, jadi **jangan pernah di-commit**. `env.example` adalah template tanpa rahasia yang ikut di-commit.

Untuk development, nilai default sudah cukup. Satu-satunya yang opsional untuk diisi:

| Variabel | Kapan perlu |
|---|---|
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Supaya chatbot memakai LLM. Daftar gratis di openrouter.ai → **Keys**; pilih model berakhiran `:free`. Kalau dikosongkan, chatbot tetap jalan dengan jawaban template. Tidak ada API berbayar yang dipakai |

Daftar lengkap variabel `apps/api` dan artinya: [`apps/api/README.md`](../apps/api/README.md#konfigurasi-env-di-root-repo).

## 5. Jalankan development

Ada 3 program yang perlu jalan bersamaan. Buka terminal terpisah untuk masing-masing (semua dari root repo):

```bash
# Terminal 1: ml-service (Python, venv harus aktif)
cd apps/ml-service
source venv/bin/activate        # Windows: venv\Scripts\activate
uvicorn server:app --port 8000

# Terminal 2: API gateway
npm run dev:api

# Terminal 3: frontend
npm run dev:web
```

`npm run dev` menjalankan web + api sekaligus dalam satu terminal, tetapi baru bisa dipakai setelah `apps/web` berisi project React. Sebelum itu, perintah tersebut gagal dengan `No workspaces found: --workspace=apps/web`. Pakai `npm run dev:api` saja.

> **Catatan ml-service:** `server.py` otomatis mencari folder `ORCHESTRATOR (xgboost dan effnet)/` di folder induk (bisa juga diatur lewat env `ORCH_DIR`), dan bobot model di `MODEL_DIR` atau `apps/ml-service/model/`. Folder `model/` tidak ikut di git; isinya harus diunduh manual (lihat "Model terlatih" di bawah). Variabel lain yang didukung tertulis di bagian atas `server.py`.

Default port:
- Frontend (Vite): `http://localhost:5173`
- API gateway (NestJS): `http://localhost:3000`
- ML service (Python): `http://localhost:8000`

## 6. Verifikasi

```bash
npm run typecheck   # cek TypeScript di semua workspace yang sudah ada
npm run test        # jalankan unit test di semua workspace yang sudah ada
npm run test:e2e --workspace=apps/api   # e2e test API gateway
```

Cek sistem berjalan: buka `http://localhost:3000/health` di browser.
- `"status":"ok"` (HTTP 200): API gateway dan ml-service siap.
- `"status":"tidak_siap"` (HTTP 503): API gateway jalan, tetapi ml-service belum jalan atau masih memuat model (start pertama butuh beberapa detik).

Untuk ml-service, jalankan test Python dengan `pytest` dari dalam `apps/ml-service` (setelah `pip install pytest` kalau belum ada).

## Model terlatih

Bobot model (`.pth`) **tidak** disimpan di git (lihat `.gitignore`). Hasil training dari Kaggle (GPU) harus diunduh manual dan ditaruh di folder `MODEL_DIR` pada `.env` (default: `apps/ml-service/model/`). Inference berjalan di CPU, tidak butuh GPU lokal.

Isi folder `MODEL_DIR`:

| File | Asal |
|---|---|
| `effnet_fold0.pth` … `effnet_fold4.pth`, `inference_config.json` | Notebook EfficientNet v3 |
| `xgb_meta_fold0.json` … `xgb_meta_fold4.json`, `metadata_features.json` | Notebook XGBoost metadata |
| `orchestrator.json`, `triage_config.json` | Notebook orchestrator |

Kalau file dari Kaggle tersimpan sebagai `.zip` padahal aslinya `.pth`, ganti saja ekstensinya; format `.pth` memang zip di dalamnya.

Arsitektur saat dimuat harus sama dengan saat training: `timm.create_model("efficientnet_b2", pretrained=False, num_classes=7)`, input 288×384 (tinggi×lebar, resize bicubic tanpa crop), normalisasi ImageNet. Muat tiap fold dengan `ckpt = torch.load(path, map_location="cpu", weights_only=True)` lalu `model.load_state_dict(ckpt["model_state_dict"])`. Logit 5 fold dirata-rata sebelum masuk orchestrator. Kalau file belum lengkap, ml-service tidak akan bisa jalan. Training pipeline ada terpisah, lihat `docs/training.md`.

## Troubleshooting umum

| Masalah | Kemungkinan penyebab |
|---|---|
| `npm install` gagal di workspace | Pastikan Node.js versi 20+, cek dengan `node --version` |
| `npm` / `node` tidak dikenali (`is not recognized`) setelah install Node.js | Terminal/VS Code dibuka sebelum Node.js terpasang. Tutup **semua** jendela VS Code / terminal, lalu buka lagi |
| `npm.ps1 cannot be loaded because running scripts is disabled` (Windows PowerShell) | Windows memblokir script PowerShell. Jalankan sekali: `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` (jawab `Y`), atau ketik `npm.cmd` sebagai ganti `npm` |
| API gateway berhenti saat start dengan `Environment variable tidak valid` | Ada nilai salah di `.env` (mis. `API_PORT=abc`). Pesan error menyebut variabel mana yang salah |
| `npm run dev` gagal dengan `No workspaces found: --workspace=apps/web` | Frontend belum dibuat. Pakai `npm run dev:api` |
| `/health` atau `/predict` membalas 503 | ml-service belum jalan, atau masih memuat model |
| `/predict` membalas 429 | Lebih dari 10 permintaan per menit dari IP yang sama. Tunggu 1 menit |
| Chatbot selalu menjawab "Maaf, asisten sedang tidak dapat dihubungi" | `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` di `.env` kosong atau salah. Restart API gateway setelah mengubah `.env` |
| `ModuleNotFoundError` di ml-service | venv belum diaktifkan sebelum `pip install`/menjalankan server |
| API gateway gak bisa connect ke ml-service | Cek `ML_SERVICE_URL` di `.env` sesuai port ml-service yang aktif |
| Model gak ketemu saat inference | `MODEL_DIR` di `.env` belum sesuai folder tempat file model diunduh, atau ada file yang kurang (lihat tabel "Model terlatih") |
