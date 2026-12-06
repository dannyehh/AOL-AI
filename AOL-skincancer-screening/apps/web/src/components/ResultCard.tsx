import { ALASAN_TIDAK_VALID, KEYAKINAN_INFO, KEYAKINAN_LABEL, NAMA_KELAS, SKOR_INFO, STATUS_STYLE } from '../constants/status';
import type { CSSProperties } from 'react';
import { KELAS, type PredictResponse } from '../types/api';

const step = (i: number) => ({ '--i': i }) as CSSProperties;

interface Props {
  result: PredictResponse;
  profil: string;
  photoUrl: string | null;
  isSample: boolean;
  onRetake: () => void;
  onUploadOther: () => void;
}

const pct = (p: number) => `${Math.round(p * 100)}%`;

function buildSummaryText(result: PredictResponse, profil: string): string {
  const style = STATUS_STYLE[result.status];
  const waktu = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
  const baris = [
    'Ringkasan Skrining SkinSight',
    `Waktu: ${waktu}`,
    '',
    `Status: ${style.label}`,
    `Saran: ${result.saran}`,
  ];
  if (result.status !== 'FOTO_TIDAK_VALID') {
    if (result.nama_kelas) baris.push(`Paling mirip dengan: ${result.nama_kelas}`);
    if (result.risiko_ganas !== null) baris.push(`Kemiripan dengan lesi ganas: ${pct(result.risiko_ganas)} (${SKOR_INFO})`);
    if (result.tingkat_keyakinan) baris.push(`Keyakinan sistem: ${KEYAKINAN_LABEL[result.tingkat_keyakinan]}`);
  }
  baris.push(`Data yang diisi: ${profil}`, `Versi model: ${result.versi_model}`, '', result.disclaimer);
  return baris.join('\n');
}

function downloadSummary(result: PredictResponse, profil: string) {
  const blob = new Blob([buildSummaryText(result, profil)], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ringkasan-skrining-skinsight-${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

const actionBtn =
  'min-h-11 px-4 rounded-xl text-base font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58143]';

export default function ResultCard({ result, profil, photoUrl, isSample, onRetake, onUploadOther }: Props) {
  const style = STATUS_STYLE[result.status];
  const invalid = result.status === 'FOTO_TIDAK_VALID';
  const risk = result.risiko_ganas ?? 0;

  const probs = KELAS.filter((k) => result.probabilitas[k] !== undefined)
    .map((k) => ({ kelas: k, p: result.probabilitas[k] ?? 0 }))
    .sort((a, b) => b.p - a.p);

  const alasan = result.alasan_tidak_valid
    ? (ALASAN_TIDAK_VALID[result.alasan_tidak_valid] ?? result.alasan_tidak_valid)
    : null;

  return (
    <div
      id="inlineResultCard"
      className="result-reveal scroll-mb-28 lg:scroll-mb-0 rounded-2xl bg-[#FBF7F0] border border-[#E6C79C] p-5 sm:p-6 space-y-4 flex-shrink-0"
    >
      {isSample && (
        <p style={step(0)} className="seq rounded-xl bg-[#F2E3CA] text-[#121216] text-base font-semibold px-4 py-2.5">
          Ini hasil untuk foto contoh, bukan fotomu.
        </p>
      )}

      <div style={step(0)} className="seq flex items-start gap-3.5">
        {photoUrl && (
          <img
            src={photoUrl}
            alt="Foto yang dianalisis"
            className="w-20 h-20 sm:w-28 sm:h-28 rounded-xl object-cover border border-[#121216]/15 flex-shrink-0 bg-white"
          />
        )}
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span id="resultStatusBadge" className={`${style.badge} whitespace-nowrap`}>
              {style.label}
            </span>
            {result.tingkat_keyakinan && (
              <span className="text-sm font-medium text-[#5C574F]">
                {KEYAKINAN_LABEL[result.tingkat_keyakinan]} mengenali jenis lesi ini
              </span>
            )}
          </div>
          <p id="resultSaran" className="text-lg sm:text-xl font-semibold text-[#121216] leading-snug text-pretty">
            {result.saran}
          </p>
        </div>
      </div>

      {invalid ? (
        <div style={step(1)} className="seq space-y-3">
          {alasan && (
            <p className="text-base text-[#121216]">
              <span className="font-semibold">Alasan:</span> {alasan}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onRetake} className={`${actionBtn} bg-[#121216] hover:bg-[#23232A] text-[#F4DAB8]`}>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              Ambil ulang foto
            </button>
            <button
              type="button"
              onClick={onUploadOther}
              className={`${actionBtn} bg-white hover:bg-[#F2E3CA] text-[#121216] border border-[#121216]/15`}
            >
              Unggah foto lain
            </button>
          </div>
        </div>
      ) : (
        <>
          {result.risiko_ganas !== null && (
            <div style={step(1)} className="seq space-y-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-base font-semibold text-[#121216]">Kemiripan dengan lesi ganas</span>
                <span id="statSkor" className={`text-2xl font-extrabold tabular-nums ${style.text}`}>
                  {pct(risk)}
                </span>
              </div>
              <div
                className="h-3 rounded-full bg-[#121216]/10 overflow-hidden"
                role="img"
                aria-label={`Kemiripan dengan lesi ganas ${pct(risk)}`}
              >
                <div id="resultRiskBar" className={`bar-fill h-full rounded-full ${style.bar}`} style={{ width: pct(risk) }} />
              </div>
              <p className="text-sm text-[#5C574F]">{SKOR_INFO}</p>
            </div>
          )}

          <dl style={step(3)} className="seq grid grid-cols-1 min-[400px]:grid-cols-2 gap-x-6 gap-y-2.5 border-t border-[#121216]/10 pt-3">
            <div>
              <dt className="text-sm font-medium text-[#5C574F]">Paling mirip dengan</dt>
              <dd id="statIndikasi" className="text-base font-bold text-[#121216] leading-snug break-words mt-0.5">
                {result.nama_kelas ?? '-'}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-[#5C574F]">Data yang kamu isi</dt>
              <dd id="statProfil" className="text-base font-bold text-[#121216] leading-snug break-words mt-0.5">
                {profil}
              </dd>
            </div>
          </dl>

          {probs.length > 0 && (
            <details style={step(4)} className="seq group text-base text-[#5C574F]">
              <summary className="cursor-pointer font-semibold hover:text-[#121216] list-none min-h-10 inline-flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5 transition-transform group-open:rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="9 6 15 12 9 18" />
                </svg>
                <span className="group-open:hidden">Lihat skor untuk 7 jenis lesi</span>
                <span className="hidden group-open:inline">Sembunyikan skor</span>
              </summary>
              <ul className="mt-1.5 space-y-1">
                {probs.map(({ kelas, p }) => (
                  <li key={kelas} className="flex justify-between gap-2">
                    <span className="truncate">{NAMA_KELAS[kelas]}</span>
                    <span className="tabular-nums">{(p * 100).toFixed(1).replace('.', ',')}%</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-sm">{KEYAKINAN_INFO}</p>
            </details>
          )}

          <button
            type="button"
            onClick={() => downloadSummary(result, profil)}
            style={step(5)}
            className={`seq ${actionBtn} w-full sm:w-auto bg-white hover:bg-[#F2E3CA] text-[#121216] border border-[#121216]/15`}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Unduh ringkasan untuk dokter
          </button>
        </>
      )}

      <p style={step(6)} className="seq text-sm text-[#5C574F] leading-snug border-t border-[#121216]/10 pt-3">{result.disclaimer}</p>
    </div>
  );
}
