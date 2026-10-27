# Penilaian AoL — Pemetaan Ketentuan ke Rencana

Project ini dinilai sebagai **AoL mata kuliah Artificial Intelligence (COMP6892051)**, School of Computer Science, tahun akademik 2026-2027 semester 3, topik *Final Presentation*, tipe penggunaan AI: *Partial*. Dokumen ini memetakan tiap ketentuan di formulir penilaian ke bagian rencana yang menjawabnya. Isinya rencana, belum hasil.

## Ketentuan umum

| Ketentuan | Rencana kita | Status |
|---|---|---|
| Kelompok 3–5 orang | 5 orang | Sesuai |
| Topik SDG (CS: SDG-3/4/8/9/13) | SDG-3 Good Health and Well-being | Sesuai |
| Desain solusi dengan pendekatan komputasi | Klasifikasi citra lesi kulit dengan EfficientNet-B2 (`docs/architecture.md`, `docs/training.md`) | Sesuai |
| Aplikasi nyata berbentuk MVP | Web app 3 layer: `web` → `api` → `ml-service` (`docs/prd.md`, bagian Cakupan MVP) | Direncanakan |
| Laporan format PKM (latar belakang, definisi masalah, solusi, hasil, pembahasan, kesimpulan), minimal 5 sitasi tepercaya | Belum ada kerangka laporan | Perlu direncanakan |
| Form kontribusi per anggota, disetujui semua anggota | Pembagian peran di `docs/roadmap.md`; bukti dari riwayat git | Perlu dibuat |
| Presentasi live ke dosen | Minggu terakhir kuliah (tanggal belum dipastikan) | Perlu dijadwalkan |
| Video demo | Belum direncanakan siapa pembuatnya | Perlu ditugaskan |
| Source code + instruction manual | Repo ini + `docs/installation.md`. **Repo termasuk yang dinilai**, jadi panduan instalasi harus bisa diikuti orang lain dari nol | Direncanakan |

## Rubrik dan cara kita menjawabnya

| No | Kriteria | Bobot | Rencana |
|---|---|---|---|
| 1 | Mengomunikasikan teknik AI untuk menyelesaikan masalah dalam konteks profesional (LO 6) | 10% | Presentasi berurutan: masalah → kenapa AI → teknik (transfer learning CNN) → hasil → batasan dan etika. Bingkai konteks profesional: alat bantu triase/skrining, bukan diagnosis |
| 2 | Kerja sama kelompok (LO 6) | 10% | Peran jelas, review lintas peran sebelum merge, riwayat git sebagai bukti kontribusi (`docs/methodology.md`) |
| 3 | Desain aplikasi software dengan pendekatan AI, benar dan akurat 85/75/65% (LO 5) | 50% | Aplikasi end-to-end yang bisa didemokan + evaluasi model yang jujur (lihat bagian Metrik) + perbandingan beberapa algoritma |
| 4 | Laporan terstruktur dan mudah dipahami (LO 5) | 30% | Laporan format PKM dengan sitasi terverifikasi |

### Learning Outcome yang perlu terlihat jelas

- **LO 5 — Apply *various* learning algorithms.** Model utama EfficientNet-B2, tapi rencana juga memuat eksperimen pembanding (baseline sederhana, varian EfficientNet lain, dengan/tanpa hair removal). Detail di `docs/training.md`, bagian Eksperimen pembanding.
- **LO 6 — Analyze the role of Ethics in AI.** Analisis etika ada di `docs/domain-knowledge.md`, bagian Etika AI, dan harus muncul di laporan, presentasi, dan aplikasi (disclaimer, persetujuan, penanganan foto).

## Metrik akurasi

Rubrik menyebut "85% akurat". Kelas `nv` mendominasi HAM10000, jadi akurasi keseluruhan saja bisa menyesatkan. Rencana pelaporan:

- Akurasi keseluruhan pada set test (untuk rubrik).
- Balanced accuracy, macro-F1, dan recall `mel` (untuk keamanan pasien dan pembahasan).
- Confusion matrix per kelas.
- Semua angka dari set test yang terpisah per `lesion_id` dan dibuka sekali di akhir.

**Perlu ditanyakan ke dosen:** "akurat" yang dimaksud rubrik itu akurasi keseluruhan di set test, atau boleh metrik lain yang lebih tepat untuk data tidak seimbang?

## Aturan penggunaan AI generatif (dari formulir)

- Boleh dipakai maksimal **50%** dari proses pengerjaan, untuk: brainstorming, menyusun struktur, menjajaki pendekatan AI, memperbaiki atau debug kode, memperbaiki visualisasi, dan membantu pengembangan MVP.
- **Tidak boleh** menggantikan: analisis masalah, formulasi masalah AI, desain solusi AI, keputusan implementasi, evaluasi solusi, pemikiran kritis dan pengambilan keputusan.
- Tidak boleh memalsukan data, hasil eksperimen, referensi, sitasi, atau luaran.
- Semua keluaran AI harus dipahami, direview, diverifikasi, dan diubah seperlunya oleh tim.
- Wajib mengisi **AI Use Declaration Form** (alat, prompt kunci, perkiraan persentase kontribusi AI). Catatan berjalan disimpan di `docs/ai-use-log.md`.

## Pertanyaan terbuka untuk dosen

1. Tanggal presentasi dan tenggat pengumpulan.
2. Definisi "akurat" pada rubrik kriteria 3.
3. Apakah format laporan harus PKM-KC, atau boleh format lain yang disepakati.
4. Apakah project ini juga diajukan ke PKM-KC sungguhan. Kalau tidak, bagian PKP2 dan jadwal Belmawa di `docs/roadmap.md` tidak berlaku.
