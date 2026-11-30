import type { Kelas, Status, TingkatKeyakinan } from '../types/api';

// Gaya badge & bar mengikuti HTML asli (rose / amber / emerald), ditambah abu-abu
// untuk FOTO_TIDAK_VALID sesuai docs/architecture.md "Tampilan di frontend".

export interface StatusStyle {
  label: string;
  badge: string;
  bar: string;
  /** warna teks angka persen, senada dengan bar */
  text: string;
}

const BADGE = 'px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide border';

export const STATUS_STYLE: Record<Status, StatusStyle> = {
  RISIKO_TINGGI: {
    label: 'Prioritas Tinggi',
    badge: `${BADGE} bg-rose-100 text-rose-900 border-rose-300`,
    bar: 'bg-rose-600',
    text: 'text-rose-700',
  },
  PERLU_PEMERIKSAAN: {
    label: 'Perlu Pemeriksaan',
    badge: `${BADGE} bg-amber-100 text-amber-900 border-amber-300`,
    bar: 'bg-amber-500',
    text: 'text-amber-700',
  },
  TIDAK_PASTI: {
    label: 'Tidak Pasti',
    badge: `${BADGE} bg-amber-100 text-amber-900 border-amber-300`,
    bar: 'bg-amber-500',
    text: 'text-amber-700',
  },
  RISIKO_RENDAH: {
    label: 'Risiko Rendah',
    badge: `${BADGE} bg-emerald-100 text-emerald-900 border-emerald-300`,
    bar: 'bg-emerald-600',
    text: 'text-emerald-700',
  },
  FOTO_TIDAK_VALID: {
    label: 'Foto Tidak Valid',
    badge: `${BADGE} bg-stone-100 text-stone-700 border-stone-300`,
    bar: 'bg-stone-400',
    text: 'text-stone-500',
  },
};

/**
 * tingkat_keyakinan = seberapa yakin sistem pada jenis lesi teratas.
 * Bukan peluang kanker, jadi labelnya dibuat eksplisit soal "sistem".
 */
export const KEYAKINAN_LABEL: Record<TingkatKeyakinan, string> = {
  tinggi: 'Sistem yakin',
  sedang: 'Sistem cukup yakin',
  rendah: 'Sistem kurang yakin',
};

export const KEYAKINAN_INFO =
  'Seberapa yakin sistem dalam mengenali jenis lesi pada foto. Ini bukan peluang kanker.';

/** Sama dengan CLASS_NAMES_ID di pipeline.py. */
export const NAMA_KELAS: Record<Kelas, string> = {
  akiec: 'Keratosis aktinik / karsinoma intraepitel',
  bcc: 'Karsinoma sel basal',
  bkl: 'Lesi mirip keratosis jinak',
  df: 'Dermatofibroma',
  mel: 'Melanoma',
  nv: 'Nevus melanositik (tahi lalat)',
  vasc: 'Lesi vaskular',
};

/** Kode alasan dari photo_gate.py / triage.py. Kode yang tidak dikenal ditampilkan apa adanya. */
export const ALASAN_TIDAK_VALID: Record<string, string> = {
  blur: 'Foto terlalu buram',
  terlalu_gelap: 'Foto terlalu gelap',
  terlalu_terang: 'Foto terlalu terang',
  resolusi_terlalu_kecil: 'Resolusi terlalu kecil',
  format_tidak_valid: 'Format tidak valid',
  bukan_foto_kulit: 'Bukan foto kulit',
  tidak_terdeteksi_lesi: 'Lesi tidak terlihat',
  kualitas_rendah: 'Kualitas foto kurang',
};
