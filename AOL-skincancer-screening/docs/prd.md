# PRD — Deteksi Dini Risiko Kanker Kulit

## Ringkasan produk

Platform web deteksi dini risiko kanker kulit berbasis foto, dikembangkan untuk PKM-KC 2025 (SDG 3).

**Masalah:** keterbatasan akses ke dermatolog terutama di luar kota besar, sehingga deteksi kanker kulit stadium awal sering terlambat.

**Solusi:** aplikasi web yang menerima foto lesi kulit dari kamera HP, mengklasifikasikan ke salah satu dari 7 kategori lesi kulit (mengikuti dataset HAM10000), memberi confidence score, dan menampilkan heatmap area foto yang paling memengaruhi prediksi (Grad-CAM) plus ringkasan naratif otomatis.

**Target pengguna:** masyarakat umum sebagai alat skrining awal — bukan pengganti diagnosis dokter — khususnya di daerah dengan akses dermatolog terbatas.

**Nilai keaslian untuk PKM-KC:** arsitektur EfficientNet-B2 sendiri bukan buatan tim; kontribusinya ada di pipeline dan validasinya: fine-tuning pada HAM10000 dengan pembagian data bebas kebocoran per `lesion_id`, penanganan ketimpangan kelas dan pemilihan model yang memprioritaskan recall kelas ganas (bukan akurasi), transparansi lewat confidence score dan Grad-CAM, serta pengujian pada foto kamera HP yang jarang dilakukan pada riset berbasis dataset dermatoskop. *(Rumusan ini perlu dikonfirmasi tim dan dosen pendamping karena sebelumnya klaim keaslian bertumpu pada ABCD + SHAP.)*

## Fitur utama

1. **Scanning foto** — upload/ambil foto lesi kulit via kamera HP, dengan panduan pengambilan foto (pencahayaan, jarak, sudut) dan validasi kualitas otomatis (deteksi blur, deteksi rambut menutupi lesi).
2. **Klasifikasi 7 kelas** — `mel`, `bcc`, `akiec`, `bkl`, `nv`, `df`, `vasc` (mengikuti label `dx` pada HAM10000), bukan sekadar biner ganas/jinak.
3. **Gabungan dua model** — EfficientNet-B2 (foto) dan XGBoost (umur, jenis kelamin, lokasi lesi) digabung oleh orchestrator Logistic Regression, lalu probabilitasnya dikalibrasi.
4. **Status triase** — aturan if/else dengan ambang dari data mengubah probabilitas jadi satu status: risiko tinggi, perlu pemeriksaan, tidak pasti, risiko rendah, atau foto tidak valid, plus tingkat keyakinan (tinggi/sedang/rendah). Condong ke sisi waspada.
5. **Saran template per status** — teks tetap yang selalu tampil, tidak bergantung LLM.
6. **Chatbot konsultasi** — LLM gratis via OpenRouter menjelaskan hasil dan menjawab pertanyaan lanjutan (mis. "kok gatal?"). LLM tidak bisa mengubah status, tidak menerima foto atau data pribadi, dan ada fallback template. Detail: `docs/architecture.md`.

## Cakupan MVP

**Inti (wajib jalan untuk demo):**
- Unggah foto → status triase, tingkat keyakinan, saran template, probabilitas per kelas (di bagian detail).
- Chatbot dengan pengaman dan fallback template.
- Form umur, jenis kelamin, dan lokasi lesi (semua boleh "Tidak tahu") untuk cabang XGBoost.
- Validasi foto: tolak foto buram, terlalu gelap, atau jelas bukan lesi kulit. Tanpa ini model tetap menjawab salah satu dari 7 kelas untuk foto apa pun.
- Panduan pengambilan foto (jarak, pencahayaan) di antarmuka.
- Disclaimer "bukan diagnosis" dan persetujuan pengguna sebelum foto diproses.

**Usulan tambahan (perlu disepakati tim, dikerjakan hanya setelah inti stabil):**
- Riwayat pemindaian: simpan hasil dan tanggal, lalu bandingkan foto lesi yang sama dari waktu ke waktu (perubahan lesi adalah tanda waspada klinis).
- Ekspor ringkasan hasil (PDF) untuk dibawa ke dokter.
- Halaman edukasi singkat per kelas dan kapan harus ke dokter (berbasis aturan, tanpa LLM).

## Metrik keberhasilan

Dilaporkan pada set test yang terpisah per `lesion_id`: akurasi keseluruhan (dipakai rubrik AoL), balanced accuracy, macro-F1, recall `mel`, dan confusion matrix. Performa pada foto kamera HP dilaporkan terpisah. Detail: `docs/training.md` dan `docs/assessment.md`.

## Etika

Privasi foto kesehatan, persetujuan, bias populasi dataset, risiko hasil negatif palsu, dan tanggung jawab atas hasil dibahas di `docs/domain-knowledge.md` (bagian Etika AI). Ini menjawab LO 6 penilaian AoL.

## Risiko dan mitigasi

- **Akurasi model turun saat diuji dengan foto kamera HP asli** (bukan foto dermatoskop) — mitigasi: augmentasi data saat training (rotasi, brightness jitter, noise) dan preprocessing tambahan (blur detection, hair removal, normalisasi cahaya).
- **Ketimpangan jumlah data antar-kelas** (HAM10000 didominasi kelas `nv`) — mitigasi: loss berbobot kelas (class-weighted cross-entropy) atau weighted sampler saat fine-tuning, dan memilih model berdasarkan macro-F1 serta recall `mel`, bukan akurasi.
- **Keterlambatan integrasi frontend-backend** — mitigasi: kontrak API (format request/response) disepakati di awal sebelum masing-masing pihak mulai coding paralel — lihat `docs/methodology.md`.
- **Luaran wajib media sosial terlewat** — mitigasi: jadwal unggahan wajib dimasukkan ke roadmap sejak awal, ditugaskan eksplisit ke peran Dokumentasi & QA.
- **LLM eksternal (OpenRouter) gagal, kuota habis, atau menjawab bertentangan dengan status** — mitigasi: status sudah final sebelum LLM dipanggil, cek kontradiksi kata kunci, fallback teks template, timeout 30 detik (frontend menampilkan indikator mengetik selama menunggu), dan foto/data pribadi tidak pernah dikirim.
- **Bias populasi dataset** (HAM10000 mayoritas kulit terang) — dicatat terbuka sebagai limitasi riset, bukan ditutupi. Lihat `docs/domain-knowledge.md`.

## Referensi lain

- Detail arsitektur & kontrak API: [`docs/architecture.md`](./architecture.md)
- Cara kerja tim & prinsip kolaborasi: [`docs/methodology.md`](./methodology.md)
- Jadwal eksekusi & pembagian tugas: [`docs/roadmap.md`](./roadmap.md)
- Rasional domain kesehatan, etika & keterbatasan dataset: [`docs/domain-knowledge.md`](./domain-knowledge.md)
- Pemetaan ketentuan penilaian AoL: [`docs/assessment.md`](./assessment.md)
