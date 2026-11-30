import { useEffect, useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from 'react';
import { RibbonIcon } from './Logo';

export interface ChatMessage {
  from: 'user' | 'bot';
  text: string;
  /** keterangan kecil, mis. "Jawaban template" */
  note?: string;
}

interface Props {
  messages: ChatMessage[];
  typing: boolean;
  onSend: (text: string) => void;
  /** Sembunyikan panel (dibuka lagi lewat tombol "Buka Assistant"). */
  onHide: () => void;
  /**
   * side  = kolom kanan setinggi layar (laptop/PC, >= 1024 px).
   * sheet = panel bawah yang bisa ditarik naik-turun (HP & tablet).
   */
  variant: 'side' | 'sheet';
}

/** Tinggi panel bawah saat diciutkan: cukup untuk pegangan + header. */
const SHEET_PEEK = 84;
const sheetSnaps = () => {
  const vh = window.innerHeight;
  return [SHEET_PEEK, Math.round(vh * 0.5), Math.round(vh * 0.88)];
};
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

// Panel baru muncul setelah hasil analisis keluar, jadi sapaannya merujuk ke hasil.
export const WELCOME_TEXT = 'Halo! Hasil skriningmu sudah keluar. Tanyakan apa saja tentang hasil ini.';
const QUICK_PROMPTS = ['Ciri ABCDE', 'Tips foto jelas', 'Kapan ke dokter?'];
const MAX_PESAN = 500;

/** Render **tebal** tanpa innerHTML (aman untuk teks dari LLM). */
function renderRich(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  );
}

function BotAvatar() {
  return (
    <div className="w-6 h-6 rounded-lg bg-[#121216] text-[#F4DAB8] font-extrabold text-[10px] flex items-center justify-center flex-shrink-0 mt-0.5">
      SS
    </div>
  );
}

/** Kolom kanan: chatbot "berdiri" dari HTML asli. */
export default function ChatPanel({ messages, typing, onSend, onHide, variant }: Props) {
  const [input, setInput] = useState('');
  const feedRef = useRef<HTMLDivElement>(null);
  const isSheet = variant === 'sheet';

  // ---- Panel bawah yang bisa ditarik (khusus variant "sheet") ----
  // Mulai dalam keadaan diciutkan supaya kartu hasil tidak tertutup.
  const [sheetH, setSheetH] = useState(SHEET_PEEK);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ startY: number; startH: number; moved: boolean } | null>(null);
  const collapsed = sheetH <= SHEET_PEEK + 8;
  /** Saat ciut (dan tidak sedang ditarik) isi chat disembunyikan supaya tidak mengintip di bawah header. */
  const bodyHidden = isSheet && collapsed && !dragging ? "invisible" : "";

  // Jaga tinggi tetap masuk akal saat layar diputar / di-resize.
  useEffect(() => {
    if (!isSheet) return;
    const onResize = () => setSheetH((h) => clamp(h, SHEET_PEEK, sheetSnaps()[2]));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isSheet]);

  const onHandlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragRef.current = { startY: e.clientY, startH: sheetH, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };

  const onHandlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dy = d.startY - e.clientY;
    if (Math.abs(dy) > 4) d.moved = true;
    setSheetH(clamp(d.startH + dy, SHEET_PEEK, sheetSnaps()[2]));
  };

  const onHandlePointerUp = () => {
    const d = dragRef.current;
    dragRef.current = null;
    setDragging(false);
    if (!d) return;
    const snaps = sheetSnaps();
    if (!d.moved) {
      // Ketuk pegangan: buka setengah kalau sedang ciut, ciutkan kalau sedang terbuka.
      setSheetH(collapsed ? snaps[1] : SHEET_PEEK);
      return;
    }
    // Lepas: menempel ke posisi terdekat (ciut / setengah / hampir penuh).
    setSheetH((h) => snaps.reduce((best, s) => (Math.abs(s - h) < Math.abs(best - h) ? s : best), snaps[0]));
  };

  useEffect(() => {
    const feed = feedRef.current;
    if (feed) feed.scrollTop = feed.scrollHeight;
  }, [messages, typing]);

  const handleChatSend = (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || typing) return;
    onSend(text);
    setInput('');
  };

  return (
    <aside
      aria-label="SkinSight Assistant"
      className={
        isSheet
          ? `fixed inset-x-0 bottom-0 z-40 flex flex-col overflow-hidden rounded-t-3xl bg-white border-t border-[#121216]/10 shadow-[0_-12px_36px_-12px_rgba(18,18,22,0.22)] ${
              dragging ? '' : 'transition-[height] duration-300 ease-out'
            }`
          : 'chatbot-pillar result-reveal w-[340px] max-w-[36vw] min-w-[290px] h-full flex flex-col flex-shrink-0 overflow-hidden'
      }
      style={isSheet ? { height: sheetH, paddingBottom: 'env(safe-area-inset-bottom)' } : undefined}
    >
      {/* Pegangan tarik (HP & tablet): seret naik-turun, atau ketuk untuk buka/ciutkan */}
      {isSheet && (
        <div
          role="slider"
          aria-label="Tarik untuk mengubah tinggi chat"
          aria-valuemin={SHEET_PEEK}
          aria-valuemax={sheetSnaps()[2]}
          aria-valuenow={Math.round(sheetH)}
          tabIndex={0}
          onKeyDown={(e) => {
            const snaps = sheetSnaps();
            if (e.key === 'ArrowUp') setSheetH(snaps.find((s) => s > sheetH + 8) ?? snaps[2]);
            if (e.key === 'ArrowDown') setSheetH([...snaps].reverse().find((s) => s < sheetH - 8) ?? snaps[0]);
          }}
          onPointerDown={onHandlePointerDown}
          onPointerMove={onHandlePointerMove}
          onPointerUp={onHandlePointerUp}
          onPointerCancel={onHandlePointerUp}
          className="flex-shrink-0 pt-2 pb-1 flex justify-center cursor-grab active:cursor-grabbing touch-none select-none bg-[#FAF4EB]"
        >
          <span className="w-10 h-1.5 rounded-full bg-[#121216]/20" />
        </div>
      )}

      {/* Fixed Top Chatbot Header (di HP ikut jadi area tarik) */}
      <div
        onPointerDown={isSheet ? onHandlePointerDown : undefined}
        onPointerMove={isSheet ? onHandlePointerMove : undefined}
        onPointerUp={isSheet ? onHandlePointerUp : undefined}
        onPointerCancel={isSheet ? onHandlePointerUp : undefined}
        className={`px-4 border-b border-[#121216]/10 bg-[#FAF4EB]/80 flex items-center justify-between gap-2 flex-shrink-0 ${
          isSheet ? 'pb-3 pt-1 touch-none select-none' : 'py-3.5'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#F2E3CA] border border-[#E6C79C] flex items-center justify-center flex-shrink-0">
            <RibbonIcon />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#121216] truncate">SkinSight Assistant</h2>
            <div className="flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="text-[11px] text-emerald-700 font-semibold">Online</span>
              {isSheet && collapsed && <span className="text-[11px] text-[#8E877B] truncate">· Tarik ke atas untuk bertanya</span>}
            </div>
          </div>
        </div>

        <button
          type="button"
          // jangan sampai ketukan tombol dianggap mulai menarik panel
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onHide}
          title="Sembunyikan chat"
          aria-label="Sembunyikan chat"
          className="p-1.5 rounded-xl bg-white hover:bg-[#121216] text-[#5C574F] hover:text-[#F4DAB8] border border-[#121216]/12 transition cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            {isSheet ? <polyline points="6 9 12 15 18 9" /> : <polyline points="9 6 15 12 9 18" />}
          </svg>
        </button>
      </div>

      {/* Scrollable Chat Messages Area */}
      <div id="chatFeed" ref={feedRef} className={`flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-2.5 text-[13px] sm:text-xs bg-white ${bodyHidden}`}>
        <div className="flex items-start gap-2">
          <BotAvatar />
          <div className="rounded-2xl rounded-tl-sm bg-[#F6F3EE] border border-[#121216]/8 px-3 py-2 text-[#18181C] leading-relaxed">
            {WELCOME_TEXT}
          </div>
        </div>

        {messages.map((m, i) =>
          m.from === 'user' ? (
            <div key={i} className="flex justify-end">
              <div className="rounded-2xl rounded-tr-sm bg-[#F3E3CA] text-[#121216] font-semibold px-3 py-2 max-w-[85%] leading-relaxed whitespace-pre-line">
                {m.text}
              </div>
            </div>
          ) : (
            <div key={i} className="flex items-start gap-2">
              <BotAvatar />
              <div className="rounded-2xl rounded-tl-sm bg-[#F6F3EE] border border-[#121216]/8 px-3 py-2 text-[#18181C] max-w-[86%] leading-relaxed whitespace-pre-line">
                {renderRich(m.text)}
                {m.note && <span className="block mt-1 text-[10px] text-[#8E877B]">{m.note}</span>}
              </div>
            </div>
          ),
        )}

        {typing && (
          <div className="flex items-start gap-2">
            <BotAvatar />
            <div className="rounded-2xl rounded-tl-sm bg-[#F6F3EE] border border-[#121216]/8 px-3 py-2.5 flex items-center gap-1.5">
              <span className="dot-bounce w-1.5 h-1.5 rounded-full bg-[#121216]" />
              <span className="dot-bounce w-1.5 h-1.5 rounded-full bg-[#121216]" />
              <span className="dot-bounce w-1.5 h-1.5 rounded-full bg-[#121216]" />
            </div>
          </div>
        )}
      </div>

      {/* Quick-Question Chips Bar */}
      <div className={`px-3 py-2 border-t border-[#121216]/8 bg-[#FBF7F0] flex flex-wrap gap-1.5 flex-shrink-0 ${bodyHidden}`}>
        {QUICK_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            disabled={typing}
            onClick={() => onSend(p)}
            className="px-2.5 py-1 rounded-full bg-white hover:bg-[#121216] text-[#121216] hover:text-[#F4DAB8] border border-[#121216]/12 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Bottom Docked Input Bar */}
      <form onSubmit={handleChatSend} className={`p-2.5 border-t border-[#121216]/10 bg-white flex items-center gap-2 flex-shrink-0 ${bodyHidden}`}>
        <input
          id="chatInputBox"
          type="text"
          maxLength={MAX_PESAN}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Tulis pertanyaan..."
          aria-label="Tulis pertanyaan"
          className="flex-1 min-w-0 h-10 sm:h-9 px-3 rounded-xl bg-[#FBF7F0] border border-[#121216]/15 focus:border-[#121216] focus:bg-white text-base sm:text-xs text-[#121216] placeholder-[#8E877B] focus:outline-none transition"
        />
        <button
          type="submit"
          aria-label="Kirim pesan"
          disabled={typing}
          className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-[#121216] hover:bg-[#23232A] text-[#F4DAB8] flex items-center justify-center flex-shrink-0 transition cursor-pointer disabled:opacity-60"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
        </button>
      </form>
    </aside>
  );
}
