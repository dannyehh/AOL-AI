"""
Script Otomatis Eksplorasi Data (EDA) - HAM10000 Skin Lesion Dataset
Proyek: Deteksi Dini Risiko Kanker Kulit (PKM-KC 2025 / AOL AI)
"""

import os
import sys
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt

# Definisi nama kelas resmi HAM10000
DX_DICT = {
    'nv': 'Melanocytic nevi (Tahi lalat jinak)',
    'mel': 'Melanoma (Kanker ganas mematikan)',
    'bkl': 'Benign keratosis (Keratosis jinak)',
    'bcc': 'Basal cell carcinoma (Kanker sel basal)',
    'akiec': 'Actinic keratoses (Pra-kanker)',
    'vasc': 'Vascular lesions (Lesi vaskular)',
    'df': 'Dermatofibroma (Tumor jinak kulit)'
}

SEVERITY_DICT = {
    'mel': 'Malignant (Ganas)',
    'bcc': 'Malignant (Ganas)',
    'akiec': 'Pre-malignant (Pra-kanker)',
    'bkl': 'Benign (Jinak)',
    'nv': 'Benign (Jinak)',
    'df': 'Benign (Jinak)',
    'vasc': 'Benign (Jinak)'
}

def load_metadata():
    possible_paths = [
        './HAM10000_metadata.csv',
        './data/HAM10000_metadata.csv',
        '../data/HAM10000_metadata.csv',
        '../apps/ml-service/data/raw/HAM10000_metadata.csv',
        '/content/HAM10000_metadata.csv',
        './EDA/HAM10000_metadata.csv'
    ]
    for p in possible_paths:
        if os.path.exists(p):
            print(f"[INFO] Membaca metadata dari: {p}")
            return pd.read_csv(p)
            
    print("[WARN] File 'HAM10000_metadata.csv' tidak ditemukan.")
    print("[INFO] Menggunakan data simulasi dengan distribusi asli HAM10000 untuk demonstrasi...")
    np.random.seed(42)
    n = 10015
    classes = ['nv', 'mel', 'bkl', 'bcc', 'akiec', 'vasc', 'df']
    probs = np.array([0.6705, 0.1113, 0.1099, 0.0514, 0.0327, 0.0142, 0.0115])
    probs = probs / probs.sum()
    
    unique_lesions = [f"HAM_{i:07d}" for i in range(1, 7471)]
    age_choices = [float(x) for x in range(10, 85, 5)] + [np.nan]
    age_probs = np.ones(len(age_choices)) / len(age_choices)
    
    return pd.DataFrame({
        'lesion_id': np.random.choice(unique_lesions, size=n),
        'image_id': [f"ISIC_{i:07d}" for i in range(1, n + 1)],
        'dx': np.random.choice(classes, size=n, p=probs),
        'dx_type': np.random.choice(['histo', 'follow_up', 'consensus', 'confocal'], size=n, p=[0.53, 0.37, 0.09, 0.01]),
        'age': np.random.choice(age_choices, size=n, p=age_probs),
        'sex': np.random.choice(['male', 'female', 'unknown'], size=n, p=[0.54, 0.45, 0.01]),
        'localization': np.random.choice(['back', 'lower extremity', 'trunk', 'upper extremity', 'abdomen', 'face', 'chest'], size=n)
    })

def run_analysis():
    df = load_metadata()
    df['dx_name'] = df['dx'].map(DX_DICT)
    df['severity'] = df['dx'].map(SEVERITY_DICT)

    print("\n" + "="*60)
    print("1. RINGKASAN DATASET & DISTRIBUSI KELAS")
    print("="*60)
    total_imgs = len(df)
    unique_lesions = df['lesion_id'].nunique()
    print(f"Total Sampel Foto (image_id)   : {total_imgs:,}")
    print(f"Total Lesi Pasien (lesion_id)  : {unique_lesions:,}")
    print(f"Jumlah Foto Duplikat Lesi      : {total_imgs - unique_lesions:,} ({(total_imgs - unique_lesions)/total_imgs*100:.1f}%)")

    print("\n[DISTRIBUSI DIAGNOSIS (dx)]:")
    dist_df = df.groupby(['dx', 'dx_name', 'severity']).size().reset_index(name='Jumlah')
    dist_df['Proporsi (%)'] = (dist_df['Jumlah'] / total_imgs) * 100
    dist_df = dist_df.sort_values(by='Jumlah', ascending=False)
    print(dist_df.to_string(index=False))

    print("\n" + "="*60)
    print("2. REKOMENDASI DAN LANGKAH SELANJUTNYA UNTUK TIM ML")
    print("="*60)
    print("1. CLASS IMBALANCE: Kelas 'nv' (~67%) sangat mendominasi.")
    print("   -> Terapkan class_weight='balanced' atau SMOTE pada Random Forest/SVM.")
    print("   -> Evaluasi dengan metrik RECALL/Sensitivity untuk kelas ganas ('mel', 'bcc').")
    print("2. DATA LEAKAGE: Ada duplikasi foto lesi pasien.")
    print("   -> Wajib split Train/Test dengan StratifiedGroupKFold berbasis 'lesion_id'.")
    print("3. PREPROCESSING CITRA:")
    print("   -> Terapkan filter DullRazor (Black-Hat morph) untuk membersihkan rambut halus.")
    print("   -> Ekstraksi fitur ABCD (Asimetri, Border Compactness, Variasi Warna, Diameter) + GLCM.")

    # Simpan plot visualisasi
    plots_dir = os.path.join(os.path.dirname(__file__), 'plots')
    os.makedirs(plots_dir, exist_ok=True)
    
    plt.figure(figsize=(10, 5))
    bars = plt.bar(dist_df['dx'], dist_df['Jumlah'], color='#2b5c8f')
    plt.title("Distribusi Kelas Lesi Kulit HAM10000", fontsize=14, fontweight='bold')
    plt.xlabel("Kode Diagnosis (dx)")
    plt.ylabel("Jumlah Gambar")
    for bar in bars:
        h = bar.get_height()
        plt.text(bar.get_x() + bar.get_width()/2., h + 50, f"{h:,}", ha='center', va='bottom', fontsize=9)
    plt.tight_layout()
    plot_path = os.path.join(plots_dir, 'distribusi_kelas.png')
    plt.savefig(plot_path, dpi=150)
    plt.close()
    print(f"\n[INFO] Grafik visualisasi berhasil disimpan di: {plot_path}")

if __name__ == '__main__':
    run_analysis()
