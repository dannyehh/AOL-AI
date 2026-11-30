import { useEffect, useState } from 'react';

/** true kalau media query cocok; ikut berubah saat jendela di-resize / HP diputar. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

/** Batas layout: >= 1024 px chatbot di samping, di bawahnya jadi panel bawah yang bisa ditarik. */
export const DESKTOP_QUERY = '(min-width: 1024px)';
