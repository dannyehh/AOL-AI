import { HeroLogo, Wordmark } from '../components/Logo';

/** PAGE 1 (#page-1, 100vh): logo & slogan. */
export default function Hero({ onStart }: { onStart: () => void }) {
  return (
    <section
      id="page-1"
      className="page-1-bg relative h-dvh min-h-[480px] w-full snap-start flex flex-col items-center justify-center px-6 select-none overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] sm:w-[520px] h-[300px] sm:h-[520px] rounded-full bg-gradient-to-tr from-[#F2E3CA]/55 via-white/80 to-transparent blur-3xl"
      />

      <div className="relative z-10 flex flex-col items-center text-center">
        <HeroLogo />
        <h1 className="font-extrabold text-5xl sm:text-6xl md:text-7xl tracking-tight leading-none mt-1">
          <Wordmark />
        </h1>
        <p className="mt-3.5 text-base sm:text-lg md:text-xl font-medium text-[#4A463F] tracking-wide">See the sign, Save the life</p>
      </div>

      <button
        type="button"
        onClick={onStart}
        aria-label="Mulai Skrining"
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        className="group absolute bottom-8 left-1/2 -translate-x-1/2 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/85 hover:bg-[#121216] text-[#121216] hover:text-[#F4DAB8] border border-[#121216]/15 hover:border-[#121216] shadow-[0_8px_24px_-6px_rgba(18,18,22,0.12)] backdrop-blur-md transition-all duration-200 cursor-pointer"
      >
        <span className="text-xs sm:text-sm font-semibold tracking-wide">Mulai Skrining</span>
        <span className="text-sm leading-none group-hover:translate-y-0.5 transition-transform">&darr;</span>
      </button>
    </section>
  );
}
