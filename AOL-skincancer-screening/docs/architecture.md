# Arsitektur

Sumber rancangan: **Rancangan Pipeline Skrining Kanker Kulit** (`notebook/Rancangan_Pipeline_Skrining_Kanker_Kulit.pdf`, versi 1.0). Dokumen ini merangkum keputusan dari PDF itu untuk dipakai sehari-hari. Kalau ada perbedaan, sepakati di tim lalu perbarui keduanya.

Prinsip utama:
- **Keputusan diambil oleh model kecil dan aturan yang bisa diaudit.** LLM hanya menjelaskan hasil dan tidak pernah mengubah status.
- **Semua model memakai pembagian data dan format file yang sama** (`folds.csv`, format prediksi PDF bagian 6), supaya bisa digabung tanpa kebocoran data.
- **"Confidence" bukan sekadar probabilitas tertinggi.** Probabilitas dikalibrasi dulu, lalu dibaca bersama risiko ganas dan selisih antar kelas.

## Alur sistem

```
┌───────────────────────────── WEBSITE (apps/web) ─────────────────────────────┐
│  Upload foto + form umur, jenis kelamin, lokasi lesi (boleh "tidak tahu")    │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       ▼
                      apps/api (NestJS): auth, validasi, rate limit
                                       ▼
┌──────────────────────────────── apps/ml-service (Python) ────────────────────────────────┐
│ [0] Gerbang kualitas foto ── tidak valid ──► status FOTO_TIDAK_VALID (berhenti di sini) │
│        │ valid                                                                           │
│        ▼                                                                                 │
│ [1] EfficientNet-B2 ──────────────► 7 probabilitas ─┐                                    │
│ [2] XGBoost metadata (5 model fold) ► 7 probabilitas ─┤                                   │
│                                                      ▼                                   │
│ [3] Orchestrator: Logistic Regression (14 fitur → 7 kelas)                               │
│        ▼                                                                                 │
│ [4] Kalibrasi (temperature scaling) ──► probabilitas terkalibrasi                        │
│        ▼                                                                                 │
│ [5] Aturan triase if/else ──► status + tingkat keyakinan + saran template                │
│        ▼                                                                                 │
│     JSON hasil                                                                           │
└───────────────────────────────────────┬──────────────────────────────────────────────────┘
                                        ▼
                 Website menampilkan hasil + tombol "Tanya Chatbot"
                                        ▼
            apps/api ──► OpenRouter (LLM) dengan JSON hasil + pertanyaan pengguna
                                        ▼
            Pengaman: cek jawaban LLM tidak bertentangan dengan status
                                        ▼
                         Jawaban chatbot ke pengguna
```

**Urutannya penting: status sudah final sebelum LLM dipanggil.**

## Tanggung jawab tiap layer

| Layer | Isi |
|---|---|
| `apps/web` (React) | Upload foto, form metadata (umur, jenis kelamin, lokasi lesi), tampilan hasil per status, disclaimer, UI chatbot (riwayat chat disimpan di sisi browser selama sesi). Tidak ada logic klasifikasi. |
| `apps/api` (NestJS) | Auth, validasi upload (tipe/ukuran file), rate limiting, meneruskan ke ml-service, endpoint `/chat` ke OpenRouter beserta pengamannya. **API key OpenRouter hanya ada di sini.** |
| `apps/ml-service` (Python, FastAPI) | Gerbang kualitas foto, EfficientNet, XGBoost, orchestrator, kalibrasi, aturan triase, JSON hasil. Semua model dan konfigurasi dimuat sekali saat start. |

## Komponen di `apps/ml-service`

| No | Komponen | Detail | File |
|---|---|---|---|
| 0 | Gerbang foto | Sisi terpendek ≥ 224 px, blur (variansi Laplacian), terlalu gelap/terang. Deteksi "bukan kulit" opsional. Model 7 kelas tidak bisa bilang "ini bukan lesi", jadi gerbang ini wajib. | `preprocessing.py` (hair removal opsional, env `HAIR_REMOVAL`) |
| 1 | EfficientNet-B2 | timm (`efficientnet_b2`, 7 kelas), input 288×384 (tinggi×lebar), resize bicubic tanpa crop, normalisasi ImageNet, tanpa TTA. 5 model fold: logit dirata-rata dulu, baru masuk orchestrator. Tiap checkpoint berisi `model_state_dict` (bobot EMA) + metadata. Cara preprocessing lengkap di `inference_config.json`. | `effnet_fold{0..4}.pth`, `inference_config.json` |
| 2 | XGBoost metadata | Fitur `age` (NaN dibiarkan), `sex`, `localization`. Dilarang: `dx_type`, `lesion_id`, `image_id`. Prediksi = rata-rata 5 model fold. | `xgb_meta_fold{0..4}.json`, `metadata_features.json` |
| 3 | Orchestrator | Input `log(p + 1e-6)` dari 7 kelas EfficientNet + 7 kelas XGBoost. Hanya dipakai kalau menang melawan "EfficientNet saja" dan "rata-rata berbobot"; varian terpilih tercatat di file. | `orchestrator.json` |
| 4 | Kalibrasi | Temperature scaling, satu angka `T`. | `triage_config.json` |
| 5 | Triase | Aturan if/else di bawah, ambang dari data (bukan ditebak). | `triage_config.json` |

Urutan kelas wajib sama di semua komponen: `akiec, bcc, bkl, df, mel, nv, vasc` (indeks 0–6). Kelompok ganas: `mel, bcc, akiec`.

**Kondisi data sekarang (Opsi A):** EfficientNet (`notebook/maksimalin-effnett-aol-ai-v3.ipynb`) dan XGBoost (`notebook/xgboost-metadata-oof.ipynb`) sama-sama 5 fold dengan `folds.csv` yang sama. Orchestrator, kalibrasi, dan ambang triase dipelajari dari OOF 9.010 gambar. Notebook orchestrator sedang dibuat. Opsi B (belajar dari val 1.009 gambar) tidak dipakai lagi.

## Aturan triase (PDF bagian 8)

```
p            = probabilitas terkalibrasi 7 kelas
risiko_ganas = p[mel] + p[bcc] + p[akiec]
p_top        = probabilitas tertinggi,  margin = p_top − p_kedua

if not foto_valid:              status = FOTO_TIDAK_VALID    # minta foto ulang, tanpa prediksi
elif risiko_ganas >= T_TINGGI:  status = RISIKO_TINGGI       # segera ke dokter kulit
elif risiko_ganas >= T_RENDAH:  status = PERLU_PEMERIKSAAN   # belum pasti, cek ke dokter
elif p_top < C_MIN:             status = TIDAK_PASTI         # model ragu di antara kelas jinak
else:                           status = RISIKO_RENDAH       # kemungkinan jinak, pantau berkala

tingkat_keyakinan: tinggi (p_top ≥ K_TINGGI dan margin ≥ M_TINGGI), sedang (p_top ≥ K_SEDANG), rendah
```

Cara memilih ambang: `T_RENDAH` dari target sensitivitas ganas (mulai 95%), `T_TINGGI` dari presisi ganas (mulai 80%), `C_MIN` dari persentil rendah `p_top` pada tebakan jinak yang benar. Untuk setiap pilihan laporkan sensitivitas ganas, spesifisitas, dan persentase yang dirujuk ke dokter.

## Kontrak API

Frontend hanya berbicara ke `apps/api` (default `http://localhost:3000`, env `VITE_API_URL`). `apps/api` yang meneruskan ke ml-service dan OpenRouter. Implementasi: `apps/api/src/`.

| Endpoint | Untuk | Rate limit per IP |
|---|---|---|
| `GET /health` | Cek sistem siap sebelum pengguna mengunggah | Tidak dibatasi |
| `POST /predict` | Foto (+ metadata) → hasil skrining | 10 per menit |
| `POST /chat` | Hasil skrining + pertanyaan → jawaban chatbot | 20 per menit |

Batas rate limit diatur di `apps/api/src/config/rate-limit.ts`.

### Format error (semua endpoint)

Semua error dari semua endpoint memakai **satu bentuk yang sama**:

```json
{ "statusCode": 400, "error": "Bad Request", "message": "Isian tidak valid.",
  "detail": ["age harus berupa angka", "sex harus salah satu dari: male, female, unknown"] }
```

| Field | Tipe | Keterangan |
|---|---|---|
| `statusCode` | number | Sama dengan kode status HTTP |
| `error` | string | Nama status HTTP standar (mis. `Bad Request`). Untuk logika, bukan untuk ditampilkan |
| `message` | string | **Selalu satu teks** bahasa Indonesia, siap ditampilkan ke pengguna |
| `detail` | string[] | **Selalu ada.** Rincian per isian yang salah (error validasi); kosong `[]` untuk error lain |

Pesan bawaan library (bahasa Inggris, mis. "File too large", "Unexpected end of JSON input") diganti pesan bahasa Indonesia. Error tak terduga dibalas 500 "Terjadi kesalahan pada server." tanpa detail internal (detail hanya dicatat di log server). Implementasi: `apps/api/src/common/http-error.filter.ts`.

| Kode | Arti | Contoh `message` |
|---|---|---|
| 400 | Isian tidak valid | "Isian tidak valid." (rincian di `detail`), "Field \"image\" wajib berisi file foto.", "Format foto harus JPG atau PNG.", "File foto rusak atau tidak bisa dibaca.", "Isi permintaan harus JSON yang valid." |
| 404 | Alamat tidak ada | "Alamat tidak ditemukan." |
| 413 | Foto lebih dari 15 MB | "Ukuran foto maksimal 15 MB." |
| 415 | `/predict` tidak dikirim sebagai `multipart/form-data` | "Foto harus dikirim sebagai multipart/form-data." |
| 429 | Rate limit terlampaui | "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi." |
| 502 | ml-service membalas error atau format yang tidak sesuai kontrak | "Terjadi kesalahan pada layanan analisis." |
| 503 | ml-service mati / tidak bisa dihubungi | "Layanan analisis sedang tidak tersedia. Silakan coba lagi nanti." |
| 504 | ml-service lebih lama dari `ML_TIMEOUT_SECONDS` (default 60 detik) | "Analisis foto terlalu lama. Silakan coba lagi." |
| 500 | Error tak terduga di `apps/api` | "Terjadi kesalahan pada server." |

### `GET /health` (web → api → ml-service)

Gateway menanyakan `GET /health` ke ml-service (batas 3 detik). **200** kalau ml-service siap, **503** kalau mati, belum selesai memuat model, atau membalas format yang tidak dikenal. Frontend bisa memanggilnya saat halaman dibuka dan menampilkan "server sedang tidak siap" sebelum pengguna repot mengunggah.

```json
{ "status": "ok", "api": "ok",
  "ml_service": { "terhubung": true, "siap": true, "versi_model": "effnet-b2-5fold_xgb-5fold_lr-v1.1" } }
```

Saat tidak siap: `"status": "tidak_siap"`, dan `ml_service.terhubung` / `ml_service.siap` menunjukkan penyebabnya. Info internal ml-service (`device`, `clip_model`) tidak diteruskan.

### `POST /predict` (web → api → ml-service)

Request: `multipart/form-data`

| Field | Wajib | Nilai | Kalau dilewati |
|---|---|---|---|
| `image` | Ya | File foto **JPG atau PNG, maksimal 15 MB**. Format dicek dari isi file (*magic bytes*), bukan dari nama file | — |
| `age` | Tidak | Bilangan bulat 0–100 | Tidak diteruskan; ml-service memakai `NaN` (XGBoost menangani nilai kosong) |
| `sex` | Tidak | `male`, `female`, `unknown` | Tidak diteruskan; ml-service memakai `unknown` |
| `localization` | Tidak | Salah satu dari 15 nilai di tabel bawah | Tidak diteruskan; ml-service memakai `unknown` |

Daftar nilai sama persis dengan data latih XGBoost (`metadata_features.json`). `apps/api` menolak nilai di luar daftar (HTTP 400). Isian kosong (`""`) dianggap tidak diisi. `apps/api` sengaja **tidak** mengisi nilai default sendiri: kalau semua metadata kosong, ml-service otomatis memakai orchestrator fallback (EfficientNet saja). Field lain yang diterima `server.py` (`strict_fallback`, `use_clip`) tidak diteruskan dari pengguna.

#### Form metadata di website

Form muncul di halaman unggah, **di bawah foto**. Semua isian boleh dilewati dengan pilihan "Tidak tahu", jadi pengguna tidak tertahan. Kalau sering dilewati, sumbangan cabang XGBoost mengecil, tapi sistem tetap jalan. Metadata hanya dipakai untuk prediksi: tidak disimpan dan **tidak dikirim ke LLM**.

| Isian | Tampilan untuk pengguna | Nilai yang dikirim |
|---|---|---|
| Umur | Angka (tahun) | `age` |
| Jenis kelamin | Laki-laki / Perempuan / Tidak ingin menyebutkan | `male` / `female` / `unknown` |
| Lokasi lesi | Kepala: Kulit kepala, Wajah, Telinga, Leher | `scalp`, `face`, `ear`, `neck` |
| | Badan: Dada, Perut, Punggung, Badan (lainnya), Area kelamin | `chest`, `abdomen`, `back`, `trunk`, `genital` |
| | Anggota gerak: Lengan, Tangan (selain telapak), Tungkai (paha/betis), Kaki (selain telapak), Telapak tangan/kaki | `upper extremity`, `hand`, `lower extremity`, `foot`, `acral` |
| | Tidak tahu | `unknown` |

Response (PDF 10.1):

| Field | Tipe | Keterangan |
|---|---|---|
| `status` | string | `FOTO_TIDAK_VALID`, `RISIKO_TINGGI`, `PERLU_PEMERIKSAAN`, `TIDAK_PASTI`, `RISIKO_RENDAH` |
| `kelas_teratas` | string \| null | Kode kelas; `null` jika foto tidak valid |
| `nama_kelas` | string \| null | Nama Indonesia |
| `kategori` | string \| null | `ganas` atau `jinak` |
| `probabilitas` | object | 7 probabilitas terkalibrasi, 3 desimal (kosong jika foto tidak valid) |
| `risiko_ganas` | float \| null | `p[mel] + p[bcc] + p[akiec]` |
| `tingkat_keyakinan` | string \| null | `tinggi`, `sedang`, `rendah` |
| `saran` | string | Teks template per status (bukan dari LLM) |
| `alasan_tidak_valid` | string \| null | Hanya untuk `FOTO_TIDAK_VALID` (mis. `blur`) |
| `disclaimer` | string | Teks tetap |
| `versi_model` | string | Untuk pelacakan, mis. `effnet-b2-5fold-v3_xgbmeta5f_lr` |
| `top_3_kelas` | array | 3 kelas teratas: `{kelas, nama_kelas, kategori, probabilitas}`. Kosong jika foto tidak valid |
| `validasi_metadata` | string[] | Catatan dari ml-service soal metadata (mis. "age kosong -> NaN"). Boleh tidak ditampilkan. **Tidak dikirim ke LLM** karena bisa memuat umur/lokasi |

`top_3_kelas` dan `validasi_metadata` ditambahkan atas kesepakatan tim. Field lain dari ml-service (`detail_validasi_foto`, `waktu_ms`, `mode_inferensi`, `metadata_terpakai`, `catatan_kelas_teratas`) **dibuang** oleh `apps/api` karena info internal. Kalau ml-service membalas di luar skema ini (mis. `status` tidak dikenal), `apps/api` membalas **502**.

Error: 400, 413, 415, 429, 502, 503, 504 (lihat "Format error").

Contoh:

```json
{
  "status": "RISIKO_RENDAH",
  "kelas_teratas": "nv",
  "nama_kelas": "Nevus melanositik (tahi lalat)",
  "kategori": "jinak",
  "probabilitas": {"akiec": 0.005, "bcc": 0.008, "bkl": 0.030, "df": 0.004,
                   "mel": 0.030, "nv": 0.920, "vasc": 0.003},
  "risiko_ganas": 0.043,
  "tingkat_keyakinan": "tinggi",
  "saran": "Kemungkinan besar lesi jinak. Pantau perubahan ukuran, warna, dan bentuk (aturan ABCDE).",
  "alasan_tidak_valid": null,
  "disclaimer": "Alat bantu skrining, bukan diagnosis. Konsultasikan dengan dokter.",
  "versi_model": "effnet-b2-5fold-v3_xgbmeta5f_lr",
  "top_3_kelas": [
    {"kelas": "nv", "nama_kelas": "Nevus melanositik (tahi lalat)", "kategori": "jinak", "probabilitas": 0.920},
    {"kelas": "bkl", "nama_kelas": "Lesi mirip keratosis jinak", "kategori": "jinak", "probabilitas": 0.030},
    {"kelas": "mel", "nama_kelas": "Melanoma", "kategori": "ganas", "probabilitas": 0.030}
  ],
  "validasi_metadata": []
}
```

Contoh lain (`RISIKO_TINGGI`, `FOTO_TIDAK_VALID`) ada di PDF bagian 10.

### `POST /chat` (web → api → OpenRouter) — versi 1

Request (`application/json`):

```json
{
  "hasil_skrining": { "...": "JSON hasil /predict apa adanya" },
  "pesan": "Kok lesinya agak gatal ya?",
  "riwayat": [
    {"peran": "pengguna", "isi": "Ini bahaya nggak?"},
    {"peran": "asisten", "isi": "Hasilnya menunjukkan risiko rendah, ..."}
  ]
}
```

| Field | Aturan |
|---|---|
| `hasil_skrining` | Wajib. Divalidasi ulang di `apps/api` (field dan nilai `status` harus sesuai skema `/predict`) |
| `pesan` | Wajib, 1–500 karakter |
| `riwayat` | Opsional. Maksimal 50 pesan diterima, hanya 10 terakhir yang dipakai; `peran` ∈ `pengguna`, `asisten`; tiap `isi` maksimal 1000 karakter |

Response 200:

```json
{
  "jawaban": "Gatal pada lesi kulit perlu diperhatikan. Karena ...",
  "sumber": "llm",
  "alasan_template": null,
  "disclaimer": "Alat bantu skrining, bukan diagnosis. Konsultasikan dengan dokter."
}
```

| Field | Keterangan |
|---|---|
| `jawaban` | Teks untuk pengguna, maksimal 1500 karakter (dinaikkan dari 1200 supaya 2–3 paragraf + pertanyaan pendamping tidak terpotong) |
| `sumber` | `llm` atau `template` |
| `alasan_template` | `null` kalau dari LLM; kalau template: `foto_tidak_valid`, `timeout`, `llm_gagal`, `kuota_habis`, atau `kontradiksi` |
| `disclaimer` | Teks tetap, selalu ada |

Error: **400** (input tidak valid; rincian di `detail`, mis. `"pesan: pesan maksimal 500 karakter"`), **429** (rate limit terlampaui). Kegagalan LLM **bukan** error: tetap 200 dengan `sumber: "template"`. Kalau `OPENROUTER_API_KEY` atau `OPENROUTER_MODEL` kosong, `/chat` tetap jalan dengan template (`alasan_template: "llm_gagal"`).

Perilaku di `apps/api` (`src/chat/chat.service.ts`). Semua teks (system prompt, template, daftar kata) ada di satu file, `src/chat/chat-content.ts`, supaya bisa direview anggota tim non-backend:
1. Status `FOTO_TIDAK_VALID` → LLM tidak dipanggil, kembalikan template cara memotret ulang sesuai `alasan_tidak_valid` (teks dari `photo_gate.py`).
2. Susun system prompt (versi tim; berisi ringkasan hasil **tanpa** `validasi_metadata`) + 10 riwayat terakhir + pesan, panggil `OPENROUTER_MODEL` dengan batas waktu `LLM_TIMEOUT_SECONDS`. Model yang disepakati tim: Gemma 4 31B (utama) lalu Nemotron 3 Ultra (cadangan), keduanya gratis. Kalau model utama penuh (429) atau error, OpenRouter otomatis memakai cadangan (parameter `models`); kalau semua gagal, lanjut ke langkah 3.
3. LLM gagal / timeout / kuota habis → template: pembuka sesuai penyebab + ringkasan hasil per status.
4. Cek kontradiksi jawaban vs status (daftar kata per status, mis. "aman" / "tidak perlu ke dokter" untuk status selain `RISIKO_RENDAH`, "pasti jinak" / "Anda 70% terkena melanoma" untuk semua status). Ketemu → ganti template, `alasan_template: "kontradiksi"`. Pengecekan berbasis kata kunci dan sengaja condong waspada: jawaban yang sebenarnya baik kadang ikut diganti, tapi jawaban berbahaya tidak lolos.
5. **Tanda bahaya di pesan pengguna** (gatal, berdarah, bernanah, nyeri, luka tidak sembuh, membesar, berubah warna/bentuk, tidak hilang-hilang, tumbuh cepat): jawaban wajib menyarankan pemeriksaan ke dokter. Kalau belum, tambahkan kalimat template. Gejala yang diingkari ("tidak gatal", "ga berdarah") tidak dihitung, karena chatbot memang menanyakan gejala itu.
6. Jawaban dipotong rapi di batas 1500 karakter (kalimat tanda bahaya selalu utuh).
7. Tidak ada penyimpanan percakapan di server. Riwayat dibawa oleh frontend. Log hanya status, versi model, sumber jawaban, dan alasan template, tanpa isi percakapan.

Catatan keamanan: karena `hasil_skrining` dikirim balik oleh browser, pengguna bisa mengubahnya, tapi dampaknya hanya ke percakapannya sendiri. Kalau nanti perlu lebih ketat, `/predict` bisa mengembalikan `scan_id` dan hasilnya disimpan sementara di server.

### Tampilan di frontend (PDF 10.5)
- Status jadi elemen utama, dengan warna: merah (`RISIKO_TINGGI`), oranye (`PERLU_PEMERIKSAAN`, `TIDAK_PASTI`), hijau (`RISIKO_RENDAH`), abu-abu (`FOTO_TIDAK_VALID`).
- Tingkat keyakinan ditampilkan sebagai label (tinggi/sedang/rendah), bukan "yakin 92% melanoma". Probabilitas per kelas boleh di bagian "detail".
- Disclaimer selalu terlihat. Tombol "Tanya Chatbot" tidak ada untuk `FOTO_TIDAK_VALID`.

## Integrasi LLM (OpenRouter)

LLM hanya untuk **penjelasan dan konsultasi**. Ia menerima JSON hasil sebagai konteks dan tidak boleh mengubah status.

| Dikirim | Tidak pernah dikirim |
|---|---|
| Ringkasan hasil `/predict` (status, kelas, risiko_ganas, keyakinan, saran, top 3) | Gambar lesi |
| Pertanyaan pengguna | Umur, jenis kelamin, lokasi lesi (termasuk `validasi_metadata`) |
| Riwayat chat sesi itu (maks 10 pesan) | Nama, email, data pribadi lain, API key |

Aturan inti system prompt (teks lengkap versi tim di `apps/api/src/chat/chat-content.ts`; rancangan awal di PDF 11.3): status adalah keputusan final; tidak memberi diagnosis pasti; tidak meresepkan obat atau dosis; selalu sarankan ke dokter sesuai status; perdarahan, luka tidak sembuh, atau benjolan tumbuh cepat → segera ke fasilitas kesehatan; bahasa Indonesia sederhana; tolak pertanyaan di luar kesehatan kulit; ingatkan bahwa ini alat skrining.

Pengaman di `apps/api`:
1. **Cek kontradiksi**: kalau status `RISIKO_TINGGI` tapi jawaban LLM berisi "aman", "tidak perlu ke dokter", atau "pasti jinak", jawaban diganti teks template.
2. **Fallback**: API gagal, timeout (> 30 detik; dinaikkan dari 15 karena model cadangan Nemotron butuh 6–27 detik), atau kuota habis → teks template per status. Sistem tetap berfungsi tanpa LLM.
3. **API key** di environment variable server, tidak pernah ke frontend.
4. **Rate limiting** per pengguna atau IP.
5. **Logging tanpa data pribadi**: simpan status, versi model, waktu; jangan simpan gambar atau identitas.
6. **Batasi panjang** input pengguna dan jawaban LLM.
7. Untuk `FOTO_TIDAK_VALID`, LLM **tidak dipanggil**.

## Kenapa dipisah 3 layer

- **`apps/web`** murni presentasi, supaya UI bisa dibangun dengan JSON contoh sebelum model selesai.
- **`apps/api`** memusatkan auth, rate limit, dan semua panggilan ke pihak luar (OpenRouter), jadi API key dan pengaman LLM ada di satu tempat.
- **`apps/ml-service`** dipisah bahasa (Python) karena PyTorch, XGBoost, dan OpenCV jauh lebih matang di Python; komunikasi lewat HTTP.

## Keputusan yang masih terbuka (PDF bagian 13)

| No | Keputusan | Status sekarang |
|---|---|---|
| 1 | 5-fold OOF atau Opsi B | **5-fold OOF (Opsi A).** EfficientNet dan XGBoost sudah 5 fold |
| 2 | Form metadata (umur, jenis kelamin, lokasi) di website | **Dipakai.** Semua isian boleh "Tidak tahu" (lihat Kontrak API) |
| 3 | Target sensitivitas ganas | Mulai 95%, lihat persentase rujukan, lalu putuskan |
| 4 | Gerbang foto valid | Aturan sederhana dulu |
| 5 | Chatbot LLM | **Dipakai** (OpenRouter, model gratis) dengan fallback template, sesuai arahan dosen |
| 6 | Kontrak API | Skema di atas sudah diimplementasikan di `apps/api` (`/health`, `/predict`, `/chat` versi 1). Perlu dicek frontend sebelum dikunci |
| 6a | Format error | **Diputuskan:** satu bentuk `{statusCode, error, message, detail}`; `message` selalu teks, `detail` selalu daftar (lihat "Format error") |
| 6b | Umur 0 (bayi di bawah 1 tahun) | `apps/api` menerima 0–100 sesuai kontrak, tapi ml-service (`orchestrator.py`) memakai syarat `0 < age ≤ 120`, jadi umur 0 diam-diam diganti `NaN` (prediksi tetap jalan, ada catatan di `validasi_metadata`). Usulan perbaikan di ml-service: ubah syaratnya jadi `0 ≤ age`. Perlu dicek dulu ke tim ML apakah data latih HAM10000 memuat umur 0 |
| 7 | Grad-CAM | Tidak ada di skema PDF. Belum diputuskan: dihapus, atau ditambah sebagai field opsional (hanya menjelaskan bagian EfficientNet) |
