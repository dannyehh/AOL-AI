import { Injectable, Logger } from '@nestjs/common';
import type { PredictResponse } from '../predict/predict.schema.js';
import {
  buatSystemPrompt,
  DISCLAIMER,
  KALIMAT_TANDA_BAHAYA,
  MAKS_PANJANG_JAWABAN,
  MAKS_RIWAYAT,
  templateCadangan,
  templateFotoTidakValid,
} from './chat-content.js';
import type { AlasanTemplate, ChatRequest, ChatResponse } from './chat.schema.js';
import { OpenRouterClient, type PesanLlm } from './openrouter.client.js';
import { adaTandaBahaya, cariKontradiksi, menyarankanDokter, potong } from './safety.js';

/**
 * Alur /chat (docs/architecture.md, "Perilaku di apps/api"):
 *  1. FOTO_TIDAK_VALID → template, LLM tidak dipanggil.
 *  2. Susun system prompt (berisi hasil skrining) + riwayat (10 terakhir) + pesan → LLM.
 *  3. LLM gagal / timeout / kuota habis → template.
 *  4. Jawaban bertentangan dengan status → template ("kontradiksi").
 *  5. Pesan menyebut tanda bahaya tapi jawaban tidak menyarankan dokter → tambah kalimat template.
 *  6. Potong ke batas panjang. Tidak ada percakapan yang disimpan di server.
 */
@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(private readonly llm: OpenRouterClient) {}

  async jawab(req: ChatRequest): Promise<ChatResponse> {
    const status = req.hasil_skrining.status;

    if (status === 'FOTO_TIDAK_VALID') {
      return this.selesai(
        req,
        templateFotoTidakValid(req.hasil_skrining.alasan_tidak_valid),
        'foto_tidak_valid',
      );
    }

    const hasil = await this.llm.tanya(this.susunPesan(req));
    if (!hasil.ok) {
      return this.selesai(req, templateCadangan(status, hasil.alasan), hasil.alasan);
    }

    const kontradiksi = cariKontradiksi(status, hasil.teks);
    if (kontradiksi) {
      // Isi jawaban tidak dicatat, hanya frasa pemicunya.
      this.logger.warn(`Jawaban LLM diganti template: kontradiksi "${kontradiksi}" (status ${status})`);
      return this.selesai(req, templateCadangan(status, 'kontradiksi'), 'kontradiksi');
    }

    return this.selesai(req, hasil.teks, null);
  }

  private selesai(
    req: ChatRequest,
    teks: string,
    alasan: AlasanTemplate | null,
  ): ChatResponse {
    const perluTambahan =
      alasan !== 'foto_tidak_valid' && adaTandaBahaya(req.pesan) && !menyarankanDokter(teks);

    const jawaban = perluTambahan
      ? `${potong(teks, MAKS_PANJANG_JAWABAN - KALIMAT_TANDA_BAHAYA.length - 1)} ${KALIMAT_TANDA_BAHAYA}`
      : potong(teks);

    const sumber = alasan === null ? 'llm' : 'template';
    // Log tanpa data pribadi dan tanpa isi percakapan.
    this.logger.log(
      `chat: status=${req.hasil_skrining.status} sumber=${sumber} alasan=${alasan ?? '-'} tambah_kalimat_bahaya=${perluTambahan} versi_model=${req.hasil_skrining.versi_model}`,
    );

    return { jawaban, sumber, alasan_template: alasan, disclaimer: DISCLAIMER };
  }

  private susunPesan(req: ChatRequest): PesanLlm[] {
    return [
      {
        role: 'system',
        content: buatSystemPrompt(JSON.stringify(ringkasUntukLlm(req.hasil_skrining), null, 2)),
      },
      ...req.riwayat.slice(-MAKS_RIWAYAT).map(
        (r): PesanLlm => ({
          role: r.peran === 'pengguna' ? 'user' : 'assistant',
          content: r.isi,
        }),
      ),
      { role: 'user', content: req.pesan },
    ];
  }
}

/**
 * Hanya bagian hasil skrining yang perlu untuk menjelaskan.
 * validasi_metadata TIDAK dikirim karena bisa memuat umur/jenis kelamin/lokasi pengguna
 * (metadata tidak boleh dikirim ke LLM).
 */
function ringkasUntukLlm(h: PredictResponse) {
  return {
    status: h.status,
    kelas_teratas: h.kelas_teratas,
    nama_kelas: h.nama_kelas,
    kategori: h.kategori,
    risiko_ganas: h.risiko_ganas,
    tingkat_keyakinan: h.tingkat_keyakinan,
    saran: h.saran,
    top_3_kelas: h.top_3_kelas,
  };
}
