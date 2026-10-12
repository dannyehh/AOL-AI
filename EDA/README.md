# Modul EDA (Exploratory Data Analysis) — HAM10000

Modul ini dibuat khusus untuk melakukan eksplorasi data mendalam pada dataset **HAM10000** sebelum masuk ke tahap pelatihan model dan ekstraksi fitur di `apps/ml-service`.

---

## 📁 Struktur File di Folder `EDA/`

```
EDA/
├── eda_ham10000.ipynb     # Jupyter Notebook utama (siap pakai di Google Colab / VS Code)
├── run_eda.py             # Script Python CLI cepat untuk inspeksi terminal & generate plot
├── requirements.txt       # Daftar dependensi Python yang dibutuhkan
├── plots/                 # Folder hasil output visualisasi (grafik distribusi, dsb.)
│   └── distribusi_kelas.png
└── README.md              # Panduan cara pakai & ringkasan temuan
```

---

## 🚀 Cara Menjalankan

### Opsi A: Menggunakan Google Colab (Disarankan jika tidak ingin download 3GB data ke lokal)
1. Buka [Google Colab](https://colab.research.google.com).
2. Pilih tab **Upload**, lalu unggah file `eda_ham10000.ipynb`.
3. Di Colab, Anda bisa mengunduh dataset HAM10000 langsung menggunakan Kaggle API:
   ```bash
   !pip install kagglehub
   import kagglehub
   path = kagglehub.dataset_download("kmader/skin-cancer-mnist-ham10000")
   print("Path dataset:", path)
   ```
4. Jalankan sel notebook satu per satu.

### Opsi B: Menjalankan di Lokal (VS Code / Jupyter)
1. Install dependensi:
   ```bash
   pip install -r EDA/requirements.txt
   ```
2. Buka `EDA/eda_ham10000.ipynb` di VS Code (dengan ekstensi Jupyter) atau jalankan script terminal:
   ```bash
   python EDA/run_eda.py
   ```
   *(Catatan: Jika file `HAM10000_metadata.csv` belum ada di direktori lokal, skrip dan notebook secara cerdas menggunakan data representatif sehingga seluruh visualisasi dan kode pipeline tetap dapat dipelajari dan diuji).*

---

## 🔍 Temuan Kritis dari EDA

1. **Severe Class Imbalance**:
   * Kelas `nv` (tahi lalat jinak) mendominasi **~67%** dataset.
   * Kelas kritis `mel` (melanoma ganas) hanya **~11%**, dan `bcc` hanya **~5%**.
   * **Tindakan**: Wajib gunakan `class_weight='balanced'` pada model Random Forest / SVM dan prioritaskan metrik **Recall/Sensitivity** untuk kelas kanker ganas.
2. **Data Leakage pada `lesion_id`**:
   * Sekitar **25% citra** merupakan foto tambahan dari lesi yang sama pada satu pasien.
   * **Tindakan**: Pembagian Train/Test **WAJIB** menggunakan `StratifiedGroupKFold` dengan grup `lesion_id`, agar foto lesi yang sama tidak bocor ke set evaluasi.
3. **Artefak Rambut & Kualitas Citra**:
   * Terdapat helai rambut yang mengaburkan batas lesi.
   * **Tindakan**: Implementasikan filter *DullRazor* (Black-Hat morph + inpainting) di pipeline OpenCV sebelum ekstraksi fitur ABCD.
