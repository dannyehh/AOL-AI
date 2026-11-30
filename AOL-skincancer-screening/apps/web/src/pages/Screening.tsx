import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { ApiError, chat, predict, USE_MOCK } from '../api/client';
import { TEMPLATE_CHAT } from '../api/mock';
import CameraModal from '../components/CameraModal';
import ChatPanel, { type ChatMessage } from '../components/ChatPanel';
import { MiniLogo, RibbonIcon, Wordmark } from '../components/Logo';
import ResultCard from '../components/ResultCard';
import { ACCEPTED_TYPES, AGE_MAX, AGE_MIN, LOCATION_GROUPS, LOCATION_LABEL, MAX_FILE_MB, parseAge, SEX_OPTIONS } from '../constants/form';
import { STATUS_STYLE } from '../constants/status';
import { buildConciseReply, buildSummaryMessage } from '../lib/localReplies';
import { generateSampleFile } from '../lib/syntheticLesion';
import { DESKTOP_QUERY, useMediaQuery } from '../lib/useMediaQuery';
import type { Localization, PesanChat, PredictResponse, Sex, Status } from '../types/api';

interface Props {
  notifyToast: (msg: string) => void;
}

const MOCK_STATUSES = Object.keys(STATUS_STYLE) as Status[];

/**
 * "Lainnya" hanya untuk tampilan. Model cuma kenal 15 lokasi di metadata_features.json,
 * jadi yang dikirim ke /predict tetap "unknown"; teksnya cuma muncul di kotak Profil.
 */
const LAINNYA = 'lainnya';
type LocationChoice = Localization | '' | typeof LAINNYA;

// HP: tinggi 40 px & teks 16 px (di bawah 16 px iPhone otomatis zoom saat input disentuh).
const fieldCls =
  'w-full h-10 sm:h-9 px-3 rounded-xl bg-[#FBF7F0] border border-[#121216]/15 focus:border-[#121216] focus:bg-white text-base sm:text-sm text-[#121216] focus:outline-none transition';

/** PAGE 2 (#page-2, 100vh): panel skrining kiri + chatbot kanan. */
export default function Screening({ notifyToast }: Props) {
  // --- foto ---
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  // --- form ---
  const [ageRaw, setAgeRaw] = useState('');
  const [localization, setLocalization] = useState<LocationChoice>('');
  const [locationOther, setLocationOther] = useState('');
  const [selectedSex, setSelectedSex] = useState<Sex | ''>('');

  // --- hasil & chat ---
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const [profil, setProfil] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  /** indeks pesan pertama yang terkait hasil terakhir (untuk riwayat /chat) */
  const [resultMsgStart, setResultMsgStart] = useState(0);
  const [typing, setTyping] = useState(false);
  /** Panel chatbot baru muncul setelah hasil analisis pertama keluar. */
  const [chatOpen, setChatOpen] = useState(false);
  /** Setelah tersedia, pengguna bisa menyembunyikan / memunculkan panel chatbot. */
  const [chatHidden, setChatHidden] = useState(false);
  const [mockStatus, setMockStatus] = useState<Status>('PERLU_PEMERIKSAAN');

  // --- responsif ---
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const pageRef = useRef<HTMLElement>(null);
  const [page2InView, setPage2InView] = useState(false);

  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setPage2InView(entry.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // HP/tablet: setelah hasil keluar, geser layar ke kartu hasil supaya langsung terbaca.
  useEffect(() => {
    if (!result || isDesktop) return;
    document.getElementById('inlineResultCard')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [result, isDesktop]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const setUploadedPhoto = (f: File) => {
    setFile(f);
    setResult(null);
  };

  const loadImageFile = (f: File | undefined) => {
    if (!f) return;
    if (!ACCEPTED_TYPES.includes(f.type)) {
      notifyToast('Pilih file gambar berformat JPG atau PNG.');
      return;
    }
    if (f.size > MAX_FILE_MB * 1024 * 1024) {
      notifyToast(`Ukuran foto maksimal ${MAX_FILE_MB} MB.`);
      return;
    }
    setUploadedPhoto(f);
    notifyToast('Foto berhasil dimuat.');
  };

  const removeSelectedPhoto = () => {
    setFile(null);
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const generateSamplePhoto = async () => {
    setUploadedPhoto(await generateSampleFile());
    notifyToast('Foto contoh dimuat.');
  };

  const onCameraCapture = useCallback(
    (f: File) => {
      setUploadedPhoto(f);
      notifyToast('Foto kamera berhasil diambil.');
    },
    [notifyToast],
  );
  const closeCameraModal = useCallback(() => setCameraOpen(false), []);

  const handleBarDragOver = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };
  const handleBarDragLeave = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  };
  const handleBarDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    loadImageFile(e.dataTransfer.files?.[0]);
  };

  const runSkinAnalysis = async () => {
    if (!file) {
      notifyToast('Silakan upload foto atau klik "Contoh" terlebih dahulu.');
      return;
    }
    const { age, error } = parseAge(ageRaw);
    if (error) {
      notifyToast(error);
      return;
    }

    const loc: Localization = localization === '' || localization === LAINNYA ? 'unknown' : localization;
    const locLabel =
      localization === LAINNYA ? locationOther.trim() || null : loc !== 'unknown' ? LOCATION_LABEL[loc] : null;
    const sex: Sex = selectedSex || 'unknown';

    setLoading(true);
    try {
      const res = await predict({ image: file, age, sex, localization: loc }, mockStatus);
      const profilLabel =
        [age !== null ? `${age} th` : null, locLabel].filter(Boolean).join(' · ') || 'Tidak diisi';
      setResult(res);
      setProfil(profilLabel);
      setResultMsgStart(messages.length);
      setMessages((m) => [...m, { from: 'bot', text: buildSummaryMessage(res, profilLabel) }]);
      setChatOpen(true);
      setChatHidden(false);
    } catch (e) {
      notifyToast(e instanceof ApiError ? e.message : 'Terjadi kesalahan. Coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const resetFormState = () => {
    removeSelectedPhoto();
    setAgeRaw('');
    setLocalization('');
    setLocationOther('');
    setSelectedSex('');
    // Reset = mulai skrining baru: chatbot disembunyikan lagi sampai ada hasil baru.
    setMessages([]);
    setResultMsgStart(0);
    setChatOpen(false);
    notifyToast('Formulir direset.');
  };

  const handleChatSend = async (text: string) => {
    const userMsg: ChatMessage = { from: 'user', text };
    setMessages((m) => [...m, userMsg]);
    setTyping(true);

    // Belum ada hasil valid -> jawaban edukasi lokal (kontrak /chat butuh hasil_skrining).
    if (!result || result.status === 'FOTO_TIDAK_VALID') {
      setTimeout(() => {
        setMessages((m) => [...m, { from: 'bot', text: buildConciseReply(text, file !== null) }]);
        setTyping(false);
      }, 420);
      return;
    }

    const riwayat: PesanChat[] = messages
      .slice(resultMsgStart)
      .map((m) => ({ peran: m.from === 'user' ? 'pengguna' : 'asisten', isi: m.text.replace(/\*\*/g, '') }));

    try {
      const res = await chat({ hasil_skrining: result, pesan: text, riwayat });
      setMessages((m) => [...m, { from: 'bot', text: res.jawaban, note: res.sumber === 'template' ? 'Jawaban template' : undefined }]);
    } catch {
      setMessages((m) => [
        ...m,
        { from: 'bot', text: TEMPLATE_CHAT[result.status], note: 'Server tidak terhubung, ini jawaban cadangan' },
      ]);
    } finally {
      setTyping(false);
    }
  };

  return (
    <main
      id="page-2"
      ref={pageRef}
      className="page-2-bg relative w-full snap-start flex flex-col min-h-dvh lg:h-dvh lg:flex-row lg:overflow-hidden"
    >
      {/* LEFT COLUMN — HEADER + COMPACT UPLOAD + 3 QUESTIONS + RESULT
          HP/tablet: ikut scroll halaman biasa (tidak dipotong). Laptop: kolom setinggi layar. */}
      <div
        className={`flex-1 min-w-0 px-3 pt-4 sm:p-5 lg:p-6 flex flex-col justify-center lg:h-full lg:overflow-y-auto ${
          chatOpen && !isDesktop ? 'pb-28' : 'pb-4 sm:pb-5'
        }`}
      >
        <section
          aria-label="Form Skrining Kulit"
          className="glass-card rounded-3xl w-full max-w-[760px] mx-auto p-4 sm:p-5 flex flex-col justify-between gap-3"
        >
          {/* Compact Top Header Bar */}
          <header className="h-12 flex items-center justify-between flex-shrink-0 border-b border-[#121216]/10 pb-2">
            <div className="flex items-center gap-2.5">
              <MiniLogo />
              <span className="font-extrabold text-base sm:text-lg tracking-tight">
                <Wordmark />
              </span>
              <span className="hidden md:inline-block ml-1 px-2.5 py-0.5 rounded-full bg-[#FAF3E8] border border-[#E6C79C] text-[10px] font-bold text-[#8A5F2B]">
                AI Screening
              </span>
            </div>
          </header>

          <div className="space-y-3 flex-shrink-0">
            {/* 1. COMPACT ICON-BASED PHOTO UPLOAD BAR */}
            <div
              id="compactUploadBar"
              onDragOver={handleBarDragOver}
              onDragLeave={handleBarDragLeave}
              onDrop={handleBarDrop}
              className={`min-h-[74px] rounded-2xl border border-dashed hover:border-[#121216] px-3 sm:px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all ${
                dragOver ? 'border-[#121216] bg-[#F2E3CA]/60' : 'bg-[#FBF7F0] border-[#B58143]/45'
              }`}
            >
              <input
                id="photoFileInput"
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_TYPES.join(',')}
                className="hidden"
                onChange={(e) => loadImageFile(e.target.files?.[0])}
              />

              <div className="flex items-center gap-3 min-w-0 flex-1 w-full">
                {!previewUrl ? (
                  <button
                    id="uploadIconTrigger"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Upload Foto"
                    className="w-11 h-11 rounded-xl bg-white hover:bg-[#121216] text-[#121216] hover:text-[#F4DAB8] border border-[#121216]/15 shadow-xs flex items-center justify-center flex-shrink-0 transition cursor-pointer"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                  </button>
                ) : (
                  <div
                    id="thumbPreviewWrap"
                    className="relative w-11 h-11 rounded-xl overflow-hidden border border-[#121216]/20 shadow-xs flex-shrink-0 bg-white"
                  >
                    <img id="thumbPreviewImg" src={previewUrl} alt="Pratinjau foto" className="w-full h-full object-cover" />
                  </div>
                )}

                <div onClick={() => fileInputRef.current?.click()} className="min-w-0 flex-1 cursor-pointer">
                  <p id="uploadBarTitle" className="text-xs sm:text-sm font-bold text-[#121216] truncate">
                    {file ? file.name : 'Upload Foto'}
                  </p>
                  <p id="uploadBarHint" className="text-[11px] text-[#5C574F] truncate">
                    {file ? 'Foto siap dianalisis' : 'Klik ikon / seret foto (JPG, PNG)'}
                  </p>
                </div>

                {file && (
                  <button
                    id="removePhotoBtn"
                    type="button"
                    onClick={removeSelectedPhoto}
                    title="Hapus foto"
                    aria-label="Hapus foto"
                    className="w-7 h-7 rounded-full bg-[#121216]/10 hover:bg-rose-600 text-[#121216] hover:text-white flex items-center justify-center text-sm font-bold flex-shrink-0 transition cursor-pointer"
                  >
                    &times;
                  </button>
                )}
              </div>

              {/* HP: dua tombol di baris sendiri, lebar penuh. sm+: di kanan seperti desain asli. */}
              <div className="grid grid-cols-2 sm:flex items-center gap-1.5 flex-shrink-0 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setCameraOpen(true)}
                  title="Ambil foto via kamera"
                  aria-label="Ambil foto via kamera"
                  className="h-10 sm:h-9 px-3 justify-center rounded-xl bg-white hover:bg-[#121216] text-[#121216] hover:text-[#F4DAB8] border border-[#121216]/15 flex items-center gap-1.5 text-xs font-semibold shadow-2xs transition cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                  <span className="sm:hidden md:inline">Kamera</span>
                </button>

                <button
                  type="button"
                  onClick={generateSamplePhoto}
                  title="Gunakan foto contoh lesi kulit"
                  className="h-10 sm:h-9 px-3 justify-center rounded-xl bg-[#F2E3CA] hover:bg-[#121216] text-[#121216] hover:text-[#F4DAB8] border border-[#E6C79C] hover:border-[#121216] flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="3" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                  <span>Contoh</span>
                </button>
              </div>
            </div>

            {/* 2. THREE CONCISE INPUT QUESTIONS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="ageInput" className="block text-xs font-bold text-[#121216] mb-1">
                  Umur
                </label>
                <input
                  id="ageInput"
                  type="number"
                  min={AGE_MIN}
                  max={AGE_MAX}
                  placeholder="Contoh: 35"
                  value={ageRaw}
                  onChange={(e) => setAgeRaw(e.target.value)}
                  className={`${fieldCls} placeholder-[#8E877B]`}
                />
              </div>

              <div>
                <label htmlFor="locationSelect" className="block text-xs font-bold text-[#121216] mb-1">
                  Tempat Gejala
                </label>
                <div className="relative">
                  <select
                    id="locationSelect"
                    value={localization}
                    onChange={(e) => setLocalization(e.target.value as LocationChoice)}
                    className={`${fieldCls} appearance-none pr-10 cursor-pointer`}
                  >
                    <option value="">Pilih area kulit...</option>
                    {LOCATION_GROUPS.map((g) => (
                      <optgroup key={g.group} label={g.group}>
                        {g.options.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                    <option value="unknown">Tidak tahu</option>
                    <option value={LAINNYA}>Lainnya</option>
                  </select>
                  <svg
                    className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#5C574F]"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </div>
                {localization === LAINNYA && (
                  <input
                    id="locationOtherInput"
                    type="text"
                    maxLength={40}
                    autoFocus
                    value={locationOther}
                    onChange={(e) => setLocationOther(e.target.value)}
                    placeholder="Tulis area kulit, mis. ketiak"
                    aria-label="Tempat gejala lainnya"
                    className={`${fieldCls} mt-1.5 placeholder-[#8E877B]`}
                  />
                )}
              </div>

              <div className="md:col-span-2">
                <span className="block text-xs font-bold text-[#121216] mb-1">Sex</span>
                <div role="radiogroup" aria-label="Sex" className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#FBF7F0] border border-[#121216]/12">
                  {SEX_OPTIONS.map((o) => {
                    const active = selectedSex === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-sex={o.value}
                        onClick={() => setSelectedSex(o.value)}
                        className={`sex-pill h-9 sm:h-7 px-1 rounded-lg text-xs font-semibold leading-tight transition cursor-pointer ${
                          active ? 'bg-[#121216] text-[#F4DAB8] shadow-xs' : 'text-[#5C574F] hover:text-[#121216]'
                        }`}
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 3. PRIMARY CTA BUTTON + Reset */}
            <div className="flex items-center gap-2 pt-0.5">
              <button
                id="analyzedNowBtn"
                type="button"
                onClick={runSkinAnalysis}
                disabled={loading}
                className="flex-1 h-10 px-4 rounded-xl bg-[#121216] hover:bg-[#23232A] text-[#F4DAB8] font-bold text-xs sm:text-sm tracking-wide shadow-[0_10px_24px_-6px_rgba(18,18,22,0.32)] flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-wait"
              >
                {loading && <span id="btnSpinner" className="w-4 h-4 rounded-full border-2 border-[#F4DAB8] border-t-transparent animate-spin" />}
                <span id="btnText">{loading ? 'Menganalisis...' : 'Analyzed Now'}</span>
              </button>

              <button
                type="button"
                onClick={resetFormState}
                title="Reset formulir"
                aria-label="Reset formulir"
                className="w-10 h-10 rounded-xl bg-[#FBF7F0] hover:bg-[#F2E3CA] border border-[#121216]/15 text-[#121216] flex items-center justify-center flex-shrink-0 transition cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
            </div>

            {USE_MOCK && (
              <label className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-[#8A5F2B]">
                <span className="font-bold">Mode contoh (backend belum tersambung):</span>
                <select
                  value={mockStatus}
                  onChange={(e) => setMockStatus(e.target.value as Status)}
                  className="h-6 px-1.5 rounded-md bg-[#FBF7F0] border border-[#E6C79C] text-[10px] text-[#121216]"
                >
                  {MOCK_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {/* 4. COMPACT SCREENING RESULT CARD */}
          {result && <ResultCard result={result} profil={profil} />}
        </section>
      </div>

      {/* RIGHT COLUMN — CHATBOT */}
      {/* HP/tablet: panel bawah & tombol mengambang hanya tampil selama halaman skrining terlihat */}
      {chatOpen && !chatHidden && (isDesktop || page2InView) && (
        <ChatPanel
          variant={isDesktop ? 'side' : 'sheet'}
          messages={messages}
          typing={typing}
          onSend={handleChatSend}
          onHide={() => setChatHidden(true)}
        />
      )}

      {chatOpen && chatHidden && (isDesktop || page2InView) && (
        <button
          type="button"
          onClick={() => setChatHidden(false)}
          aria-label="Buka SkinSight Assistant"
          style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
          className="result-reveal fixed lg:absolute bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 inline-flex items-center gap-2 pl-2 pr-4 py-2 rounded-full bg-[#121216] hover:bg-[#23232A] text-[#F4DAB8] shadow-[0_10px_24px_-6px_rgba(18,18,22,0.32)] transition cursor-pointer"
        >
          <span className="w-7 h-7 rounded-full bg-[#F2E3CA] flex items-center justify-center">
            <RibbonIcon />
          </span>
          <span className="text-xs font-bold tracking-wide">Buka Assistant</span>
        </button>
      )}

      <CameraModal open={cameraOpen} onClose={closeCameraModal} onCapture={onCameraCapture} />
    </main>
  );
}
