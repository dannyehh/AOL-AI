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
                                                                   │   Kaggle/Colab,       │
                                                                   │   dataset HAM10000)   │
                                                                   └──────────────────────┘
```

**Ringkas alurnya:** pengguna unggah foto lewat frontend → diteruskan ke API gateway untuk autentikasi & routing → diproses ML service (preprocessing OpenCV: hair removal opsional, resize ke resolusi input EfficientNet, normalisasi ImageNet → klasifikasi EfficientNet) → model terlatih (`.pth`, hasil fine-tuning offline) dimuat sekali saat ML service start, dipakai berulang untuk tiap request → hasil (kelas, confidence score, heatmap Grad-CAM, ringkasan naratif template-based) dikembalikan sinkron ke frontend.

## Praproses dan model di `apps/ml-service`

- **Praproses:** `apps/ml-service/preprocessing.py`. Hair removal (varian DullRazor) bersifat opsional dan dinyalakan dengan env `HAIR_REMOVAL=1` (default mati). Pengaturannya harus sama dengan saat training.
- **Model:** EfficientNet-B2 dari torchvision, head `Dropout(0.3) + Linear(1408, 7)`, input 260×260, normalisasi ImageNet, urutan kelas abjad (`akiec, bcc, bkl, df, mel, nv, vasc`). Arsitektur, ukuran input, normalisasi, dan urutan kelas saat inference harus identik dengan saat training, kalau tidak prediksi salah tanpa pesan error.
- **Grad-CAM:** heatmap area foto yang paling memengaruhi prediksi, ditumpuk di foto input dan dikirim sebagai `gradcam_heatmap`. Ini alat bantu sanity check, bukan bukti bahwa prediksi benar.

## Kenapa dipisah 3 layer (bukan monolith)

- **`apps/web`** murni presentasi — tidak ada logic klasifikasi di sini, supaya UI bisa dikembangkan tanpa nunggu model selesai (bisa pakai response dummy dulu).
- **`apps/api`** jadi lapisan auth/validasi/routing — kalau nanti butuh nambah autentikasi user atau rate limiting, terpusat di sini, tidak campur dengan logic ML.
- **`apps/ml-service`** dipisah bahasa (Python) karena ekosistem OpenCV/PyTorch jauh lebih matang di Python dibanding Node — daripada paksa port ke TypeScript, pisah service dan komunikasi lewat HTTP.

## Kenapa tanpa API AI eksternal berbayar

Seluruh proses inferensi (preprocessing, klasifikasi EfficientNet, confidence score, Grad-CAM) berjalan lokal di `apps/ml-service` menggunakan CNN yang di-fine-tune sendiri (bukan LLM, bukan API pihak ketiga). Konsekuensinya:
- Tidak ada biaya operasional berulang (relevan untuk keterbatasan RAB PKM-KC — API berbayar sulit dijustifikasi sebagai item pengeluaran)
- Tidak bergantung uptime/kebijakan pihak ketiga
- Model kecil (EfficientNet-B2 ~31 MB), gampang di-deploy bareng backend, inference cukup di CPU (GPU hanya untuk training di Kaggle/Colab)

Ringkasan naratif hasil klasifikasi juga **template-based**, bukan panggilan LLM — generator kalimat sederhana dari kelas + confidence + level urgensi. Lihat `CLAUDE.md` untuk alasan keputusan ini dan batasannya.

## Kontrak API (disepakati sebelum implementasi paralel)

Urutan kerja yang disepakati: (1) satu orang menetapkan struktur API (format request/response) lebih dulu, (2) setelah itu FE membangun UI dengan respons dummy sesuai kontrak, ML lead melatih model, dan peran serving membangun `apps/ml-service`, secara paralel, (3) terakhir logic `apps/api` dijalankan dan semuanya diintegrasikan. Kontrak harus beku sebelum langkah 2 dimulai, supaya integrasi tidak penuh kejutan. Kontraknya didokumentasikan di sini:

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


