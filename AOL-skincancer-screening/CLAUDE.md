# CLAUDE.md

Konteks project ini untuk Claude Code. Baca dulu sebelum mulai kerja — ini menggantikan versi CLAUDE.md sebelumnya, lebih lengkap.

## Tentang project

Alat bantu skrining awal risiko kanker kulit dari foto, untuk PKM-KC 2025 (SDG 3). **Bukan** alat diagnosis — bukan produk medis siap pakai. Prototipe akademik mahasiswa, tim 5 orang, jendela eksekusi teknis inti ~1 bulan (roadmap sekuensial per minggu), sisa waktu formal 3–4 bulan dipakai untuk PKP2, revisi, dan pelaporan sesuai panduan PKM-KC.

**Konteks penilaian:** project ini dinilai sebagai AoL mata kuliah Artificial Intelligence (COMP6892051). Luaran yang dinilai: source code + instruction manual, laporan berformat PKM (minimal 5 sitasi tepercaya), form kontribusi, presentasi live, dan video demo. **Repo ini termasuk yang dinilai**, jadi README dan `docs/installation.md` harus bisa diikuti orang lain dari nol. Bagian PKM-KC (PKP2, jadwal Belmawa, RAB) hanya berlaku kalau tim juga mengajukan PKM-KC sungguhan; ini belum dipastikan. Pemetaan lengkap ketentuan AoL ke rencana: `docs/assessment.md`.

**Aturan AI generatif (berlaku juga untuk Claude):** AI maksimal 50% dari proses pengerjaan dan tidak boleh menggantikan analisis masalah, formulasi masalah AI, desain solusi, keputusan implementasi, evaluasi, dan pemikiran kritis tim. Jadi tawarkan opsi dan penjelasan, biarkan tim yang memutuskan. Jangan pernah mengarang data, hasil eksperimen, angka metrik, referensi, atau sitasi; angka dari ingatan harus ditandai "perlu diverifikasi". Bantuan AI yang berarti dicatat di `docs/ai-use-log.md`.

## Stack — dan alasan tiap pilihan

| Bagian | Teknologi | Kenapa |
|---|---|---|
| `apps/web` | React, TypeScript, Vite | Iterasi cepat, tipe data ketat sejak awal |
| `apps/api` | NestJS, TypeScript | Gateway: validasi request, routing, rate limiting. Bahasa sama dengan frontend |
| `apps/ml-service` | Python — PyTorch + torchvision, OpenCV, Grad-CAM, FastAPI | Ekosistem olah gambar & deep learning paling matang di Python, bukan soal selera |

`apps/web` dan `apps/api` di npm workspace (root `package.json`). `apps/ml-service` **bukan** bagian npm workspace — `venv` + `requirements.txt` sendiri, komunikasi ke `apps/api` murni lewat HTTP (Python gak bisa diimpor ke TypeScript).

## Model ML — detail (penting, sering ditanya penguji/dosen)

**Model: EfficientNet-B2 (CNN, transfer learning dari ImageNet, torchvision)** — di-fine-tune pada HAM10000 untuk 7 kelas. Bukan Random Forest dengan fitur ABCD. Alasan pemilihan:

1. **Belajar langsung dari piksel** — tidak perlu merancang dan mengekstrak fitur (asimetri, border, warna, diameter) secara manual, dan tidak butuh segmentasi lesi yang rapuh pada foto HP.
2. **Transfer learning cocok untuk dataset sedang** — ~10.000 gambar cukup untuk fine-tuning bobot pretrained, tapi kurang untuk melatih CNN dari nol.
3. **Ringan untuk inference** — ~7,7 juta parameter, file ~31 MB, jalan di CPU. GPU hanya dibutuhkan saat training.
4. **Explainability lewat Grad-CAM** — heatmap area foto yang paling memengaruhi prediksi. Ini alat bantu sanity check (apakah model melihat lesi atau latar), bukan bukti bahwa prediksi benar.

Konfigurasi yang dipakai: input 260×260, normalisasi ImageNet, head `Dropout(0.3) + Linear(1408, 7)`, urutan kelas abjad (`akiec, bcc, bkl, df, mel, nv, vasc`), `CrossEntropyLoss` dengan class weights dari data train, checkpoint dipilih berdasarkan macro-F1 validasi (bukan akurasi). Arsitektur, ukuran input, normalisasi, dan urutan kelas saat inference **harus identik** dengan saat training.

- **Training di Kaggle (GPU)** dengan notebook resmi `EDA/eda_ham10000_fixed.ipynb`. Detail di `docs/training.md`.
- **Pembagian data**: HAM10000 tidak punya split resmi, dibuat sendiri 80/10/10 per `lesion_id`. Set test dibuka sekali di akhir.
- **Hair removal opsional** (`apps/ml-service/preprocessing.py`, env `HAIR_REMOVAL`), diputuskan lewat perbandingan di set val dan harus sama di training dan serving.

**Jangan ganti arsitektur model tanpa diskusi dulu.** Kembali ke fitur ABCD + Random Forest + SHAP berarti mengubah pendekatan explainability dan klaim keaslian di proposal, bukan cuma tukar satu baris kode.

### 7 kelas (label `dx` HAM10000) — jangan disederhanakan ke biner tanpa diskusi

`mel`, `bcc`, `akiec`, `bkl`, `nv`, `df`, `vasc`. Menyederhanakan ke biner (ganas/jinak) mengurangi nilai keaslian proposal dan bertentangan dengan keputusan desain yang sudah disepakati.

### Prinsip arah kesalahan

False negative (model bilang aman padahal `mel`) jauh lebih berbahaya daripada false positive (model bilang berbahaya padahal jinak). Sistem harus didesain condong ke sisi waspada saat ragu — ini memengaruhi threshold keputusan dan metrik evaluasi (recall `mel`, macro-F1), bukan cuma catatan di laporan.

## Kontrak API (jangan diubah sepihak)

Kontrak dibuat lebih dulu, sebelum FE, ML, dan serving bekerja paralel.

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

## Dataset & limitasi yang harus tetap terbuka

**HAM10000** (Tschandl, P., Rosendahl, C. dan Kittler, H. 2018) — ~10.000 gambar dermatoskop, 7 kelas. Mayoritas dari populasi kulit terang (Eropa/Australia). Akurasi untuk warna kulit lebih gelap **belum divalidasi** dan kemungkinan lebih rendah — ini dicatat sebagai limitasi riset di laporan, bukan disembunyikan atau diklaim "akurat 90%" tanpa konteks.

Model dilatih pada foto dermatoskop, sedangkan aplikasi dipakai pada foto kamera HP. Performa pada foto HP belum terukur dan harus diuji terpisah, jangan diklaim sama dengan hasil di set test HAM10000.

## Batasan keras — jangan dilanggar tanpa tanya dulu

- **Jangan tambahkan dependency API LLM berbayar** (OpenAI, Claude API, dll) untuk logic inti klasifikasi atau ringkasan naratif. Ringkasan naratif template-based, bukan LLM call — menjaga biaya operasional nol dan tidak bergantung pihak ketiga (relevan untuk justifikasi RAB proposal).
- **Jangan commit bobot model (`.pth`, `.pt`, `.onnx`, `.pkl`) atau dataset mentah** ke git — sudah di-`.gitignore`, jangan di-override.
- **Jangan ubah framing produk** jadi "mendiagnosis" — selalu "membantu skrining awal, tetap harus dikonfirmasi dokter".
- **Jangan ganti arsitektur model** dari EfficientNet-B2 tanpa diskusi (lihat alasan di atas).
- **Jangan sederhanakan 7 kelas jadi biner** tanpa diskusi.

## Metodologi & alur kerja tim

- Roadmap eksekusi teknis: 1 bulan, sekuensial per minggu (Minggu 1 fondasi bersama & kontrak API, Minggu 2 bangun paralel dengan checkpoint harian, Minggu 3 integrasi & testing lintas peran, Minggu 4 finalisasi). Jadwal resmi proposal tetap 3–4 bulan sesuai panduan PKM-KC — sisanya untuk PKP2 dan pelaporan.
- Alur teknis: kontrak API dulu; lalu FE (respons dummy), ML lead (training), dan serving `ml-service` jalan paralel; terakhir logic backend `apps/api`; satu orang lagi mengevaluasi seluruhnya. Detail di `docs/roadmap.md`.
- Setiap anggota tim punya 1 area sekunder di luar spesialisasinya (co-pilot), dan review kode lintas peran wajib sebelum merge.
- Commit message singkat & deskriptif, idealnya selaras dengan entri logbook PKM.

## Konvensi kode

- TypeScript strict mode di `apps/web` dan `apps/api`.
- Kontrak API di atas adalah sumber kebenaran — jangan ubah bentuk response tanpa update dokumen ini juga.

## Kalau ragu

Kalau sebuah perubahan berpotensi mengubah scope, biaya (nambah dependency berbayar), algoritma inti, atau framing medis produk — tanya dulu ke user sebelum eksekusi, jangan asumsikan.

## Pola pikir kritis yang diharapkan

Jangan asal ikut nama, struktur, atau pola dari referensi/proyek lain tanpa verifikasi maknanya di konteks project ini. Nama yang sama bisa berarti beda total di tempat lain — cek isi/tujuannya, bukan cuma cocokin namanya.

Contoh kasus nyata yang pernah kejadian di project ini: file `docs/methodology.md` sempat diisi "cara tim berkolaborasi" hanya karena nama filenya mengikuti pola repo referensi lain — padahal di repo itu, "methodology" berarti metodologi teknis produk (scoring/algoritma), bukan manajemen tim. Dua hal itu gak ada hubungannya sama sekali.

Kalau ada ambiguitas antara dua interpretasi yang sama-sama masuk akal soal apa isi/maksud sesuatu, **tunjukkan keduanya ke user dan biarkan mereka pilih** — jangan diam-diam pilih salah satu asumsi dan lanjut eksekusi. Lebih baik nanya dulu dan kelihatan lambat, daripada cepat tapi salah arah dan harus dibongkar ulang.

## Git

- **Jangan pernah `git commit` atau `git push` secara otomatis.** Selalu tanya & tunggu konfirmasi eksplisit dari user dulu sebelum commit atau push — jangan asumsikan izin dari permintaan sebelumnya.
