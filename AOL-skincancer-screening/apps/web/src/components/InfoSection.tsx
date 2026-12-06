import type { CSSProperties, ReactNode } from 'react';
import { useReveal } from '../lib/useReveal';

interface Tone {
  skin: string;
  lesion: string;
  dark: string;
  red: string;
}

const TONES: Tone[] = [
  { skin: '#F4DCC8', lesion: '#8A5A3C', dark: '#3B2418', red: '#B5483F' },
  { skin: '#E6BE98', lesion: '#7A4B2E', dark: '#33200F', red: '#A8433A' },
  { skin: '#C68D60', lesion: '#5E3820', dark: '#24150B', red: '#8E3029' },
  { skin: '#9B6541', lesion: '#47291A', dark: '#1A0F08', red: '#6E2620' },
  { skin: '#6E4329', lesion: '#2F1B10', dark: '#120A05', red: '#561D18' },
];

const at = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

const BENIGN = (t: Tone) => <circle cx="34" cy="32" r="9" fill={t.lesion} />;

const SIGNS: { letter: string; title: string; body: string; concern: (t: Tone) => ReactNode }[] = [
  {
    letter: 'A',
    title: 'Asimetris',
    body: 'Kalau lesi dibagi dua, kedua sisinya tidak sama bentuknya.',
    concern: (t) => <path className="ab-pop" d="M84 22c9-4 18 1 17 9-1 6 6 9 1 14-5 4-14 1-19-2-7-4-9-17 1-21z" fill={t.lesion} />,
  },
  {
    letter: 'B',
    title: 'Batas tepi tidak rata',
    body: 'Tepinya bergerigi, berlekuk, atau kabur, tidak membentuk garis yang jelas.',
    concern: (t) => (
      <path
        className="ab-pop"
        d="M92 20l3 5 5-3 0 6 6 1-3 5 4 4-6 2 1 6-6-2-3 5-3-5-6 2 1-6-6-2 4-4-3-5 6-1 0-6 5 3z"
        fill={t.lesion}
      />
    ),
  },
  {
    letter: 'C',
    title: 'Warna tidak seragam',
    body: 'Ada campuran beberapa warna, misalnya cokelat muda, cokelat tua, hitam, atau kemerahan.',
    concern: (t) => (
      <g>
        <ellipse className="ab-pop" cx="92" cy="32" rx="13" ry="11" fill={t.lesion} />
        <ellipse className="ab-fade" style={at(750)} cx="87" cy="29" rx="6" ry="5" fill={t.dark} />
        <ellipse className="ab-fade" style={at(1100)} cx="98" cy="36" rx="5" ry="4" fill={t.red} />
      </g>
    ),
  },
  {
    letter: 'D',
    title: 'Diameter lebih dari 6 mm',
    body: 'Lesinya lebih lebar dari sekitar 6 mm, kira-kira seukuran penghapus di ujung pensil.',
    concern: (t) => (
      <g>
        <circle className="ab-pop" cx="92" cy="30" r="15" fill={t.lesion} />
        <line className="ab-draw" style={at(750)} pathLength={1} x1="77" y1="52" x2="107" y2="52" stroke="#121216" strokeWidth="1.5" />
        <line className="ab-fade" style={at(650)} x1="77" y1="49" x2="77" y2="55" stroke="#121216" strokeWidth="1.5" />
        <line className="ab-fade" style={at(1450)} x1="107" y1="49" x2="107" y2="55" stroke="#121216" strokeWidth="1.5" />
      </g>
    ),
  },
  {
    letter: 'E',
    title: 'Berubah dari waktu ke waktu',
    body: 'Ukuran, bentuk, atau warnanya berubah dalam beberapa minggu atau bulan.',
    concern: (t) => (
      <g>
        <circle className="ab-fade" style={at(300)} cx="76" cy="32" r="6" fill={t.lesion} opacity="0.75" />
        <path className="ab-fade" style={at(650)} d="M85 32h6m-3-3 3 3-3 3" stroke="#121216" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path className="ab-grow" style={at(900)} d="M102 20c8 0 12 6 10 13-2 6-9 10-15 7-6-3-7-10-4-15 2-3 5-5 9-5z" fill={t.lesion} />
      </g>
    ),
  },
];

function SignIllustration({ tone, concern }: { tone: Tone; concern: ReactNode }) {
  return (
    <svg viewBox="0 0 124 64" className="w-[124px] h-16 sm:w-[155px] sm:h-20 flex-shrink-0 rounded-xl" aria-hidden="true">
      <rect width="124" height="64" rx="12" fill={tone.skin} />
      {BENIGN(tone)}
      {concern}
    </svg>
  );
}

const RED_FLAGS = [
  'Lesi berubah bentuk, ukuran, atau warna.',
  'Lesi berdarah.',
  'Luka di kulit tidak sembuh dalam 2–4 minggu.',
  'Hasil skrining di sini “Prioritas Tinggi” atau “Perlu Pemeriksaan”.',
];

const LIMITS = [
  'Model dilatih dengan dataset HAM10000, berisi sekitar 10.000 foto dari 7 jenis lesi kulit.',
  'Sebagian besar foto di dataset itu berasal dari orang berkulit terang. Ketepatan model pada kulit sawo matang dan gelap belum diuji.',
  'Foto latihnya diambil dengan dermatoskop (kaca pembesar khusus dokter kulit). Ketepatan pada foto kamera HP belum diukur.',
  'Hasilnya skrining awal untuk membantu memutuskan perlu ke dokter atau tidak, bukan diagnosis.',
];

export default function InfoSection({ versiModel }: { versiModel: string | null }) {
  const [leftRef, leftVisible] = useReveal<HTMLDivElement>();
  const [rightRef, rightVisible] = useReveal<HTMLDivElement>();

  return (
    <section id="page-3" aria-labelledby="infoHeading" className="snap-start bg-white border-t border-[#121216]/10">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-14 sm:py-20 grid gap-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
        <div ref={leftRef} className={`reveal ${leftVisible ? 'is-visible' : ''}`}>
          <h2 id="infoHeading" className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#121216] text-balance">
            Kenali tanda lesi yang perlu diperiksa
          </h2>
          <p className="mt-3 text-lg text-[#4A463F] leading-relaxed max-w-[56ch]">
            Dokter kulit memakai aturan ABCDE untuk menilai tahi lalat atau bercak. Pada gambar, bentuk di kiri umumnya biasa, bentuk di
            kanan perlu diperiksa.
          </p>

          <ol className={`${leftVisible ? 'abcde-live' : ''} mt-7 divide-y divide-[#121216]/10 border-y border-[#121216]/10`}>
            {SIGNS.map((s, i) => (
              <li key={s.letter} style={{ '--row': i } as CSSProperties} className="py-4 flex items-center gap-4 sm:gap-5">
                <SignIllustration tone={TONES[i]} concern={s.concern(TONES[i])} />
                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-[#121216]">
                    <span className="text-[#8A5F2B] mr-1.5">{s.letter}</span>
                    {s.title}
                  </h3>
                  <p className="mt-0.5 text-base text-[#4A463F] leading-relaxed">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <p className="mt-5 text-base text-[#4A463F] leading-relaxed max-w-[60ch]">
            <span className="font-semibold text-[#121216]">Pada kulit sawo matang dan gelap,</span> periksa juga telapak tangan, telapak kaki,
            dan bagian bawah kuku. Lesi di area ini lebih sering terlambat disadari.
          </p>
        </div>

        <div ref={rightRef} className={`reveal ${rightVisible ? 'is-visible' : ''} space-y-10`} style={{ transitionDelay: '120ms' }}>
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 sm:p-6">
            <h2 className="text-xl font-extrabold text-rose-900">Langsung ke dokter kulit jika</h2>
            <ul className="mt-3 space-y-2">
              {RED_FLAGS.map((f) => (
                <li key={f} className="flex gap-2.5 text-base text-rose-950 leading-relaxed">
                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-rose-600 flex-shrink-0" aria-hidden="true" />
                  {f}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-base text-rose-900">
              Cari dokter spesialis dermatologi, venereologi, dan estetika (Sp.DVE) di rumah sakit atau klinik terdekat.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-extrabold text-[#121216]">Yang perlu kamu tahu tentang model ini</h2>
            <ul className="mt-3 space-y-2.5">
              {LIMITS.map((l) => (
                <li key={l} className="flex gap-2.5 text-base text-[#4A463F] leading-relaxed">
                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#B58143] flex-shrink-0" aria-hidden="true" />
                  {l}
                </li>
              ))}
            </ul>
            {versiModel && <p className="mt-3 text-sm text-[#5C574F]">Versi model: {versiModel}</p>}
          </div>
        </div>
      </div>

      <footer className="border-t border-[#121216]/10 bg-[#FBF7F0]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-6 text-sm text-[#5C574F] leading-relaxed space-y-1">
          <p>
            <span className="font-semibold text-[#121216]">SkinSight</span> adalah prototipe AoL mata kuliah Artificial Intelligence, BINUS
            University. Bukan alat diagnosis; selalu konfirmasi ke dokter.
          </p>
          <p>Data latih: HAM10000 (Tschandl, Rosendahl &amp; Kittler, 2018), lisensi CC BY-NC 4.0.</p>
        </div>
      </footer>
    </section>
  );
}
