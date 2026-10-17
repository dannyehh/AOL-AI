# Domain Knowledge

Rasional ilmiah di balik keputusan desain sistem ini — bahasa disederhanakan biar seluruh tim (bukan cuma yang pegang ML) paham "kenapa", bukan cuma "bagaimana". Baca ini di Minggu 1, sebelum mulai implementasi.

## 7 kelas lesi kulit (dataset HAM10000)

| Kode | Nama | Level bahaya | Keterangan |
|---|---|---|---|
| `mel` | Melanoma | Paling berbahaya | Kanker kulit paling ganas, bisa menyebar ke organ lain. Paling kritis untuk model tidak sampai salah lewatkan (false negative) |
| `bcc` | Basal cell carcinoma | Ganas, jarang menyebar | Kanker kulit paling umum, tumbuh lambat, tetap harus diangkat |
| `akiec` | Actinic keratosis | Pra-kanker | Bercak kasar akibat paparan matahari, bisa berkembang jadi kanker |
| `bkl` | Benign keratosis | Jinak | Mirip kutil/bintik penuaan kulit |
| `nv` | Nevus (tahi lalat) | Jinak | Tahi lalat biasa — kelas paling banyak di dataset |
| `df` | Dermatofibroma | Jinak | Benjolan kecil & keras, sering muncul setelah luka kecil |
| `vasc` | Vascular lesion | Jinak | Tanda lahir/pembuluh darah di permukaan kulit |

**Prinsip desain:** kesalahan model tidak simetris nilainya. Model bilang berbahaya padahal jinak (over-alert) hanya bikin orang periksa ke dokter yang sebenarnya tidak perlu — aman tapi merepotkan. Model bilang jinak padahal berbahaya (miss) jauh lebih berisiko. Sistem ini didesain condong ke sisi waspada saat ragu.

## ABCD rule — konteks klinis (bukan lagi fitur input model)

Model klasifikasi adalah EfficientNet yang belajar langsung dari piksel, jadi fitur ABCD tidak lagi dihitung sebagai input. ABCD tetap dipertahankan di dokumentasi sebagai bahasa yang dipakai dokter kulit, untuk membaca heatmap Grad-CAM dan menjelaskan hasil ke pengguna. Bukan ciptaan tim ini — sudah dipakai dokter kulit secara manual sejak lama:

- **Asymmetry (Asimetri)** — lesi normal cenderung simetris; bentuk tidak simetris adalah tanda waspada.
- **Border (Batas tepi)** — normal: tepi halus & jelas. Waspada: tepi bergerigi/kabur.
- **Color (Warna)** — normal: warna seragam. Waspada: banyak warna berbeda dalam satu lesi.
- **Diameter (Ukuran)** — normal: umumnya kecil (<6mm). Waspada: lebih besar.

Catatan: diameter dalam milimeter tidak bisa diukur dari foto tanpa skala referensi, jadi "<6mm" tidak dipakai sebagai kriteria otomatis.

## Kenapa confidence score & Grad-CAM

- **Confidence score** (softmax) menunjukkan seberapa yakin model, bukan vonis pasti. Softmax cenderung terlalu percaya diri, jadi perlu kalibrasi (misal temperature scaling) sebelum ditampilkan.
- **Grad-CAM** menampilkan heatmap area foto yang paling memengaruhi prediksi — supaya sistem tidak jadi kotak hitam. Heatmap yang menyorot latar belakang atau tepi foto (bukan lesi) adalah tanda model belajar jalan pintas.

## Batasan yang diakui terbuka

Dataset HAM10000 mayoritas dikumpulkan dari populasi Eropa/Australia (kulit terang). Warna kulit Indonesia jauh lebih variatif — akurasi untuk warna kulit lebih gelap kemungkinan lebih rendah dan **belum divalidasi** untuk populasi ini. Ini dicatat sebagai limitasi riset, bukan ditutupi.

## Framing produk (konsisten di semua bagian — UI, dokumentasi, presentasi)

Alat ini **alat bantu skrining awal**, bukan alat diagnosis. Fungsinya membantu keputusan "kapan sebaiknya periksa ke dokter" — bukan menggantikan diagnosis profesional.

## Referensi

Tschandl, P., Rosendahl, C. dan Kittler, H. 2018. *The HAM10000 dataset, a large collection of multi-source dermatoscopic images of common pigmented skin lesions*. Scientific Data. https://doi.org/10.7910/DVN/DBW86T
