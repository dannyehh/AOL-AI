import { KEYAKINAN_LABEL, STATUS_STYLE } from '../constants/status';
import type { PredictResponse } from '../types/api';

// Jawaban edukasi umum (rule-based, tanpa LLM), turunan buildConciseReply() di HTML asli.
// Dipakai SEBELUM ada hasil skrining, karena kontrak /chat mewajibkan hasil_skrining.
// Skor piksel palsu dari versi HTML sudah dibuang.
// Format: **tebal** dirender tebal oleh ChatPanel (tanpa innerHTML).

export function buildConciseReply(question: string, hasFoto: boolean): string {
  const q = question.toLowerCase();

  if (q.includes('abcde') || q.includes('ciri')) {
    return 'Metode **ABCDE** menilai tanda lesi mencurigakan: **A**simetris bentuknya, **B**atas tepi tidak rata, **C**olor/warna tidak seragam, **D**iameter > 6 mm, dan **E**volusi perubahan ukuran atau warna. Periksa apakah lesi kulitmu menunjukkan salah satu tanda tersebut.';
  }

  if (q.includes('foto') || q.includes('tips') || q.includes('jelas') || q.includes('gambar')) {
    return `Ambil foto close-up berjarak 10–15 cm di tempat terang tanpa lampu kilat langsung agar tidak memantul, lalu pastikan kamera fokus tajam tepat pada lesi. ${
      hasFoto ? 'Foto kamu sudah terpasang dan siap dianalisis.' : 'Kamu bisa langsung klik ikon Upload, Kamera, atau **Contoh** di panel kiri.'
    }`;
  }

  if (q.includes('dokter') || q.includes('kapan') || q.includes('periksa')) {
    return 'Segera periksakan ke dokter spesialis kulit (Sp.DVE/Sp.KK) jika lesi berubah bentuk, warna, berdarah, atau tidak sembuh dalam 2–4 minggu. Hasil SkinSight bersifat skrining awal dan tidak menggantikan diagnosis dokter.';
  }

  if (q.includes('hasil') || q.includes('skor') || q.includes('analisis') || q.includes('indikasi')) {
    return 'Belum ada hasil analisis yang dijalankan. Silakan upload foto (atau klik **Contoh**), isi data di panel kiri, lalu tekan **Analyzed Now**.';
  }

  return `Saya siap membantu menjelaskan ciri ABCDE, tips foto lesi yang jelas, maupun arti hasil skriningmu. ${
    hasFoto ? 'Tekan **Analyzed Now** di sebelah kiri untuk melihat evaluasi awal.' : 'Mulai dengan mengunggah foto di panel kiri.'
  }`;
}

/** Pesan ringkasan otomatis setelah hasil keluar (dibuat dari JSON /predict, bukan LLM). */
export function buildSummaryMessage(res: PredictResponse, profil: string): string {
  const label = STATUS_STYLE[res.status].label;
  if (res.status === 'FOTO_TIDAK_VALID') {
    return `Foto belum bisa dinilai (**${label}**). ${res.saran} Setelah foto baru dianalisis, kamu bisa bertanya di sini.`;
  }
  const keyakinan = res.tingkat_keyakinan
    ? ` (${KEYAKINAN_LABEL[res.tingkat_keyakinan].toLowerCase()} mengenali jenis lesinya)`
    : '';
  return `Ringkasan skrining (${profil}): status **${label}**. Jenis lesi paling mirip **${res.nama_kelas ?? '-'}**${keyakinan}. ${res.saran} Silakan tanya jika ingin penjelasan lanjutan.`;
}
