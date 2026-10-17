# Arsitektur

## Alur data

```
┌──────────────────────┐        ┌──────────────────────┐        ┌──────────────────────┐
│  apps/web  (React)   │  HTTP  │  apps/api  (NestJS)   │  HTTP  │  apps/ml-service      │
│                       │ ─────► │                       │ ─────► │  (Python)             │
│  • Upload foto        │ ◄───── │  • Auth & routing      │ ◄───── │  • Preprocessing       │
│  • Tampilkan hasil     │        │  • Validasi request    │        │  • Klasifikasi CNN     │
│  • Confidence & CAM    │        │                        │        │  • EfficientNet + CAM  │
└──────────────────────┘        └──────────────────────┘        └──────────┬───────────┘
                                                                              │ load saat startup
                                                                              ▼
                                                                   ┌──────────────────────┐
                                                                   │  model.pth            │
                                                                   │  (training offline,   │
                                                                   │   Google Colab,       │
                                                                   │   dataset HAM10000)   │
                                                                   └──────────────────────┘
```

**Ringkas alurnya:** pengguna unggah foto lewat frontend → diteruskan ke API gateway untuk autentikasi & routing → diproses ML service (preprocessing OpenCV: hair removal opsional, resize ke resolusi input EfficientNet, normalisasi ImageNet → klasifikasi EfficientNet) → model terlatih (`.pth`, hasil fine-tuning offline) dimuat sekali saat ML service start, dipakai berulang untuk tiap request → hasil (kelas, confidence score, heatmap Grad-CAM, ringkasan naratif template-based) dikembalikan sinkron ke frontend.

## Kenapa dipisah 3 layer (bukan monolith)

- **`apps/web`** murni presentasi — tidak ada logic klasifikasi di sini, supaya UI bisa dikembangkan tanpa nunggu model selesai (bisa pakai response dummy dulu).
- **`apps/api`** jadi lapisan auth/validasi/routing — kalau nanti butuh nambah autentikasi user atau rate limiting, terpusat di sini, tidak campur dengan logic ML.
- **`apps/ml-service`** dipisah bahasa (Python) karena ekosistem OpenCV/PyTorch jauh lebih matang di Python dibanding Node — daripada paksa port ke TypeScript, pisah service dan komunikasi lewat HTTP.

## Kenapa tanpa API AI eksternal berbayar

Seluruh proses inferensi (preprocessing, klasifikasi EfficientNet, confidence score, Grad-CAM) berjalan lokal di `apps/ml-service` menggunakan CNN yang di-fine-tune sendiri (bukan LLM, bukan API pihak ketiga). Konsekuensinya:
- Tidak ada biaya operasional berulang (relevan untuk keterbatasan RAB PKM-KC — API berbayar sulit dijustifikasi sebagai item pengeluaran)
- Tidak bergantung uptime/kebijakan pihak ketiga
- Model kecil (EfficientNet-B0 ~20 MB), gampang di-deploy bareng backend, inference cukup di CPU (GPU hanya untuk training di Colab)

Ringkasan naratif hasil klasifikasi juga **template-based**, bukan panggilan LLM — generator kalimat sederhana dari kelas + confidence + level urgensi. Lihat `CLAUDE.md` untuk alasan keputusan ini dan batasannya.

## Kontrak API (disepakati sebelum implementasi paralel)

Format request/response antara `apps/web` ↔ `apps/api` ↔ `apps/ml-service` harus disepakati tim di awal (lihat `docs/roadmap.md`, Minggu 1) sebelum masing-masing peran mulai coding paralel — supaya integrasi di Minggu 3 tidak penuh kejutan. Draf kontraknya didokumentasikan di sini begitu disepakati:

```
POST /predict
Request:  multipart/form-data { image: File }
Response: {
  "predicted_class": "mel" | "bcc" | "akiec" | "bkl" | "nv" | "df" | "vasc",
  "confidence": 0.82,
  "class_probabilities": { "mel": 0.82, "nv": 0.05, ... },
  "gradcam_heatmap": "base64 PNG, overlay Grad-CAM pada foto input",
  "narrative_summary": "string, hasil template",
  "urgency_recommendation": "segera periksa dokter" | "pantau berkala"
}
```


