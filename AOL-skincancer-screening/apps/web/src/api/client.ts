import type { ChatRequest, ChatResponse, PredictRequest, PredictResponse, Status } from '../types/api';
import { MOCK_PREDICT, mockChat } from './mock';

const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

/** Default true selama apps/api belum ada. Set VITE_USE_MOCK=false di .env untuk API sungguhan. */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly httpStatus: number | null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function readError(res: Response): Promise<ApiError> {
  if (res.status === 429) {
    return new ApiError('Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.', 429);
  }
  let detail = '';
  try {
    const body: unknown = await res.json();
    if (body && typeof body === 'object') {
      const b = body as { message?: unknown; detail?: unknown };
      const m = b.message ?? b.detail;
      detail = Array.isArray(m) ? m.join(', ') : typeof m === 'string' ? m : '';
    }
  } catch {
    /* body bukan JSON */
  }
  if (res.status === 400) {
    return new ApiError(detail || 'Data yang dikirim tidak valid.', 400);
  }
  return new ApiError(detail || `Server mengembalikan error ${res.status}.`, res.status);
}

/**
 * POST /predict (multipart/form-data).
 * @param mockStatus hanya dipakai di mode mock, untuk memilih contoh hasil.
 */
export async function predict(req: PredictRequest, mockStatus: Status = 'RISIKO_RENDAH'): Promise<PredictResponse> {
  if (USE_MOCK) {
    await wait(900);
    return MOCK_PREDICT[mockStatus];
  }

  const form = new FormData();
  form.append('image', req.image);
  form.append('age', req.age === null ? '' : String(req.age));
  form.append('sex', req.sex);
  form.append('localization', req.localization);

  let res: Response;
  try {
    res = await fetch(`${API_URL}/predict`, { method: 'POST', body: form });
  } catch {
    throw new ApiError('Tidak bisa terhubung ke server. Periksa koneksi lalu coba lagi.', null);
  }
  if (!res.ok) throw await readError(res);
  return (await res.json()) as PredictResponse;
}

/** POST /chat. Riwayat otomatis dipotong ke 10 pesan terakhir sesuai kontrak. */
export async function chat(req: ChatRequest): Promise<ChatResponse> {
  const body: ChatRequest = {
    ...req,
    pesan: req.pesan.slice(0, 500),
    riwayat: req.riwayat.slice(-10).map((p) => ({ ...p, isi: p.isi.slice(0, 1000) })),
  };

  if (USE_MOCK) {
    await wait(600);
    return mockChat(body.hasil_skrining.status);
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Tidak bisa terhubung ke server.', null);
  }
  if (!res.ok) throw await readError(res);
  return (await res.json()) as ChatResponse;
}
