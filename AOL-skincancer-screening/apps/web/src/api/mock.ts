import type { ChatResponse, PredictResponse, Status } from '../types/api';

// JSON CONTOH untuk mengembangkan UI sebelum apps/api siap.
// Angka di sini dibuat manual, BUKAN hasil model. Teks saran & disclaimer
// disalin dari triage.py / pipeline.py supaya tampilannya mirip aslinya.
// Angka dipilih supaya konsisten dengan ambang di triage_config.json.

const DISCLAIMER = 'Alat bantu skrining, bukan diagnosis. Konsultasikan dengan dokter.';
const VERSI = 'mock-contoh';

export const MOCK_PREDICT: Record<Status, PredictResponse> = {
  RISIKO_RENDAH: {
    status: 'RISIKO_RENDAH',
    kelas_teratas: 'nv',
    nama_kelas: 'Nevus melanositik (tahi lalat)',
    kategori: 'jinak',
    probabilitas: { akiec: 0.005, bcc: 0.008, bkl: 0.03, df: 0.004, mel: 0.03, nv: 0.92, vasc: 0.003 },
    risiko_ganas: 0.043,
    tingkat_keyakinan: 'tinggi',
    saran: 'Kemungkinan besar lesi jinak. Pantau perubahan ukuran, warna, dan bentuk (aturan ABCDE).',
    alasan_tidak_valid: null,
    disclaimer: DISCLAIMER,
    versi_model: VERSI,
  },
  RISIKO_TINGGI: {
    status: 'RISIKO_TINGGI',
    kelas_teratas: 'mel',
    nama_kelas: 'Melanoma',
    kategori: 'ganas',
    probabilitas: { akiec: 0.04, bcc: 0.06, bkl: 0.05, df: 0.02, mel: 0.62, nv: 0.2, vasc: 0.01 },
    risiko_ganas: 0.72,
    tingkat_keyakinan: 'sedang',
    saran: 'Hasil menunjukkan ciri lesi yang berisiko. Segera periksakan ke dokter spesialis kulit.',
    alasan_tidak_valid: null,
    disclaimer: DISCLAIMER,
    versi_model: VERSI,
  },
  PERLU_PEMERIKSAAN: {
    status: 'PERLU_PEMERIKSAAN',
    kelas_teratas: 'nv',
    nama_kelas: 'Nevus melanositik (tahi lalat)',
    kategori: 'jinak',
    probabilitas: { akiec: 0.04, bcc: 0.06, bkl: 0.12, df: 0.03, mel: 0.18, nv: 0.55, vasc: 0.02 },
    risiko_ganas: 0.28,
    tingkat_keyakinan: 'sedang',
    saran: 'Hasil belum dapat memastikan lesi jinak. Disarankan memeriksakan lesi ke dokter kulit.',
    alasan_tidak_valid: null,
    disclaimer: DISCLAIMER,
    versi_model: VERSI,
  },
  TIDAK_PASTI: {
    status: 'TIDAK_PASTI',
    kelas_teratas: 'bkl',
    nama_kelas: 'Lesi mirip keratosis jinak',
    kategori: 'jinak',
    probabilitas: { akiec: 0.01, bcc: 0.01, bkl: 0.48, df: 0.07, mel: 0.03, nv: 0.36, vasc: 0.04 },
    risiko_ganas: 0.05,
    tingkat_keyakinan: 'rendah',
    saran: 'Model masih ragu membedakan jenis lesi. Ambil foto ulang yang lebih jelas atau konsultasikan ke dokter.',
    alasan_tidak_valid: null,
    disclaimer: DISCLAIMER,
    versi_model: VERSI,
  },
  FOTO_TIDAK_VALID: {
    status: 'FOTO_TIDAK_VALID',
    kelas_teratas: null,
    nama_kelas: null,
    kategori: null,
    probabilitas: {},
    risiko_ganas: null,
    tingkat_keyakinan: null,
    saran: 'Foto terlalu buram. Ambil ulang dengan fokus tenang pada lesi dan cahaya cukup.',
    alasan_tidak_valid: 'blur',
    disclaimer: DISCLAIMER,
    versi_model: VERSI,
  },
};

/**
 * Jawaban cadangan per status. Dipakai di mode mock, dan kalau apps/api
 * tidak bisa dihubungi sama sekali. (Kalau LLM gagal, apps/api sendiri
 * yang mengembalikan template dengan sumber "template".)
 */
export const TEMPLATE_CHAT: Record<Status, string> = {
  RISIKO_TINGGI:
    'Hasil skrining menunjukkan risiko tinggi. Ini belum diagnosis, tapi sebaiknya segera periksakan lesi ke dokter spesialis kulit. Bawa foto dan catat sejak kapan lesi muncul serta perubahan yang kamu lihat.',
  PERLU_PEMERIKSAAN:
    'Hasil skrining belum bisa memastikan lesi ini jinak. Disarankan memeriksakannya ke dokter kulit supaya bisa dilihat langsung, misalnya dengan dermatoskop.',
  TIDAK_PASTI:
    'Sistem masih ragu membedakan jenis lesi ini. Coba ambil foto ulang dengan cahaya lebih terang dan fokus tajam. Kalau lesi berubah, gatal, atau berdarah, periksakan ke dokter.',
  RISIKO_RENDAH:
    'Hasil skrining menunjukkan risiko rendah. Tetap pantau lesi dengan aturan ABCDE: bentuk tidak simetris, tepi tidak rata, warna beragam, diameter lebih dari 6 mm, atau berubah dari waktu ke waktu. Kalau ada perubahan, periksakan ke dokter.',
  FOTO_TIDAK_VALID:
    'Foto belum bisa dinilai. Ambil ulang dengan cahaya terang, jarak dekat sekitar 10–15 cm, dan pastikan lesi terlihat jelas di tengah foto.',
};

export function mockChat(status: Status): ChatResponse {
  return {
    jawaban: TEMPLATE_CHAT[status],
    sumber: 'template',
    alasan_template: status === 'FOTO_TIDAK_VALID' ? 'foto_tidak_valid' : 'llm_gagal',
    disclaimer: DISCLAIMER,
  };
}
