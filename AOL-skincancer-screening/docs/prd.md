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
3. **Confidence score** — probabilitas per kelas dari softmax, ditampilkan sebagai persentase keyakinan, bukan vonis pasti. Perlu kalibrasi (mis. temperature scaling) karena softmax cenderung terlalu percaya diri.
4. **Heatmap Grad-CAM** — peta area foto yang paling memengaruhi prediksi, ditumpuk di foto input, supaya sistem tidak jadi kotak hitam. Alat bantu sanity check, bukan bukti bahwa prediksi benar.
5. **Ringkasan naratif** — penjelasan hasil dalam bahasa alami berbasis template (bukan LLM API berbayar, untuk menjaga biaya operasional nol dan tidak bergantung pihak ketiga), menggabungkan kelas, confidence, dan level urgensi.
6. **Rekomendasi tindak lanjut** — mapping sederhana dari kelas dan confidence ke tingkat urgensi (mis. "segera periksa dokter" vs "pantau berkala"), condong ke sisi waspada saat model ragu.

## Cakupan MVP

**Inti (wajib jalan untuk demo):**
- Unggah foto → kelas, probabilitas per kelas, heatmap Grad-CAM, rekomendasi urgensi, ringkasan naratif.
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
- **Ketergantungan pada LLM API eksternal untuk ringkasan naratif** — dihindari dengan pendekatan template-based, sehingga tidak ada risiko biaya berlangganan atau downtime pihak ketiga.
- **Bias populasi dataset** (HAM10000 mayoritas kulit terang) — dicatat terbuka sebagai limitasi riset, bukan ditutupi. Lihat `docs/domain-knowledge.md`.

## Referensi lain

- Detail arsitektur & kontrak API: [`docs/architecture.md`](./architecture.md)
- Cara kerja tim & prinsip kolaborasi: [`docs/methodology.md`](./methodology.md)
- Jadwal eksekusi & pembagian tugas: [`docs/roadmap.md`](./roadmap.md)
- Rasional domain kesehatan, etika & keterbatasan dataset: [`docs/domain-knowledge.md`](./domain-knowledge.md)
- Pemetaan ketentuan penilaian AoL: [`docs/assessment.md`](./assessment.md)
