/**
 * Batas jumlah request per alamat IP. Ubah angkanya di sini saja.
 * Lewat batas → HTTP 429 Too Many Requests.
 */
const SATU_MENIT = 60_000;

/** Batas umum untuk semua endpoint yang tidak diatur khusus. */
export const RATE_LIMIT_DEFAULT = { ttl: SATU_MENIT, limit: 60 };

/** /predict berat (5 EfficientNet + CLIP di CPU), jadi dibatasi lebih ketat. */
export const RATE_LIMIT_PREDICT = { ttl: SATU_MENIT, limit: 10 };

/** /chat memakai kuota LLM gratis OpenRouter yang terbatas. */
export const RATE_LIMIT_CHAT = { ttl: SATU_MENIT, limit: 20 };

export const PESAN_RATE_LIMIT =
  'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.';
