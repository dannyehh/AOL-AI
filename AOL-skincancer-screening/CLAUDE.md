# CLAUDE.md

Konteks project ini untuk Claude Code. Baca dulu sebelum mulai kerja — ini menggantikan versi CLAUDE.md sebelumnya, lebih lengkap.

## Tentang project

Alat bantu skrining awal risiko kanker kulit dari foto, untuk PKM-KC 2025 (SDG 3). **Bukan** alat diagnosis — bukan produk medis siap pakai. Prototipe akademik mahasiswa, tim 5 orang, jendela eksekusi teknis inti ~1 bulan (roadmap sekuensial per minggu), sisa waktu formal 3–4 bulan dipakai untuk PKP2, revisi, dan pelaporan sesuai panduan PKM-KC.

Repo ini **bukan deliverable resmi ke PKM** — yang dinilai adalah proposal PDF dan presentasi ke dosen pendamping (bukan lomba dengan juri yang clone repo). Jadi jangan over-invest waktu ke polesan repo di luar kebutuhan tim sendiri.

## Stack — dan alasan tiap pilihan

| Bagian | Teknologi | Kenapa |
|---|---|---|
| `apps/web` | React, TypeScript, Vite | Iterasi cepat, tipe data ketat sejak awal |
| `apps/api` | NestJS, TypeScript | Gateway: validasi request, routing, rate limiting. Bahasa sama dengan frontend |
| `apps/ml-service` | Python — OpenCV, scikit-learn, SHAP | Ekosistem olah gambar & ML klasik paling matang di Python, bukan soal selera |

`apps/web` dan `apps/api` di npm workspace (root `package.json`). `apps/ml-service` **bukan** bagian npm workspace — `venv` + `requirements.txt` sendiri, komunikasi ke `apps/api` murni lewat HTTP (Python gak bisa diimpor ke TypeScript).

## Model ML — detail algoritma (penting, sering ditanya penguji/dosen)

**Algoritma: Random Forest Classifier (scikit-learn)** — bukan Decision Tree tunggal, bukan Logistic Regression, bukan SVM, bukan Gradient Boosting, bukan CNN. Alasan pemilihan, urut prioritas:

1. **Kompatibel `TreeExplainer` di SHAP** — cepat dan hasilnya eksak. Model non-tree (SVM, k-NN) cuma bisa pakai `KernelExplainer` yang jauh lebih lambat dan cuma estimasi, bukan eksak. Karena SHAP sudah jadi komitmen desain, pilihan classifier terikat ke ini.
2. **Gak butuh feature scaling** — fitur kita (asimetri 0–1, diameter dalam piksel, dst) skalanya beda jauh. SVM/k-NN/Logistic Regression semua butuh normalisasi dulu, RF tidak.
3. **Tahan class imbalance** — kelas `nv` jauh lebih banyak dari `mel` di HAM10000. Pakai `class_weight='balanced'` saat `RandomForestClassifier(...)`.
4. **Minim tuning** — cocok untuk timeline eksekusi 1 bulan. Gradient Boosting (XGBoost/LightGBM) berpotensi akurasi sedikit lebih tinggi tapi jauh lebih rewel di tuning (learning rate, max_depth saling mempengaruhi, gampang overfit di dataset kecil) — trade-off yang tidak sepadan untuk skala prototipe ini.

**Cara kerja singkat:** ansambel ~100–200 Decision Tree, tiap pohon dilatih dari sampel bootstrap (acak dengan pengembalian) dan subset fitur acak per split. Prediksi akhir = voting mayoritas; confidence score = proporsi pohon yang sepakat.

**Jangan ganti algoritma classifier tanpa diskusi dulu** — ganti ke SVM/k-NN berarti juga harus ganti pendekatan explainability (SHAP jenis lain), bukan cuma tukar satu baris kode.

### Fitur (mengikuti ABCD rule, diekstrak via OpenCV)

- Asymmetry, Border irregularity, Color variance, Diameter — dasar klinis: ABCD rule yang sudah dipakai dokter kulit secara manual
- Ditambah fitur tekstur (GLCM — contrast, homogeneity, energy) via `scikit-image`, sebagai elemen di luar ABCD klasik

### 7 kelas (label `dx` HAM10000) — jangan disederhanakan ke biner tanpa diskusi

`mel`, `bcc`, `akiec`, `bkl`, `nv`, `df`, `vasc`. Menyederhanakan ke biner (ganas/jinak) mengurangi nilai keaslian proposal dan bertentangan dengan keputusan desain yang sudah disepakati.

### Prinsip arah kesalahan

False negative (model bilang aman padahal `mel`) jauh lebih berbahaya daripada false positive (model bilang berbahaya padahal jinak). Sistem harus didesain condong ke sisi waspada saat ragu — ini memengaruhi threshold keputusan, bukan cuma catatan di laporan.

## Kontrak API (disepakati tim di Minggu 1, jangan diubah sepihak)

```
POST /predict
Request:  multipart/form-data { image: File }
Response: {
  "predicted_class": "mel" | "bcc" | "akiec" | "bkl" | "nv" | "df" | "vasc",
  "confidence": 0.82,
  "class_probabilities": { "mel": 0.82, "nv": 0.05, ... },
  "shap_contributions": [
    { "feature": "asymmetry_score", "contribution": 0.18 },
    ...
  ],
  "narrative_summary": "string, hasil template",
  "urgency_recommendation": "segera periksa dokter" | "pantau berkala"
}
```

## Dataset & limitasi yang harus tetap terbuka

**HAM10000** (Tschandl, P., Rosendahl, C. dan Kittler, H. 2018) — ~10.000 gambar dermatoskop, 7 kelas. Mayoritas dari populasi kulit terang (Eropa/Australia). Akurasi untuk warna kulit lebih gelap **belum divalidasi** dan kemungkinan lebih rendah — ini dicatat sebagai limitasi riset di laporan, bukan disembunyikan atau diklaim "akurat 90%" tanpa konteks.

## Batasan keras — jangan dilanggar tanpa tanya dulu

- **Jangan tambahkan dependency API LLM berbayar** (OpenAI, Claude API, dll) untuk logic inti klasifikasi atau ringkasan naratif. Ringkasan naratif template-based, bukan LLM call — menjaga biaya operasional nol dan tidak bergantung pihak ketiga.
- **Jangan commit file model (`.pkl`) atau dataset mentah** ke git — sudah di-`.gitignore`.
- **Jangan ubah framing produk** jadi "mendiagnosis" — selalu "membantu skrining awal, tetap harus dikonfirmasi dokter".
- **Jangan ganti algoritma classifier** dari Random Forest tanpa diskusi (lihat alasan di atas, terikat ke SHAP `TreeExplainer`).
- **Jangan sederhanakan 7 kelas jadi biner** tanpa diskusi.

## Metodologi & alur kerja tim

- Roadmap eksekusi teknis: 1 bulan, sekuensial per minggu (Minggu 1 fondasi bersama & kontrak API, Minggu 2 bangun paralel dengan checkpoint harian, Minggu 3 integrasi & testing lintas peran, Minggu 4 finalisasi). Jadwal resmi proposal tetap 3–4 bulan sesuai panduan PKM-KC — sisanya untuk PKP2 dan pelaporan.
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
