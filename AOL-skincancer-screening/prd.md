# PRD — Deteksi Dini Risiko Kanker Kulit

## Ringkasan produk

Platform web deteksi dini risiko kanker kulit berbasis foto, dikembangkan untuk PKM-KC 2025 (SDG 3).

**Masalah:** keterbatasan akses ke dermatolog terutama di luar kota besar, sehingga deteksi kanker kulit stadium awal sering terlambat.

**Solusi:** aplikasi web yang menerima foto lesi kulit dari kamera HP, mengklasifikasikan ke salah satu dari 7 kategori lesi kulit (mengikuti dataset HAM10000), memberi confidence score, dan menjelaskan faktor visual yang mendasari prediksi (SHAP) plus ringkasan naratif otomatis.

**Target pengguna:** masyarakat umum sebagai alat skrining awal — bukan pengganti diagnosis dokter — khususnya di daerah dengan akses dermatolog terbatas.

**Nilai keaslian untuk PKM-KC:** memodifikasi metode ABCD rule manual (yang biasa dipakai dokter kulit) menjadi ekstraksi fitur otomatis berbasis OpenCV, dikombinasikan dengan explainability (SHAP) yang jarang disertakan pada riset serupa — bukan sekadar menerapkan model yang sudah ada. Algoritma classifier (Random Forest) sendiri bukan buatan sendiri, tapi cara ekstraksi fitur, kombinasi fitur, dan model hasil training dari data yang dipilih itu yang jadi kontribusi tim.

## Fitur utama

1. **Scanning foto** — upload/ambil foto lesi kulit via kamera HP, dengan panduan pengambilan foto (pencahayaan, jarak, sudut) dan validasi kualitas otomatis (deteksi blur, deteksi rambut menutupi lesi).
2. **Klasifikasi 7 kelas** — `mel`, `bcc`, `akiec`, `bkl`, `nv`, `df`, `vasc` (mengikuti label `dx` pada HAM10000), bukan sekadar biner ganas/jinak.
3. **Confidence score** — probabilitas per kelas dari `predict_proba`, ditampilkan sebagai persentase keyakinan, bukan vonis pasti.
4. **Analisis SHAP** — visualisasi kontribusi fitur (asimetri, border, warna, diameter, tekstur) yang mendasari prediksi untuk foto tersebut, supaya sistem tidak jadi kotak hitam.
5. **Ringkasan naratif** — penjelasan hasil dalam bahasa alami berbasis template (bukan LLM API berbayar, untuk menjaga biaya operasional nol dan tidak bergantung pihak ketiga), menggabungkan kelas, confidence, dan faktor SHAP dominan.
6. **Rekomendasi tindak lanjut** — mapping sederhana dari kelas dan confidence ke tingkat urgensi (mis. "segera periksa dokter" vs "pantau berkala"), condong ke sisi waspada saat model ragu.

## Risiko dan mitigasi

- **Akurasi model turun saat diuji dengan foto kamera HP asli** (bukan foto dermatoskop) — mitigasi: augmentasi data saat training (rotasi, brightness jitter, noise) dan preprocessing tambahan (blur detection, hair removal, normalisasi cahaya).
- **Ketimpangan jumlah data antar-kelas** (HAM10000 didominasi kelas `nv`) — mitigasi: `class_weight='balanced'` pada classifier atau oversampling kelas minoritas.
- **Keterlambatan integrasi frontend-backend** — mitigasi: kontrak API (format request/response) disepakati di awal sebelum masing-masing pihak mulai coding paralel — lihat `docs/methodology.md`.
- **Luaran wajib media sosial terlewat** — mitigasi: jadwal unggahan wajib dimasukkan ke roadmap sejak awal, ditugaskan eksplisit ke peran Dokumentasi & QA.
- **Ketergantungan pada LLM API eksternal untuk ringkasan naratif** — dihindari dengan pendekatan template-based, sehingga tidak ada risiko biaya berlangganan atau downtime pihak ketiga.
- **Bias populasi dataset** (HAM10000 mayoritas kulit terang) — dicatat terbuka sebagai limitasi riset, bukan ditutupi. Lihat `docs/domain-knowledge.md`.

## Referensi lain

- Detail arsitektur & kontrak API: [`docs/architecture.md`](./architecture.md)
- Cara kerja tim & prinsip kolaborasi: [`docs/methodology.md`](./methodology.md)
- Jadwal eksekusi & pembagian tugas: [`docs/roadmap.md`](./roadmap.md)
- Rasional domain kesehatan & keterbatasan dataset: [`docs/domain-knowledge.md`](./domain-knowledge.md)
