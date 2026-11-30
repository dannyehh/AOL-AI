// Tipe kontrak API. Sumber kebenaran: docs/architecture.md bagian "Kontrak API".
// Kalau kontrak berubah, ubah dokumen itu dulu, baru file ini.

export const KELAS = ['akiec', 'bcc', 'bkl', 'df', 'mel', 'nv', 'vasc'] as const;
export type Kelas = (typeof KELAS)[number];

export type Status =
  | 'FOTO_TIDAK_VALID'
  | 'RISIKO_TINGGI'
  | 'PERLU_PEMERIKSAAN'
  | 'TIDAK_PASTI'
  | 'RISIKO_RENDAH';

export type Sex = 'male' | 'female' | 'unknown';

export type Localization =
  | 'scalp'
  | 'face'
  | 'ear'
  | 'neck'
  | 'chest'
  | 'abdomen'
  | 'back'
  | 'trunk'
  | 'genital'
  | 'upper extremity'
  | 'hand'
  | 'lower extremity'
  | 'foot'
  | 'acral'
  | 'unknown';

export type TingkatKeyakinan = 'tinggi' | 'sedang' | 'rendah';

export interface PredictRequest {
  image: File;
  /** null = tidak diisi, dikirim kosong */
  age: number | null;
  sex: Sex;
  localization: Localization;
}

export interface PredictResponse {
  status: Status;
  kelas_teratas: Kelas | null;
  nama_kelas: string | null;
  kategori: 'ganas' | 'jinak' | null;
  /** 7 probabilitas terkalibrasi; objek kosong kalau foto tidak valid */
  probabilitas: Partial<Record<Kelas, number>>;
  risiko_ganas: number | null;
  tingkat_keyakinan: TingkatKeyakinan | null;
  saran: string;
  alasan_tidak_valid: string | null;
  disclaimer: string;
  versi_model: string;
}

export type Peran = 'pengguna' | 'asisten';

export interface PesanChat {
  peran: Peran;
  isi: string;
}

export interface ChatRequest {
  hasil_skrining: PredictResponse;
  /** 1–500 karakter */
  pesan: string;
  /** maksimal 10 pesan terakhir */
  riwayat: PesanChat[];
}

export type AlasanTemplate =
  | 'foto_tidak_valid'
  | 'timeout'
  | 'llm_gagal'
  | 'kuota_habis'
  | 'kontradiksi';

export interface ChatResponse {
  jawaban: string;
  sumber: 'llm' | 'template';
  alasan_template: AlasanTemplate | null;
  disclaimer: string;
}
