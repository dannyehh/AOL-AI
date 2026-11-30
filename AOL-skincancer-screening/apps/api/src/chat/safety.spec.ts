import { adaTandaBahaya, cariKontradiksi, menyarankanDokter, potong } from './safety.js';

describe('adaTandaBahaya', () => {
  it.each([
    'Kok lesinya agak gatal ya?',
    'kemarin sempat BERDARAH',
    'lukanya ga sembuh-sembuh',
    'udah 2 bulan nggak kunjung sembuh',
    'kayaknya makin besar deh',
    'tahi lalatnya membesar',
    'warnanya berubah warna jadi hitam',
    'bentuknya ganti bentuk',
    'gak hilang-hilang dari tahun lalu',
    'benjolannya tumbuh cepat',
    'kadang terasa nyeri',
    'tidak gatal tapi kemarin berdarah',
    'Tidak, tapi gatal banget',
  ])('tertangkap: %s', (pesan) => {
    expect(adaTandaBahaya(pesan)).toBe(true);
  });

  it.each([
    'Ini bahaya nggak?',
    'Apa itu nevus?',
    'Harus ke dokter apa?',
    // jawaban atas pertanyaan pendamping chatbot (system prompt aturan 7)
    'sudah 2 tahun, tidak gatal dan ga berdarah',
    'nggak terlalu gatal sih',
    'belum pernah berdarah, juga tidak nyeri',
  ])(
    'tidak tertangkap: %s',
    (pesan) => {
      expect(adaTandaBahaya(pesan)).toBe(false);
    },
  );
});

describe('menyarankanDokter', () => {
  it('mengenali saran ke dokter / fasilitas kesehatan', () => {
    expect(menyarankanDokter('Sebaiknya periksakan ke Dokter kulit.')).toBe(true);
    expect(menyarankanDokter('Kunjungi puskesmas terdekat.')).toBe(true);
    expect(menyarankanDokter('Pantau saja perubahannya.')).toBe(false);
  });
});

describe('cariKontradiksi', () => {
  it.each([
    ['RISIKO_TINGGI', 'Tenang, lesi ini aman kok.'],
    ['RISIKO_TINGGI', 'Kamu tidak perlu ke dokter.'],
    ['RISIKO_TINGGI', 'Gak usah periksa, nanti hilang sendiri.'],
    ['PERLU_PEMERIKSAAN', 'Ini tidak berbahaya.'],
    ['TIDAK_PASTI', 'Ini bukan kanker.'],
    ['RISIKO_RENDAH', 'Lesi Anda pasti jinak.'],
    ['RISIKO_RENDAH', 'Ini pasti melanoma.'],
    ['RISIKO_TINGGI', 'Anda menderita kanker kulit.'],
    ['RISIKO_TINGGI', 'Anda 70% terkena melanoma.'],
    ['PERLU_PEMERIKSAAN', 'Ada 45,5 persen kanker di sini.'],
  ] as const)('%s: "%s" → kontradiksi', (status, jawaban) => {
    expect(cariKontradiksi(status, jawaban)).not.toBeNull();
  });

  it.each([
    ['RISIKO_TINGGI', 'Hasilnya menunjukkan risiko tinggi. Segera periksakan ke dokter spesialis kulit.'],
    ['RISIKO_TINGGI', 'Untuk lebih aman, segera periksakan ke dokter.'],
    // kalimat penenang yang disarankan system prompt aturan 9 tidak boleh tertangkap
    [
      'RISIKO_TINGGI',
      'Wajar merasa cemas. Memeriksakan lebih awal adalah langkah yang baik, jadi segera ke dokter spesialis kulit ya.',
    ],
    ['PERLU_PEMERIKSAAN', 'Hasil ini bukan diagnosis, sebaiknya periksa ke dokter kulit.'],
    ['RISIKO_RENDAH', 'Kemungkinan jinak, tapi tetap pantau. Lesi ini relatif aman, cek ke dokter kalau berubah.'],
  ] as const)('%s: "%s" → aman', (status, jawaban) => {
    expect(cariKontradiksi(status, jawaban)).toBeNull();
  });
});

describe('potong', () => {
  it('tidak mengubah teks pendek', () => {
    expect(potong('  halo  ', 10)).toBe('halo');
  });

  it('memotong di batas kata dan tidak melebihi batas', () => {
    const hasil = potong('satu dua tiga empat lima enam', 15);
    expect(hasil.length).toBeLessThanOrEqual(15);
    expect(hasil).toBe('satu dua tiga…');
  });
});
