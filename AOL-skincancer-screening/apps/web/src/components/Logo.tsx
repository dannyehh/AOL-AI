import type { CSSProperties } from 'react';

export function HeroLogo() {
  return (
    <svg
      className="w-44 sm:w-56 md:w-60 h-auto overflow-visible"
      viewBox="0 0 320 155"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Logo SkinSight"
    >
      <defs>
        <radialGradient id="blackRibbonGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#E6C79C" stopOpacity="0.55" />
          <stop offset="55%" stopColor="#F2E3CA" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#F2E3CA" stopOpacity="0" />
        </radialGradient>
        <filter id="ribbonShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="-1.5" dy="3" stdDeviation="3.5" floodColor="#121216" floodOpacity="0.22" />
        </filter>
      </defs>

      <ellipse className="ribbon-halo" cx="160" cy="78" rx="68" ry="66" fill="url(#blackRibbonGlow)" />

      <path className="vf-corner" style={{ '--dx': '-18px', '--dy': '-14px' } as CSSProperties} d="M96 42 V27 C96 20.3726 101.373 15 108 15 H123" stroke="#121216" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      <path className="vf-corner" style={{ '--dx': '18px', '--dy': '-14px' } as CSSProperties} d="M197 15 H212 C218.627 15 224 20.3726 224 27 V42" stroke="#121216" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      <path className="vf-corner" style={{ '--dx': '-18px', '--dy': '14px' } as CSSProperties} d="M96 113 V128 C96 134.627 101.373 140 108 140 H123" stroke="#121216" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      <path className="vf-corner" style={{ '--dx': '18px', '--dy': '14px' } as CSSProperties} d="M197 140 H212 C218.627 140 224 134.627 224 128 V113" stroke="#121216" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />

      <g className="ribbon-in">
      <path
        d="M148 73 C139 60 137 44 144 33 C150 24 164 22 174 28 C166 28 157 33 154 42 C151 51 155 61 163 71 L191 119 L178 130 L148 73 Z"
        fill="#0E0E12"
        stroke="#E6C79C"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        filter="url(#ribbonShadow)"
        d="M174 28 C184 34 186 51 177 66 L141 130 L128 119 L163 61 C170 49 170 36 164 28 C167 27 171 27 174 28 Z"
        fill="#23232A"
        stroke="#E6C79C"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      </g>
    </svg>
  );
}

export function MiniLogo() {
  return (
    <svg className="w-7 h-7" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M5 11V8C5 6.34315 6.34315 5 8 5H11" stroke="#121216" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M25 5H28C29.6569 5 31 6.34315 31 8V11" stroke="#121216" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M5 25V28C5 29.6569 6.34315 31 8 31H11" stroke="#121216" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M25 31H28C29.6569 31 31 29.6569 31 28V25" stroke="#121216" strokeWidth="2.4" strokeLinecap="round" />
      <RibbonPaths strokeWidth="1.2" />
    </svg>
  );
}

export function RibbonIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <RibbonPaths strokeWidth="1.3" />
    </svg>
  );
}

function RibbonPaths({ strokeWidth }: { strokeWidth: string }) {
  return (
    <>
      <path
        d="M15.6 17.2C13.7 14.5 13.3 11.2 14.8 9C16 7.2 18.8 6.8 20.8 8C19.2 8 17.4 9 16.8 10.8C16.2 12.6 17 14.6 18.6 16.6L24.2 26.5L21.5 28.6L15.6 17.2Z"
        fill="#0E0E12"
        stroke="#E6C79C"
        strokeWidth={strokeWidth}
      />
      <path
        d="M20.8 8C22.8 9.2 23.2 12.6 21.4 15.6L14.2 28.6L11.5 26.5L18.6 14.6C20 12.2 20 9.6 18.8 8C19.4 7.8 20.2 7.8 20.8 8Z"
        fill="#23232A"
        stroke="#E6C79C"
        strokeWidth={strokeWidth}
      />
    </>
  );
}

export function Wordmark() {
  return (
    <>
      <span className="text-[#121216]">Skin</span>
      <span className="text-[#B58143]">Sight</span>
    </>
  );
}
