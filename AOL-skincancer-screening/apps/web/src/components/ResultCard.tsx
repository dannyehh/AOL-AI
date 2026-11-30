import { ALASAN_TIDAK_VALID, KEYAKINAN_INFO, KEYAKINAN_LABEL, NAMA_KELAS, STATUS_STYLE } from '../constants/status';
import { KELAS, type PredictResponse } from '../types/api';

interface Props {
  result: PredictResponse;
  /** mis. "35 th · Wajah" */
  profil: string;
}

const pct = (p: number) => `${Math.round(p * 100)}%`;

/** #inlineResultCard dari HTML asli, diisi dari JSON /predict. */
export default function ResultCard({ result, profil }: Props) {
  const style = STATUS_STYLE[result.status];
  const invalid = result.status === 'FOTO_TIDAK_VALID';
  const risk = result.risiko_ganas ?? 0;

  const probs = KELAS.filter((k) => result.probabilitas[k] !== undefined)
    .map((k) => ({ kelas: k, p: result.probabilitas[k] ?? 0 }))
    .sort((a, b) => b.p - a.p);

  return (
    // scroll-mb: di HP, scroll otomatis berhenti di atas panel chat yang ciut (84 px)
    <div id="inlineResultCard" className="result-reveal scroll-mb-28 lg:scroll-mb-0 rounded-2xl bg-[#FBF7F0] border border-[#E6C79C] p-3 space-y-2 flex-shrink-0">
      {/* Top Row: Status Badge + tingkat keyakinan */}
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0">
        <span id="resultStatusBadge" className={`${style.badge} whitespace-nowrap`}>
          {style.label}
        </span>
        {result.tingkat_keyakinan && (
          <span className="text-[10px] font-semibold text-[#5C574F] cursor-help" title={KEYAKINAN_INFO}>
            {KEYAKINAN_LABEL[result.tingkat_keyakinan]} mengenali lesi ini
          </span>
        )}
      </div>

      {/* Indikator risiko ganas: bar warna status + angka persen tepat di sebelahnya */}
      {!invalid && result.risiko_ganas !== null && (
        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-semibold text-[#5C574F] flex-shrink-0">Risiko ganas</span>
          <div className="flex-1 h-2.5 rounded-full bg-[#121216]/10 overflow-hidden">
            <div
              id="resultRiskBar"
              className={`h-full rounded-full ${style.bar} transition-all duration-500`}
              style={{ width: pct(risk) }}
            />
          </div>
          <span id="statSkor" className={`text-sm font-extrabold tabular-nums flex-shrink-0 ${style.text}`}>
            {pct(risk)}
          </span>
        </div>
      )}

      {/* Stat Boxes */}
      <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-2">
        <div className="rounded-xl bg-white border border-[#121216]/10 px-2.5 py-1.5">
          <p className="text-[10px] font-medium text-[#6C665C]">{invalid ? 'Alasan' : 'Indikasi'}</p>
          <p id="statIndikasi" className="text-xs font-bold text-[#121216] leading-snug break-words mt-0.5">
            {invalid
              ? (result.alasan_tidak_valid && (ALASAN_TIDAK_VALID[result.alasan_tidak_valid] ?? result.alasan_tidak_valid)) || '-'
              : result.nama_kelas ?? '-'}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-[#121216]/10 px-2.5 py-1.5">
          <p className="text-[10px] font-medium text-[#6C665C]">Profil</p>
          <p id="statProfil" className="text-xs font-bold text-[#121216] leading-snug break-words mt-0.5">
            {profil}
          </p>
        </div>
      </div>

      {/* Saran template dari /predict (selalu tampil) */}
      <p className="text-[11px] text-[#121216] leading-snug">{result.saran}</p>

      {!invalid && probs.length > 0 && (
        <details className="group text-[10px] text-[#5C574F]">
          <summary className="cursor-pointer font-semibold hover:text-[#121216] list-none">
            <span className="group-open:hidden">Lihat detail probabilitas</span>
            <span className="hidden group-open:inline">Sembunyikan detail</span>
          </summary>
          <ul className="mt-1.5 space-y-0.5">
            {probs.map(({ kelas, p }) => (
              <li key={kelas} className="flex justify-between gap-2">
                <span className="truncate">{NAMA_KELAS[kelas]}</span>
                <span className="tabular-nums">{(p * 100).toFixed(1).replace('.', ',')}%</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {/* Concise Disclaimer Note */}
      <p className="text-[10px] text-[#5C574F] leading-tight">{result.disclaimer}</p>
    </div>
  );
}
