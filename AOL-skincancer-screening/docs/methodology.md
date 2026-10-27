# Metodologi Kerja Tim

Prinsip kolaborasi tim — bagian ini soal *bagaimana* kita kerja bareng. Untuk *kapan* tiap tahap dikerjakan, lihat [`docs/roadmap.md`](./roadmap.md).

## Kenapa perlu ditulis eksplisit

Pembagian tugas per spesialisasi (ML lead, backend lead, frontend lead, dst) itu perlu supaya kerja efisien — tapi kalau dibiarkan jadi silo total (satu orang gak pernah nyentuh bagian orang lain sama sekali), risikonya nyata: kalau satu orang berhalangan mendekati PKP2, tim gak ada yang bisa lanjutin bagiannya. Penilaian PKP2 juga eksplisit menilai "Kekompakan Tim Pelaksana" — jadi ini bukan cuma soal kenyamanan tim, tapi juga poin penilaian.

## Prinsip kerja

**1. Kontrak sebelum kerja paralel**
Sebelum tim berpisah mengerjakan bagian masing-masing (Minggu 2 di roadmap), seluruh tim menyepakati dulu kontrak API (format request/response antar `apps/web` ↔ `apps/api` ↔ `apps/ml-service`) dan skema fitur bersama. Ini mencegah kejutan pas integrasi.

**2. Checkpoint harian, bukan cuma sync mingguan**
Selama fase pengembangan paralel, checkpoint singkat (~15 menit) tiap hari menggantikan sync mingguan biasa — supaya semua tahu progres real-time, bukan nunggu seminggu baru tahu ada yang stuck.

**3. Co-pilot area — setiap orang punya 1 area sekunder**
Tiap anggota, di luar spesialisasi utamanya, wajib punya 1 area lain yang dia paham garis besarnya — cukup bisa jelasin alurnya dan baca kode dasarnya, gak harus expert. Ini bukan kerja bareng terus-terusan (buang waktu), tapi jaring pengaman kalau satu orang berhalangan.

**4. Code review lintas peran, wajib sebelum merge**
Minimal 1 orang di luar yang menulis kode itu harus review sebelum merge ke branch utama — bukan buat nyari salah, tapi supaya minimal 1 orang lain paham apa yang berubah. Efek sampingnya juga menjaga kualitas kode.

**5. Testing lintas peran di fase integrasi**
Di Minggu 3 (lihat roadmap), setiap anggota wajib mencoba alur end-to-end sistem sendiri minimal sekali — bukan cuma bagiannya. Orang yang biasa pegang frontend coba jalanin dari sisi ML service, dan sebaliknya.

**6. Version control wajib sejak hari pertama**
GitHub, satu branch per fitur, review sebelum merge ke `main`. Bukan kerja langsung di `main` bareng-bareng.

**7. Task tracking granular**
Papan Kanban (Trello/GitHub Projects), tugas dipecah kecil per sprint — bukan "buat model" tapi "load dataset", "implementasi Dataset dan DataLoader gambar", dst. Task yang terlalu besar susah dipantau progresnya.

**8. Logbook PKM diisi berbarengan dengan commit**
Bukan ditumpuk di akhir masa pelaksanaan — sesuai kewajiban unggah logbook rutin di pkm.kemdiktisaintek.go.id. Idealnya satu commit bermakna ≈ satu baris logbook.

**9. Keputusan teknis didokumentasikan, bukan cuma di kepala satu orang**
Keputusan seperti "kenapa pakai EfficientNet-B2 bukan Random Forest dengan fitur ABCD" dicatat di `CLAUDE.md` / dokumen ini, supaya siapapun di tim (termasuk anggota baru atau dosen pendamping yang nanya) bisa cari jawabannya tanpa harus nanya orang yang sama berulang-ulang.

**10. Penggunaan AI generatif dicatat dan dibatasi**
Sesuai formulir AoL: AI maksimal 50% dari proses pengerjaan dan tidak menggantikan analisis masalah, desain solusi, keputusan implementasi, dan evaluasi tim. Setiap bantuan AI yang berarti dicatat di `docs/ai-use-log.md` saat itu juga, supaya AI Use Declaration Form bisa diisi jujur. Keluaran AI (kode, teks, angka) selalu direview dan diverifikasi sebelum dipakai.

## Kalau ada anggota yang kurang kuat di satu area

Peran-peran teknis (ML/data lead, backend lead) bisa saling bantu di sprint yang berat (misal integrasi Minggu 3), sementara ketua tetap fokus koordinasi supaya progres tidak macet menunggu satu orang. Ini bukan tanda kegagalan pembagian tugas — kompresi timeline ke 1 bulan memang butuh fleksibilitas ini.
