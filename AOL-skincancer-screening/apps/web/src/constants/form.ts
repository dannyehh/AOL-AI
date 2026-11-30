import type { Localization, Sex } from '../types/api';

// Nilai yang dikirim harus sama persis dengan metadata_features.json
// (tabel "Form metadata di website" di docs/architecture.md).

export const SEX_OPTIONS: { value: Sex; label: string }[] = [
  { value: 'male', label: 'Laki-laki' },
  { value: 'female', label: 'Perempuan' },
  { value: 'unknown', label: 'Tidak disebut' },
];

export const LOCATION_GROUPS: {
  group: string;
  options: { value: Localization; label: string }[];
}[] = [
  {
    group: 'Kepala',
    options: [
      { value: 'scalp', label: 'Kulit kepala' },
      { value: 'face', label: 'Wajah' },
      { value: 'ear', label: 'Telinga' },
      { value: 'neck', label: 'Leher' },
    ],
  },
  {
    group: 'Badan',
    options: [
      { value: 'chest', label: 'Dada' },
      { value: 'abdomen', label: 'Perut' },
      { value: 'back', label: 'Punggung' },
      { value: 'trunk', label: 'Badan (lainnya)' },
      { value: 'genital', label: 'Area kelamin' },
    ],
  },
  {
    group: 'Anggota gerak',
    options: [
      { value: 'upper extremity', label: 'Lengan' },
      { value: 'hand', label: 'Tangan (selain telapak)' },
      { value: 'lower extremity', label: 'Tungkai (paha/betis)' },
      { value: 'foot', label: 'Kaki (selain telapak)' },
      { value: 'acral', label: 'Telapak tangan/kaki' },
    ],
  },
];

export const LOCATION_LABEL: Record<Localization, string> = Object.fromEntries([
  ['unknown', 'Tidak tahu'],
  ...LOCATION_GROUPS.flatMap((g) => g.options.map((o) => [o.value, o.label])),
]) as Record<Localization, string>;

export const AGE_MIN = 0;
export const AGE_MAX = 100;

/** Batas di sisi browser saja. Validasi sebenarnya tetap di apps/api. */
export const MAX_FILE_MB = 10;
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png'];

export function parseAge(raw: string): { age: number | null; error: string | null } {
  const t = raw.trim();
  if (t === '') return { age: null, error: null };
  const n = Number(t);
  if (!Number.isInteger(n) || n < AGE_MIN || n > AGE_MAX) {
    return { age: null, error: `Umur harus angka ${AGE_MIN}–${AGE_MAX}, atau kosongkan.` };
  }
  return { age: n, error: null };
}
