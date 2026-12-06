import {
  MAKS_PANJANG_JAWABAN,
  POLA_GEJALA_DIINGKARI,
  POLA_KONTRADIKSI,
  POLA_SARAN_DOKTER,
  POLA_TANDA_BAHAYA,
  type StatusDenganHasil,
} from './chat-content.js';

function normalisasi(teks: string): string {
  return teks.toLowerCase().replace(/\s+/g, ' ');
}

export function adaTandaBahaya(pesan: string): boolean {
  const t = normalisasi(pesan).replace(POLA_GEJALA_DIINGKARI, ' ');
  return POLA_TANDA_BAHAYA.some((p) => p.test(t));
}

export function menyarankanDokter(jawaban: string): boolean {
  const t = normalisasi(jawaban);
  return POLA_SARAN_DOKTER.some((p) => p.test(t));
}

export function cariKontradiksi(
  status: StatusDenganHasil,
  jawaban: string,
): string | null {
  const t = normalisasi(jawaban);
  for (const pola of POLA_KONTRADIKSI[status]) {
    const m = pola.exec(t);
    if (m) return m[0];
  }
  return null;
}

export function potong(teks: string, maks = MAKS_PANJANG_JAWABAN): string {
  const t = teks.trim();
  if (t.length <= maks) return t;
  const dipotong = t.slice(0, maks - 1);
  const spasiTerakhir = dipotong.lastIndexOf(' ');
  return `${(spasiTerakhir > maks * 0.6 ? dipotong.slice(0, spasiTerakhir) : dipotong).trimEnd()}…`;
}
