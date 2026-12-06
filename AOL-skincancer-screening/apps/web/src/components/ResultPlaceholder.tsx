import type { CSSProperties } from 'react';
import { STATUS_STYLE } from '../constants/status';
import type { Status } from '../types/api';

const STATUS_MEANING: { status: Status; text: string }[] = [
  { status: 'RISIKO_TINGGI', text: 'Ada ciri lesi yang berisiko. Segera periksa ke dokter kulit.' },
  { status: 'PERLU_PEMERIKSAAN', text: 'Belum bisa dipastikan jinak. Sebaiknya periksa ke dokter kulit.' },
  { status: 'TIDAK_PASTI', text: 'Model masih ragu. Ambil foto yang lebih jelas atau tanya dokter.' },
  { status: 'RISIKO_RENDAH', text: 'Kemungkinan besar jinak. Tetap pantau perubahannya.' },
  { status: 'FOTO_TIDAK_VALID', text: 'Foto belum bisa dinilai, misalnya buram atau terlalu gelap.' },
];

const CORNERS: { pos: string; border: string; dx: string; dy: string }[] = [
  { pos: 'top-0 left-0', border: 'border-t-[5px] border-l-[5px] rounded-tl-2xl', dx: '-22px', dy: '-22px' },
  { pos: 'top-0 right-0', border: 'border-t-[5px] border-r-[5px] rounded-tr-2xl', dx: '22px', dy: '-22px' },
  { pos: 'bottom-0 left-0', border: 'border-b-[5px] border-l-[5px] rounded-bl-2xl', dx: '-22px', dy: '22px' },
  { pos: 'bottom-0 right-0', border: 'border-b-[5px] border-r-[5px] rounded-br-2xl', dx: '22px', dy: '22px' },
];

function ScanningPhoto({ photoUrl }: { photoUrl: string | null }) {
  return (
    <div className="relative w-full max-w-[360px] mx-auto aspect-square rounded-2xl overflow-hidden bg-[#121216]">
      {photoUrl && <img src={photoUrl} alt="" className="absolute inset-0 w-full h-full object-cover opacity-80" />}
      <div className="absolute inset-0 bg-[#121216]/25" />
      <div className="absolute inset-[14%]">
        {CORNERS.map((c) => (
          <span
            key={c.pos}
            className={`scan-corner absolute w-10 h-10 border-[#F4DAB8] ${c.pos} ${c.border}`}
            style={{ '--dx': c.dx, '--dy': c.dy } as CSSProperties}
          />
        ))}
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="scan-line absolute inset-x-0 top-0 h-full"
            style={{
              background:
                'linear-gradient(to bottom, transparent calc(50% - 18px), rgba(244,218,184,0.28) calc(50% - 1px), #F4DAB8 50%, transparent calc(50% + 2px))',
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default function ResultPlaceholder({ loading, photoUrl }: { loading: boolean; photoUrl: string | null }) {
  if (loading) {
    return (
      <div className="result-reveal rounded-2xl border border-[#E6C79C] bg-[#FBF7F0] p-5 sm:p-6 space-y-4" aria-busy="true">
        <ScanningPhoto photoUrl={photoUrl} />
        <div className="text-center">
          <p className="text-lg font-semibold text-[#121216]">Menganalisis foto...</p>
          <p className="mt-1 text-sm text-[#5C574F]">Kualitas foto diperiksa dulu, lalu foto dinilai oleh model AI.</p>
        </div>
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
