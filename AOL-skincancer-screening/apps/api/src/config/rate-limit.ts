const SATU_MENIT = 60_000;

export const RATE_LIMIT_DEFAULT = { ttl: SATU_MENIT, limit: 60 };

export const RATE_LIMIT_PREDICT = { ttl: SATU_MENIT, limit: 10 };

export const RATE_LIMIT_CHAT = { ttl: SATU_MENIT, limit: 20 };

export const PESAN_RATE_LIMIT =
  'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.';
