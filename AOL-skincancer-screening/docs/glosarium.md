# Glosarium istilah model dan metrik

Daftar istilah yang sering muncul di notebook, file hasil, dan laporan, dengan bahasa sederhana. Contoh angka diambil dari hasil sementara EfficientNet v3 (3 dari 5 fold, `metrics_v3.json`) dan XGBoost metadata (`xgb_meta_summary.json`). Angka final untuk laporan diambil dari run 5 fold dan orchestrator.

## 1. Pembagian data

| Istilah | Arti |
|---|---|
| **80/10/10** | Train 8.001, val 1.009, test 1.005 gambar. Dibagi per `lesion_id` supaya foto dari lesi yang sama tidak bocor antar bagian. |
| **Train** | Data untuk belajar. Ibarat buku latihan soal. |
| **Val** | Data untuk mengecek selama belajar dan memilih versi model terbaik. Model tidak belajar dari sini. Ibarat try-out. |
| **Test** | Data yang disimpan untuk penilaian akhir dan dibuka **sekali** untuk laporan. Ibarat ujian akhir. |
| **9.010** | Train + val digabung, lalu dibagi menjadi 5 fold. |
| **Fold** | Potongan data. 9.010 gambar dipotong jadi fold 0–4. |
| **5 fold** | Training dilakukan 5 kali. Tiap kali satu fold disembunyikan, misalnya `effnet_fold0.pth` = model yang dilatih **tanpa** fold 0. Fold bukan model: satu fold menghasilkan satu model. |
| **OOF (out-of-fold)** | Tebakan untuk tiap gambar dari model yang **belum pernah melihat** gambar itu. Setelah 5 fold selesai, semua 9.010 gambar punya tebakan OOF. Bahan belajar orchestrator. |
| **`partial`** | File yang belum lengkap foldnya. `oof_effnet_partial.csv` versi 3 fold berisi 5.399 gambar (fold 0–2). |
| **`test_effnet_*.csv`** | Tebakan untuk 1.005 gambar test, hasil rata-rata semua model fold yang sudah jadi. |
| **`folds.csv`** | Daftar gambar dan nomor foldnya (atau `test`). Dipakai bersama EfficientNet dan XGBoost supaya OOF keduanya bisa digabung. |
| **Seed 42** | Angka pengacak tetap. Dengan seed yang sama, pembagian acaknya selalu sama persis. |
| **Opsi B** | Rencana cadangan lama: orchestrator belajar dari 1.009 gambar val saja. Tidak dipakai lagi karena OOF 5 fold sudah ada. |

## 2. Angka keluaran model

| Istilah | Arti |
|---|---|
| **Logit** | Skor mentah model sebelum diubah jadi persen. Bisa negatif dan jumlahnya tidak 1. |
| **Softmax** | Rumus yang mengubah 7 logit jadi 7 persen yang jumlahnya 100%. |
| **`p_mel`, `p_nv`, …** | Persen untuk tiap kelas di file tebakan. |
| **T (temperature)** | Angka pembagi logit sebelum softmax. T > 1 membuat persen tidak terlalu ekstrem (99% jadi misalnya 80%). EfficientNet v3 sementara: T = 3,64, artinya model mentahnya terlalu yakin. |
| **Kalibrasi** | Membetulkan persen supaya "70%" memang benar sekitar 70% dari kasus seperti itu. Temperature scaling adalah salah satu caranya. |
| **1e-6 (eps)** | Angka sangat kecil (0,000001) yang ditambahkan supaya tidak terjadi log(0), yang hasilnya tak hingga. |

Istilah **T** dipakai untuk dua hal. **T (temperature)** adalah angka kalibrasi. **T_TINGGI** dan **T_RENDAH** adalah batas triase (bagian 6). Namanya mirip, artinya beda.

## 3. Ukuran seberapa bagus model

| Istilah | Arti | Contoh |
|---|---|---|
| **Akurasi** | Persen tebakan yang benar dari semua gambar. Menyesatkan kalau data didominasi satu kelas: sekitar 67% data adalah `nv`, jadi model yang selalu menjawab `nv` sudah dapat ~67%. | EfficientNet v3 test 0,833 |
| **Recall / sensitivitas** | Dari semua kasus yang benar-benar kelas X, berapa persen yang tertangkap. | Recall `mel` 0,816: dari 100 melanoma, sekitar 82 tertangkap |
| **Presisi** | Dari semua yang ditebak kelas X, berapa persen yang memang X. | Dipakai untuk memilih T_TINGGI |
| **F1** | Gabungan recall dan presisi jadi satu angka (0–1). | |
| **Macro-F1** | Rata-rata F1 dari 7 kelas, tiap kelas dihitung sama penting. Tidak bisa dicurangi dengan selalu menebak `nv`. | EfficientNet v3 0,684, XGBoost 0,187 |
| **Balanced accuracy** | Rata-rata recall dari 7 kelas. | EfficientNet v3 0,664 |
| **Spesifisitas** | Dari semua yang jinak, berapa persen yang benar disebut jinak. | EfficientNet v3 0,892 |
| **AUC** | Seberapa baik model **mengurutkan**: ambil satu gambar ganas dan satu jinak secara acak, seberapa sering yang ganas diberi skor lebih tinggi. 0,5 = tebak acak, 1,0 = sempurna. | Ganas vs jinak: EfficientNet v3 0,930, XGBoost 0,788 |
| **Log-loss** | Hukuman untuk tebakan yang yakin tapi salah. Makin kecil makin bagus. | XGBoost 0,917 vs 1,132 kalau hanya menebak proporsi kelas |
| **ECE** | Rata-rata selisih antara persen yang dikatakan model dan seberapa sering ia benar. Kecil = kalibrasinya bagus. | EfficientNet v3 test 0,079 sebelum T, 0,036 sesudah T |
| **Brier score** | Ukuran kalibrasi lain: rata-rata kuadrat selisih persen dengan jawaban asli. Makin kecil makin bagus. | |
| **Confusion matrix** | Tabel "label asli vs tebakan" untuk melihat kelas mana tertukar dengan kelas mana. | `confusion_matrix_v3.png` |

## 4. Pengaturan training EfficientNet (v3)

| Istilah | Arti |
|---|---|
| **288×384** | Ukuran gambar masuk EfficientNet (tinggi × lebar), di-resize tanpa crop. Versi lama (v1) memakai 240×320. |
| **timm** | Library tempat model EfficientNet-B2 v3 dibuat (`timm.create_model('efficientnet_b2')`). |
| **1.408** | Panjang "ringkasan angka" yang dibuat EfficientNet-B2 sebelum lapisan penebak terakhir. |
| **Epoch** | Satu kali model membaca seluruh gambar train. v3 maksimal 20 epoch per fold. |
| **Early stopping** | Berhenti otomatis kalau nilai val tidak membaik lagi. |
| **Class weights (pangkat 0,75)** | Kesalahan pada kelas langka (`df`, `vasc`, …) dihukum lebih berat, tapi diperhalus dengan pangkat supaya tidak berlebihan. |
| **Label smoothing** | Model tidak dipaksa 100% yakin pada jawaban benar. v1 memakai 0,1, v3 memakai 0 (tidak dipakai). |
| **EMA** | Versi bobot yang dirata-rata selama training. Biasanya lebih stabil. File `effnet_fold*.pth` menyimpan bobot EMA ini. |
| **TTA** | Menebak dari beberapa versi gambar (misalnya dibalik) lalu dirata-rata. Tidak dipakai. |
| **`resume_fold*.pth`** | Titik simpan untuk melanjutkan training yang terputus. Isinya bobot model, bobot EMA, dan catatan optimizer, jadi ukurannya ~4× model biasa (124 MB vs 31 MB). Tidak dibutuhkan website. |

## 5. Pengaturan XGBoost metadata

| Istilah | Arti |
|---|---|
| **Fitur metadata** | `age` (kosong dibiarkan NaN), `sex` dan `localization` (one-hot, termasuk `unknown`). |
| **One-hot** | Satu kategori diubah jadi beberapa kolom 0/1, misalnya `localization_back` = 1 kalau lesi di punggung. |
| **n_estimators (150/300)** | Jumlah pohon keputusan di XGBoost. |
| **max_depth (2–3)** | Kedalaman tiap pohon, yaitu berapa tingkat pertanyaan. |
| **learning rate 0,05** | Seberapa besar tiap pohon baru boleh mengubah tebakan. Kecil = pelan tapi stabil. |
| **Inner CV** | Di dalam tiap fold, data latih dibagi lagi untuk memilih pengaturan pohon terbaik tanpa menyentuh fold yang disembunyikan. |

## 6. Orchestrator dan triase

| Istilah | Arti |
|---|---|
| **Orchestrator** | "Juri" yang menggabungkan tebakan EfficientNet (foto) dan XGBoost (metadata) jadi satu tebakan akhir. Belajar dari OOF. |
| **14 fitur** | Masukan orchestrator: `log(p + 1e-6)` dari 7 kelas EfficientNet + 7 kelas XGBoost. |
| **Stacking / Logistic Regression** | Cara orchestrator belajar: mencari bobot untuk 14 fitur itu. Dibandingkan dengan "EfficientNet saja" dan "rata-rata berbobot". |
| **risiko_ganas** | % `mel` + % `bcc` + % `akiec`. |
| **p_top** | Persen tertinggi di antara 7 kelas. |
| **margin** | Selisih persen tertinggi dengan yang kedua. Kecil = model bimbang. |
| **T_TINGGI** | Batas risiko ganas untuk status RISIKO_TINGGI. Dipilih supaya presisi ganas sekitar 80%. |
| **T_RENDAH** | Di bawah batas ini boleh RISIKO_RENDAH. Dipilih supaya 95% kasus ganas tidak lolos. |
| **C_MIN** | Kalau p_top di bawah ini, statusnya TIDAK_PASTI. |
| **K_TINGGI, K_SEDANG, M_TINGGI** | Batas label keyakinan tinggi/sedang/rendah, dihitung dari p_top dan margin. |

Detail alur dan aturan triase: [`architecture.md`](./architecture.md). Detail training: [`training.md`](./training.md).
