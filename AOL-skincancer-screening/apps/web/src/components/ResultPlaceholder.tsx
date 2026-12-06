import { STATUS_STYLE } from '../constants/status';
import type { Status } from '../types/api';

const STATUS_MEANING: { status: Status; text: string }[] = [
  { status: 'RISIKO_TINGGI', text: 'Ada ciri lesi yang berisiko. Segera periksa ke dokter kulit.' },
  { status: 'PERLU_PEMERIKSAAN', text: 'Belum bisa dipastikan jinak. Sebaiknya periksa ke dokter kulit.' },
  { status: 'TIDAK_PASTI', text: 'Model masih ragu. Ambil foto yang lebih jelas atau tanya dokter.' },
  { status: 'RISIKO_RENDAH', text: 'Kemungkinan besar jinak. Tetap pantau perubahannya.' },
  { status: 'FOTO_TIDAK_VALID', text: 'Foto belum bisa dinilai, misalnya buram atau terlalu gelap.' },
];

export default function ResultPlaceholder({ loading }: { loading: boolean }) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E6C79C] bg-[#FBF7F0] p-5 sm:p-6 space-y-4" aria-busy="true">
        <p className="text-base font-semibold text-[#121216]">Menganalisis foto...</p>
        <div className="flex gap-4 animate-pulse">
          <div className="w-20 h-20 rounded-xl bg-[#121216]/10 flex-shrink-0" />
          <div className="flex-1 space-y-2.5 pt-1">
            <div className="h-5 w-32 rounded-full bg-[#121216]/10" />
            <div className="h-4 w-full rounded bg-[#121216]/10" />
            <div className="h-4 w-3/4 rounded bg-[#121216]/10" />
          </div>
        </div>
        <div className="h-3 rounded-full bg-[#121216]/10 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="hidden @4xl:flex flex-col rounded-2xl border border-dashed border-[#B58143]/45 bg-[#FBF7F0]/70 p-6 xl:p-7">
      <h2 className="text-xl font-extrabold tracking-tight text-[#121216]">Hasilnya muncul di sini</h2>
      <p className="mt-2 text-base text-[#4A463F] leading-relaxed">
        Unggah foto, isi data yang kamu tahu, lalu tekan <span className="font-semibold text-[#121216]">Analisis Sekarang</span>. Setelah
        itu kamu bisa bertanya ke asisten tentang hasilnya.
      </p>

      <h3 className="mt-6 text-sm font-bold text-[#121216]">Arti setiap status</h3>
      <dl className="mt-3 space-y-3">
        {STATUS_MEANING.map(({ status, text }) => (
          <div key={status} className="grid grid-cols-[11.5rem_minmax(0,1fr)] items-baseline gap-3">
            <dt>
              <span className={`${STATUS_STYLE[status].badge} whitespace-nowrap`}>{STATUS_STYLE[status].label}</span>
            </dt>
            <dd className="text-sm text-[#4A463F] leading-relaxed">{text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
