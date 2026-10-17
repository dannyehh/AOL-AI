# Pipeline HAM10000: EfficientNet-B2

Semua proses dari **unduh dataset otomatis (KaggleHub / input Kaggle)**, **EDA & class weights**, **pemisahan data anti-leakage**, hingga **pelatihan dan evaluasi model EfficientNet-B2** ada di satu file:

👉 **[eda_ham10000_fixed.ipynb](eda_ham10000_fixed.ipynb)** (notebook resmi)

`eda_ham10000.ipynb` adalah versi lama dan tidak dipakai lagi. Panduan lengkap training (alur Kaggle, output, checklist): `AOL-skincancer-screening/docs/training.md`.

---

## Cara Menjalankan

### Opsi Rekomendasi: Kaggle (GPU)
1. Di kaggle.com: *New Notebook*, lalu *File → Import Notebook*, pilih `eda_ham10000_fixed.ipynb`.
2. Pengaturan: *Accelerator* GPU, *Internet* On, *Add Input* dataset `kmader/skin-cancer-mnist-ham10000`.
3. *Save Version → Save & Run All (Commit)*. Unduh hasilnya dari tab *Output*.

### Opsi Alternatif: Google Colab (GPU T4)
1. Upload notebook ke [Google Colab](https://colab.research.google.com).
2. Pilih **Runtime > Change runtime type > T4 GPU**, lalu **Run All**. Dataset (~5,2 GB) diunduh otomatis lewat `kagglehub`.

### Opsi Lokal: VS Code (hanya untuk uji kode)
1. Buka notebook di VS Code dan pilih kernel Python.
2. Set `NUM_WORKERS = 0` (di Windows, `DataLoader` dengan worker gagal pada kelas yang didefinisikan di notebook).
3. Gunakan data kecil dan 1 epoch. Training sungguhan di Kaggle.
