# apps/api: API gateway (NestJS)

Perantara antara website (`apps/web`) dengan ml-service (`apps/ml-service`) dan chatbot LLM (OpenRouter). Frontend **hanya** berbicara ke sini.

```
apps/web (React, :5173) ──► apps/api (NestJS, :3000) ──► apps/ml-service (FastAPI, :8000)
                                     │
                                     └──► OpenRouter (LLM, chatbot)
```

Tugasnya:
- **Validasi** input sebelum diteruskan (format & ukuran foto, isian metadata, pesan chat).
- **Meneruskan** foto ke ml-service dan **menyaring** jawabannya sesuai kontrak.
- **Chatbot**: memanggil OpenRouter dengan pengaman (cek kontradiksi, tanda bahaya, fallback template). API key OpenRouter hanya ada di sini.
- **Rate limiting** per IP.

Kontrak lengkap (request, response, kode error): [`docs/architecture.md`](../../docs/architecture.md), bagian "Kontrak API".

## Endpoint

| Endpoint | Isi | Rate limit |
|---|---|---|
| `GET /health` | 200 kalau ml-service siap, 503 kalau tidak | Tidak dibatasi |
| `POST /predict` | `multipart/form-data`: `image` (JPG/PNG ≤15 MB), `age?`, `sex?`, `localization?` → hasil skrining | 10 per menit |
| `POST /chat` | JSON: `hasil_skrining`, `pesan`, `riwayat?` → jawaban chatbot | 20 per menit |

## Menjalankan

**Requirement:** Node.js 20+ (cek `node -v`). Semua perintah dijalankan dari **root repo** (folder yang berisi `package.json` utama), bukan dari `apps/api`.

```bash
# 1. Install dependency (sekali; sekaligus untuk apps/web dan apps/api)
npm install

# 2. Buat file .env dari template (sekali)
cp env.example .env          # Windows PowerShell: copy env.example .env

# 3. Jalankan API (mode development, otomatis restart saat file disimpan)
npm run dev:api
```

Berhasil kalau muncul `API gateway jalan di http://localhost:3000`. Cek di browser: `http://localhost:3000/health`.

- Kalau ml-service belum jalan, `/health` membalas **503** dan `/predict` membalas **503**. Itu normal; jalankan ml-service dulu (lihat [`docs/installation.md`](../../docs/installation.md)).
- Kalau `OPENROUTER_API_KEY` kosong, `/chat` tetap jalan dengan jawaban template (`sumber: "template"`).

Mode produksi:

```bash
npm run build --workspace=apps/api
npm run start:prod --workspace=apps/api
```

### Mencoba endpoint dari terminal

```bash
# Cek kesiapan
curl http://localhost:3000/health

# Skrining (ganti path foto)
curl -F "image=@foto-lesi.jpg" -F "age=45" -F "sex=female" -F "localization=back" http://localhost:3000/predict

# Chatbot (hasil_skrining = salin JSON dari /predict)
curl -H "Content-Type: application/json" \
     -d '{"hasil_skrining": { ... }, "pesan": "Ini bahaya nggak?"}' \
     http://localhost:3000/chat
```

## Konfigurasi (`.env` di root repo)

Dibaca dan divalidasi saat start (`src/config/env.schema.ts`). Nilai yang salah, mis. `API_PORT=abc`, membuat server berhenti dengan pesan jelas.

| Variabel | Default | Keterangan |
|---|---|---|
| `API_PORT` | `3000` | Port API gateway |
| `ML_SERVICE_URL` | `http://localhost:8000` | Alamat ml-service |
| `ML_TIMEOUT_SECONDS` | `60` | Batas waktu menunggu `/predict` dari ml-service |
| `CORS_ORIGIN` | `http://localhost:5173` | Origin frontend yang boleh memanggil API (pisahkan dengan koma) |
| `OPENROUTER_API_KEY` | kosong | API key OpenRouter. **Jangan di-commit, jangan dikirim ke frontend** |
| `OPENROUTER_MODEL` | kosong | Nama model gratis OpenRouter (berakhiran `:free`). Boleh beberapa, dipisah koma: model pertama dicoba duluan, berikutnya cadangan otomatis kalau penuh/error. Yang disepakati tim: `google/gemma-4-31b-it:free,nvidia/nemotron-3-ultra-550b-a55b:free` |
| `LLM_TIMEOUT_SECONDS` | `30` | Batas waktu menunggu jawaban LLM. Nemotron (cadangan) butuh 6–27 detik, jadi jangan diturunkan di bawah ~30 |

`apps/api/.env` (kalau ada) menimpa nilai dari `.env` root.

## Struktur kode

```
src/
├── main.ts                     Titik start: baca config, CORS, listen di API_PORT
├── app.module.ts               Modul utama: config, rate limit, dan semua modul endpoint
├── common/
│   └── http-error.filter.ts    Semua error diseragamkan: { statusCode, error, message, detail }
├── config/
│   ├── env.schema.ts           Daftar + validasi environment variable
│   └── rate-limit.ts           Angka batas rate limit
├── health/                     GET /health
├── predict/
│   ├── predict.controller.ts   POST /predict: urutan pemeriksaan input
│   ├── predict.schema.ts       Aturan metadata, batas 15 MB, bentuk response
│   └── image-type.ts           Deteksi JPG/PNG dari isi file (magic bytes)
├── ml-service/
│   └── ml-service.client.ts    Satu-satunya tempat yang memanggil ml-service
└── chat/
    ├── chat-content.ts         SEMUA TEKS CHATBOT: system prompt, template, daftar kata pengaman
    ├── safety.ts               Cek tanda bahaya, kontradiksi, potong jawaban
    ├── openrouter.client.ts    Memanggil OpenRouter (tidak pernah melempar error)
    ├── chat.service.ts         Alur lengkap /chat
    └── chat.controller.ts      POST /chat: validasi input
```

Mengubah teks chatbot (prompt, template, daftar kata): cukup edit `src/chat/chat-content.ts`, lalu jalankan tes.

## Tes

```bash
npm test --workspace=apps/api              # unit test (src/**/*.spec.ts)
npm run test:e2e --workspace=apps/api      # e2e test lewat HTTP (test/*.e2e-spec.ts)
npm run typecheck --workspace=apps/api     # cek tipe TypeScript
```

Tes tidak butuh ml-service atau OpenRouter sungguhan: keduanya dipalsukan (`vi.stubGlobal('fetch', ...)` atau `overrideProvider`).

## Catatan teknis

- NestJS v12, **ESM**: import relatif wajib diakhiri `.js` (mis. `import { X } from './x.js'`), dan tes memakai **Vitest** (`vi.fn()`, bukan `jest.fn()`).
- Foto hanya disimpan di memori selama request, tidak pernah ditulis ke disk. Tidak ada percakapan atau metadata yang disimpan di server.
- Rate limit dihitung di memori server (reset saat restart). Saat deploy di belakang proxy/hosting, aktifkan `trust proxy` supaya IP pengguna terbaca benar, bukan IP proxy.
