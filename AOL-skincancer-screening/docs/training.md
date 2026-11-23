# Training Model (EfficientNet-B2 di Kaggle)

Training dilakukan offline di Kaggle (GPU), bukan di laptop. Hasilnya (`.pth`) diunduh dan dipakai oleh `apps/ml-service` secara lokal. Untuk memuat hasilnya di lokal, lihat bagian "Model terlatih" di `installation.md`.

## Keputusan yang sudah disepakati

| Hal | Keputusan |
|---|---|
| Model | EfficientNet-B2 (timm `efficientnet_b2`, pretrained ImageNet), 7 kelas, dropout 0,3, drop path 0,2 |
| Input | 288×384 (tinggi×lebar, resize bicubic tanpa crop), normalisasi ImageNet (mean `[0.485, 0.456, 0.406]`, std `[0.229, 0.224, 0.225]`) |
| Kelas | 7, urutan abjad: `akiec, bcc, bkl, df, mel, nv, vasc` |
| Imbalance | `CrossEntropyLoss` dengan class weights (pangkat 0,75) dihitung dari data latih saja, tanpa label smoothing |
| Skema | 5 fold dengan `folds.csv` bersama. Tiap fold dilatih 20 epoch; bobot yang disimpan adalah EMA di epoch terakhir. Fold yang disembunyikan dipakai untuk OOF, bukan untuk memilih checkpoint |
| Metrik utama | Macro-F1, balanced accuracy, recall `mel`, bukan akurasi saja (kelas `nv` ~67% membuat akurasi menyesatkan) |
| Notebook | Folder `notebook/` (root repo): EfficientNet 5 fold `maksimalin-effnett-aol-ai-v3.ipynb`, XGBoost metadata 5 fold `xgboost-metadata-oof.ipynb`. Notebook orchestrator sedang dibuat. `maksimalin-effnett-aol-ai.ipynb` (v1, 240×320, sekali latih) dan notebook di `EDA/` adalah versi lama |
| Rancangan | `notebook/Rancangan_Pipeline_Skrining_Kanker_Kulit.pdf` (fold, format file prediksi, orchestrator, triase) |
| Hair removal | Opsional, diputuskan lewat perbandingan (lihat bawah) |

## Dataset dan pembagian data

HAM10000 di Kaggle (`kmader/skin-cancer-mnist-ham10000`) **tidak punya pembagian train/test resmi**. Isinya satu set 10.015 gambar yang semuanya sudah berlabel (kolom `dx` di `HAM10000_metadata.csv`, gambar di `part_1` dan `part_2`). File `hmnist_*.csv` di paket yang sama tidak dipakai.

Pembagian dibuat sendiri di notebook: sekitar 80% train, 10% val, 10% test, dikelompokkan per `lesion_id` (`StratifiedGroupKFold`) supaya foto dari lesi yang sama tidak bocor antar subset.

- **Train + val (9.010 gambar)** dibagi lagi menjadi 5 fold di `folds.csv`. Tiap model dilatih tanpa satu fold, lalu menebak fold itu. Hasilnya OOF: semua 9.010 gambar punya tebakan dari model yang belum pernah melihatnya. OOF dipakai untuk orchestrator, kalibrasi, ambang triase, dan keputusan desain (termasuk hair removal).
- **Test** dibuka **sekali** di akhir untuk laporan. Jangan dipakai untuk memilih model, bobot, T, atau ambang.

## Alur di Kaggle

1. Bangun dan uji notebook di VS Code dengan data kecil dan 1 epoch.
2. Di kaggle.com: *New Notebook*, lalu *File → Import Notebook*, pilih `.ipynb`.
3. Pengaturan: *Accelerator* GPU (T4/P100), *Internet* **On** (untuk mengunduh bobot ImageNet), dan *Add Input* dataset HAM10000 di atas.
4. *Save Version → Save & Run All (Commit)*. Proses jalan di server (maksimal sekitar 12 jam) walau browser ditutup. Kuota GPU gratis sekitar 30 jam per minggu.
5. Ambil hasil dari tab *Output* versi itu. Hanya file yang ditulis ke `/kaggle/working/` yang tersimpan.

## Output

- EfficientNet v3: `effnet_fold{0..4}.pth` (`model_state_dict` bobot EMA + metadata, ~31 MB per fold), `inference_config.json` (cara preprocessing dan ensemble untuk website), `oof_effnet*.csv` dan `test_effnet*.csv` (probabilitas + logit mentah, belum dibagi T), `metrics_v3.json`, `history_fold*.csv`, `classification_report_v3.txt`, dan grafik (`confusion_matrix_v3.png`, `roc_v3.png`, `reliability_v3.png`).
- `resume_fold*.pth` (~124 MB) hanya titik simpan untuk melanjutkan training yang terputus. Tidak dipakai website.
- XGBoost metadata: `folds.csv`, `oof_xgb.csv`, `test_xgb.csv`, `xgb_meta_fold{0..4}.json`, `metadata_features.json`, `xgb_meta_summary.json`.
- Orchestrator: `orchestrator.json`, `triage_config.json`, `final_eval.json`.
- Log dan grafik juga terlihat di halaman versi Kaggle, atau lewat unduhan `.ipynb` yang sudah berisi output.

Semua file ini **tidak** masuk git. Bagikan lewat Drive atau Kaggle Dataset.

## Checklist sebelum run panjang

- [ ] Log memuat "file .jpg ditemukan" untuk seluruh 10.015 baris. Kalau tidak, hentikan (jangan latih dengan data simulasi).
- [ ] `NUM_WORKERS = 0` kalau dijalankan di Windows lokal (di Kaggle/Linux boleh lebih).
- [ ] Epoch cukup (v3: 20 per fold). Satu fold di T4 sekitar 60–90 menit, jadi 5 fold bisa butuh lebih dari satu sesi Kaggle (pakai `resume_fold*.pth`).
- [ ] Sanity check: latih pada satu batch kecil, loss harus turun mendekati 0.

## Metrik yang dilaporkan

Pada set test (dibuka sekali di akhir): akurasi keseluruhan (dipakai rubrik AoL "85% akurat"), balanced accuracy, macro-F1, recall `mel`, dan confusion matrix. Angka di laporan harus berasal dari log run yang tersimpan, bukan dari ingatan atau perkiraan.

## Eksperimen pembanding (LO 5: various learning algorithms)

Supaya pilihan EfficientNet-B2 punya bukti, bukan hanya alasan, rencana membandingkan pada **OOF** (atau val untuk eksperimen cepat):

| Eksperimen | Tujuan |
|---|---|
| Baseline sederhana (mis. logistic regression atau Random Forest pada fitur sederhana) | Menunjukkan seberapa jauh CNN lebih baik dari pendekatan klasik |
| EfficientNet-B0 vs B2 | Trade-off ukuran model vs performa |
| B2 dengan vs tanpa hair removal | Memutuskan pemakaian hair removal (lihat bawah) |

Pilihan baseline dan jumlah eksperimen diputuskan tim sesuai waktu. Hasilnya menjadi satu tabel perbandingan di laporan.

## Perbandingan hair removal

Hair removal ada di `apps/ml-service/preprocessing.py`, dinyalakan dengan env `HAIR_REMOVAL=1` (default mati). Karena CNN bisa belajar mengabaikan rambut sendiri, pemakaiannya diputuskan dengan percobaan:

1. Latih dua model: tanpa dan dengan `preprocess(...)` di `Dataset`.
2. Bandingkan recall `mel` dan macro-F1 pada OOF atau val, **bukan** test.
3. Pilih yang lebih baik, lalu pakai pengaturan **yang sama** di training dan di serving.
