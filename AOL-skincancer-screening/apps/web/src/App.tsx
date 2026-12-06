import { useCallback, useEffect, useState } from 'react';
import Hero from './pages/Hero';
import Screening from './pages/Screening';

function scrollToSection(sectionId: string) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(sectionId)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

export default function App() {
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);

  const notifyToast = useCallback((text: string) => setToast({ text, id: Date.now() }), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="app-bg antialiased selection:bg-[#F2E3CA] selection:text-[#121216]">
      <Hero onStart={() => scrollToSection('page-2')} />
      <Screening notifyToast={notifyToast} />

      <div
        id="toastNotice"
        role="status"
        className={`pointer-events-none fixed top-4 inset-x-4 sm:top-auto sm:inset-x-auto sm:bottom-5 sm:left-5 z-50 flex justify-center sm:block transition-all duration-300 ${
          toast ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}
      >
        <div className="px-3.5 py-2.5 rounded-xl bg-[#121216] border border-[#E6C79C]/40 text-white text-sm font-medium shadow-xl flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#F4DAB8]" aria-hidden="true" />
          <span id="toastMessage">{toast?.text ?? ''}</span>
        </div>
      </div>
    </div>
  );
}
