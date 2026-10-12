# Pipeline HAM10000: EfficientNet-B2

Semua proses dari **unduh dataset otomatis (KaggleHub)**, **EDA & Class Weights**, **pemisahan data anti-leakage**, hingga **pelatihan dan evaluasi model EfficientNet-B2** sudah disatukan ke dalam **satu file tunggal**:

👉 **[eda_ham10000.ipynb](file:///c:/Users/glend/OneDrive/Dokumen/Tugas%20&%20Materi%20Kuliah/Semester%203/AI/AOL/AOL-AI/EDA/eda_ham10000.ipynb)**

---

## Cara Menjalankan

### Opsi Rekomendasi: Google Colab (Gratis GPU T4)
1. Buka [Google Colab](https://colab.research.google.com).
2. Upload file `eda_ham10000.ipynb`.
3. Pilih **Runtime > Change runtime type > T4 GPU**.
4. Klik **Run All**. Dataset ~5.2 GB akan otomatis terunduh di server Colab dalam hitungan detik, dan model langsung dilatih dengan GPU.

### Opsi Lokal: VS Code
1. Buka file `eda_ham10000.ipynb` langsung di VS Code.
2. Pilih kernel Python yang aktif di pojok kanan atas.
3. Jalankan sel berurutan dari atas ke bawah.
