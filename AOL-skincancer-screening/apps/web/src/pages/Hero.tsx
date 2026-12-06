import type { CSSProperties } from 'react';
import { HeroLogo, Wordmark } from '../components/Logo';

const delay = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

const STEPS = ['Unggah foto lesi', 'Isi data singkat', 'Lihat hasil dan tanya asisten'];

export default function Hero({ onStart }: { onStart: () => void }) {
  return (
    <section
      id="page-1"
      className="page-1-bg relative min-h-dvh w-full snap-start flex flex-col items-center justify-center px-6 pt-10 pb-8 overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] sm:w-[520px] h-[300px] sm:h-[520px] rounded-full bg-gradient-to-tr from-[#F2E3CA]/55 via-white/80 to-transparent blur-3xl"
      />

      <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center max-w-xl">
        <HeroLogo />
        <h1 style={delay(550)} className="hero-in font-extrabold text-5xl sm:text-6xl md:text-7xl tracking-tight leading-none mt-1">
          <Wordmark />
        </h1>
        <p style={delay(650)} className="hero-in mt-3.5 text-base sm:text-lg md:text-xl font-medium text-[#4A463F] tracking-wide">See the sign, Save the life</p>
        <p style={delay(760)} className="hero-in mt-5 text-base sm:text-lg text-[#121216] leading-relaxed text-balance">
          Skrining awal risiko kanker kulit dari foto, dibantu AI. Gratis, tanpa daftar akun.
        </p>

        <ol style={delay(860)} className="hero-in mt-5 flex flex-col sm:flex-row items-center gap-x-5 gap-y-1.5 text-sm text-[#4A463F]">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#121216] text-[#F4DAB8] text-xs font-bold flex items-center justify-center">
                {i + 1}
              </span>
              {s}
            </li>
          ))}
        </ol>

        <button
          type="button"
          onClick={onStart}
          style={delay(960)}
          className="hero-in group mt-8 inline-flex items-center gap-2 h-12 px-7 rounded-full bg-[#121216] hover:bg-[#23232A] text-[#F4DAB8] shadow-[0_10px_24px_-6px_rgba(18,18,22,0.32)] transition-colors duration-200 cursor-pointer"
        >
          <span className="text-base font-semibold tracking-wide">Mulai Skrining</span>
          <span className="text-base leading-none group-hover:translate-y-0.5 transition-transform" aria-hidden="true">
            &darr;
          </span>
        </button>
      </div>

      <p
        className="relative z-10 mt-8 text-xs text-[#5C574F] text-center"
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
      >
        Prototipe AoL Artificial Intelligence, BINUS University · bukan alat diagnosis
      </p>
    </section>
  );
}
