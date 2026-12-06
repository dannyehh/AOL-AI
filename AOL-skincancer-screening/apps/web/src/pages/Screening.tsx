import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { ApiError, chat, predict, USE_MOCK } from '../api/client';
import { TEMPLATE_CHAT } from '../api/mock';
import CameraModal from '../components/CameraModal';
import ChatPanel, { type ChatMessage } from '../components/ChatPanel';
import InfoSection from '../components/InfoSection';
import { MiniLogo, RibbonIcon, Wordmark } from '../components/Logo';
import ResultCard from '../components/ResultCard';
import ResultPlaceholder from '../components/ResultPlaceholder';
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

const LAINNYA = 'lainnya';
type LocationChoice = Localization | '' | typeof LAINNYA;

const fieldCls =
  'w-full h-12 px-3.5 rounded-xl bg-[#FBF7F0] border border-[#121216]/15 focus:border-[#121216] focus:bg-white focus-visible:ring-2 focus-visible:ring-[#B58143]/50 text-base text-[#121216] focus:outline-none transition';

const labelCls = 'block text-base font-bold text-[#121216] mb-1.5';

export default function Screening({ notifyToast }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  const [ageRaw, setAgeRaw] = useState('');
  const [localization, setLocalization] = useState<LocationChoice>('');
  const [locationOther, setLocationOther] = useState('');
  const [selectedSex, setSelectedSex] = useState<Sex | ''>('');

  const [photoError, setPhotoError] = useState<string | null>(null);
  const [ageError, setAgeError] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const [resultFromSample, setResultFromSample] = useState(false);
  const [profil, setProfil] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [resultMsgStart, setResultMsgStart] = useState(0);
  const [typing, setTyping] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatHidden, setChatHidden] = useState(false);
  const [mockStatus, setMockStatus] = useState<Status>('PERLU_PEMERIKSAAN');

  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const pageRef = useRef<HTMLElement>(null);
  const [page2InView, setPage2InView] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (page2InView) setRevealed(true);
  }, [page2InView]);

  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setPage2InView(entry.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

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

  useEffect(() => {
    if (!confirmReset) return;
    const t = setTimeout(() => setConfirmReset(false), 4000);
    return () => clearTimeout(t);
  }, [confirmReset]);

  const setUploadedPhoto = (f: File, sample = false) => {
    setFile(f);
    setIsSample(sample);
    setResult(null);
    setPhotoError(null);
    setAnalysisError(null);
  };

  const openFilePicker = useCallback(() => fileInputRef.current?.click(), []);

  const loadImageFile = (f: File | undefined) => {
    if (!f) return;
    if (!ACCEPTED_TYPES.includes(f.type)) {
      setPhotoError('File ini bukan JPG atau PNG. Pilih foto dengan format JPG atau PNG.');
      return;
    }
    if (f.size > MAX_FILE_MB * 1024 * 1024) {
      setPhotoError(`Ukuran foto lebih dari ${MAX_FILE_MB} MB. Pilih foto yang lebih kecil.`);
      return;
    }
    setUploadedPhoto(f);
  };

  const removeSelectedPhoto = () => {
    setFile(null);
    setIsSample(false);
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const loadSamplePhoto = async () => {
    setUploadedPhoto(await generateSampleFile(), true);
  };

  const onCameraCapture = useCallback((f: File) => {
    setFile(f);
    setIsSample(false);
    setResult(null);
    setPhotoError(null);
    setAnalysisError(null);
  }, []);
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
    setAnalysisError(null);
    const { age, error } = parseAge(ageRaw);
    setAgeError(error);
    if (!file) setPhotoError('Unggah foto lesi dulu, atau ambil lewat kamera.');
    if (!file || error) return;

    const loc: Localization = localization === '' || localization === LAINNYA ? 'unknown' : localization;
    const locLabel =
      localization === LAINNYA ? locationOther.trim() || null : loc !== 'unknown' ? LOCATION_LABEL[loc] : null;
    const sex: Sex = selectedSex || 'unknown';
    const sexLabel = sex !== 'unknown' ? (SEX_OPTIONS.find((o) => o.value === sex)?.label ?? null) : null;

    setLoading(true);
    try {
      const res = await predict({ image: file, age, sex, localization: loc }, mockStatus);
      const profilLabel =
        [age !== null ? `${age} th` : null, sexLabel, locLabel].filter(Boolean).join(' · ') || 'Tidak diisi';
      setResult(res);
      setResultFromSample(isSample);
      setProfil(profilLabel);
      setResultMsgStart(messages.length);
      setMessages((m) => [...m, { from: 'bot', text: buildSummaryMessage(res, profilLabel) }]);
      setChatOpen(true);
      setChatHidden(false);
    } catch (e) {
      setAnalysisError(
        e instanceof ApiError ? e.message : 'Analisis gagal karena koneksi ke server terputus. Periksa internet lalu coba lagi.',
      );
    } finally {
      setLoading(false);
    }
  };

  const resetFormState = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    removeSelectedPhoto();
    setAgeRaw('');
    setLocalization('');
    setLocationOther('');
    setSelectedSex('');
    setPhotoError(null);
    setAgeError(null);
    setAnalysisError(null);
    setMessages([]);
    setResultMsgStart(0);
    setChatOpen(false);
    notifyToast('Formulir dan hasil sudah dihapus.');
  };

  const handleChatSend = async (text: string) => {
    const userMsg: ChatMessage = { from: 'user', text };
    setMessages((m) => [...m, userMsg]);
    setTyping(true);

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
    <>
      <main
        id="page-2"
        ref={pageRef}
        className="page-2-bg relative w-full snap-start flex flex-col min-h-dvh lg:h-dvh lg:flex-row lg:overflow-hidden"
      >
        <div
          className={`flex-1 min-w-0 px-3 pt-4 sm:p-5 lg:p-6 flex flex-col lg:h-full lg:overflow-y-auto ${
            chatOpen && !isDesktop ? 'pb-28' : 'pb-4 sm:pb-5'
          }`}
        >
          <section
            aria-label="Form Skrining Kulit"
            className={`reveal ${revealed ? 'is-visible' : ''} @container glass-card rounded-3xl w-full max-w-[1280px] mx-auto my-auto flex-shrink-0 p-4 sm:p-6 lg:p-8 flex flex-col gap-5`}
          >
            <header className="h-14 flex items-center justify-between flex-shrink-0 border-b border-[#121216]/10 pb-2">
              <div className="flex items-center gap-2.5">
                <MiniLogo />
                <span className="font-extrabold text-lg sm:text-xl tracking-tight">
                  <Wordmark />
                </span>
                <span className="hidden md:inline-block ml-1 px-2.5 py-0.5 rounded-full bg-[#FAF3E8] border border-[#E6C79C] text-sm font-bold text-[#8A5F2B]">
                  Skrining AI
                </span>
              </div>
            </header>

            <div className="flex-1 grid grid-cols-1 gap-5 @4xl:grid-cols-2 @4xl:gap-8 @4xl:items-start">
            <div className="space-y-5">
              <div>
                <div
                  id="compactUploadBar"
                  onDragOver={handleBarDragOver}
                  onDragLeave={handleBarDragLeave}
                  onDrop={handleBarDrop}
                  aria-describedby="uploadTips"
                  className={`min-h-[88px] rounded-2xl border border-dashed hover:border-[#121216] px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all duration-300 ${
                    photoError
                      ? 'bg-rose-50 border-rose-400'
                      : dragOver
                        ? 'border-[#B58143] bg-[#F2E3CA]/70 shadow-[0_0_0_6px_rgba(230,199,156,0.45),0_12px_32px_-8px_rgba(181,129,67,0.45)] scale-[1.01]'
                        : 'bg-[#FBF7F0] border-[#B58143]/45'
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
                        onClick={openFilePicker}
                        aria-label="Unggah foto"
                        className="w-14 h-14 rounded-xl bg-white hover:bg-[#121216] text-[#121216] hover:text-[#F4DAB8] border border-[#121216]/15 shadow-xs flex items-center justify-center flex-shrink-0 transition cursor-pointer"
                      >
                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="17 8 12 3 7 8" />
                          <line x1="12" y1="3" x2="12" y2="15" />
                        </svg>
                      </button>
                    ) : (
                      <div
                        id="thumbPreviewWrap"
                        className="relative w-14 h-14 rounded-xl overflow-hidden border border-[#121216]/20 shadow-xs flex-shrink-0 bg-white"
                      >
                        <img key={previewUrl} id="thumbPreviewImg" src={previewUrl} alt="Pratinjau foto" className="photo-pop w-full h-full object-cover" />
                      </div>
                    )}

                    <div onClick={openFilePicker} className="min-w-0 flex-1 cursor-pointer">
                      <p id="uploadBarTitle" className="text-base font-bold text-[#121216] truncate">
                        {file ? (isSample ? 'Foto contoh' : file.name) : 'Unggah foto'}
                      </p>
                      <p id="uploadBarHint" className="text-sm text-[#5C574F] truncate">
                        {file ? 'Foto siap dianalisis' : 'Pilih atau seret foto (JPG, PNG, maks. 10 MB)'}
                      </p>
                    </div>

                    {file && (
                      <button
                        id="removePhotoBtn"
                        type="button"
                        onClick={removeSelectedPhoto}
                        title="Hapus foto"
                        aria-label="Hapus foto"
                        className="w-10 h-10 rounded-full hover:bg-rose-600 text-[#121216] hover:text-white flex items-center justify-center flex-shrink-0 transition cursor-pointer"
                      >
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                          <line x1="6" y1="6" x2="18" y2="18" />
                          <line x1="18" y1="6" x2="6" y2="18" />
                        </svg>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    className="h-12 px-5 justify-center rounded-xl bg-white hover:bg-[#121216] text-[#121216] hover:text-[#F4DAB8] border border-[#121216]/15 flex items-center gap-2 text-base font-semibold shadow-2xs transition cursor-pointer flex-shrink-0"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                      <circle cx="12" cy="13" r="4" />
                    </svg>
                    Kamera
                  </button>
                </div>

                {photoError && (
                  <p role="alert" className="mt-1.5 text-sm font-medium text-rose-700">
                    {photoError}
                  </p>
                )}

                <div id="uploadTips" className="mt-2 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-x-4 gap-y-1">
                  <p className="text-sm text-[#5C574F] leading-relaxed">
                    Foto dari jarak 10–15 cm, di tempat terang tanpa lampu kilat, fokus tepat pada lesi. Foto hanya dipakai untuk analisis dan
                    tidak disimpan.
                  </p>
                  <button
                    type="button"
                    onClick={loadSamplePhoto}
                    className="self-start min-h-10 text-sm font-semibold text-[#8A5F2B] underline underline-offset-2 decoration-[#B58143]/50 hover:text-[#121216] whitespace-nowrap cursor-pointer"
                  >
                    Pakai foto contoh
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="ageInput" className={labelCls}>
                    Umur <span className="font-normal text-[#5C574F]">(boleh kosong)</span>
                  </label>
                  <input
                    id="ageInput"
                    type="number"
                    inputMode="numeric"
                    min={AGE_MIN}
                    max={AGE_MAX}
                    placeholder="Contoh: 35"
                    value={ageRaw}
                    aria-invalid={ageError ? true : undefined}
                    aria-describedby={ageError ? 'ageError' : undefined}
                    onChange={(e) => {
                      setAgeRaw(e.target.value);
                      if (ageError) setAgeError(null);
                    }}
                    className={`${fieldCls} placeholder-[#8E877B] ${ageError ? 'border-rose-500' : ''}`}
                  />
                  {ageError && (
                    <p id="ageError" className="mt-1 text-sm font-medium text-rose-700">
                      {ageError}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="locationSelect" className={labelCls}>
                    Lokasi di tubuh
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
                      aria-label="Lokasi lainnya"
                      className={`${fieldCls} mt-1.5 placeholder-[#8E877B]`}
                    />
                  )}
                </div>

                <div className="md:col-span-2">
                  <span id="sexLabel" className={labelCls}>
                    Jenis kelamin
                  </span>
                  <div role="radiogroup" aria-labelledby="sexLabel" className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#FBF7F0] border border-[#121216]/12">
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
                          className={`sex-pill h-11 px-1 rounded-lg text-sm sm:text-base font-semibold leading-tight transition cursor-pointer ${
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

              <div className="space-y-1.5 pt-0.5">
                <div className="flex items-center gap-2">
                  <button
                    id="analyzedNowBtn"
                    type="button"
                    onClick={runSkinAnalysis}
                    disabled={loading}
                    className="flex-1 h-13 px-5 rounded-xl bg-[#121216] hover:bg-[#23232A] text-[#F4DAB8] font-bold text-base tracking-wide shadow-[0_10px_24px_-6px_rgba(18,18,22,0.32)] flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-wait"
                  >
                    {loading && <span id="btnSpinner" className="w-4 h-4 rounded-full border-2 border-[#F4DAB8] border-t-transparent animate-spin" />}
                    <span id="btnText">{loading ? 'Menganalisis...' : 'Analisis Sekarang'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={resetFormState}
                    title={confirmReset ? 'Klik lagi untuk menghapus' : 'Hapus foto, data, dan hasil'}
                    aria-label={confirmReset ? 'Klik lagi untuk menghapus semua' : 'Hapus foto, data, dan hasil'}
                    className={`h-13 rounded-xl border flex items-center justify-center gap-1.5 flex-shrink-0 transition cursor-pointer ${
                      confirmReset
                        ? 'px-3 bg-rose-600 hover:bg-rose-700 border-rose-600 text-white text-sm font-semibold'
                        : 'w-13 bg-[#FBF7F0] hover:bg-[#F2E3CA] border-[#121216]/15 text-[#121216]'
                    }`}
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                      <path d="M3 3v5h5" />
                    </svg>
                    {confirmReset && <span>Hapus semua?</span>}
                  </button>
                </div>

                <div aria-live="polite">
                  {loading && (
                    <p className="text-sm text-[#5C574F]">
                      Biasanya beberapa detik. Kalau server baru dinyalakan, bisa sampai 1 menit.
                    </p>
                  )}
                  {analysisError && (
                    <p role="alert" className="text-sm font-medium text-rose-700">
                      {analysisError}
                    </p>
                  )}
                </div>
              </div>

              {USE_MOCK && (
                <label className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#8A5F2B]">
                  <span className="font-bold">Mode contoh (backend belum tersambung):</span>
                  <select
                    value={mockStatus}
                    onChange={(e) => setMockStatus(e.target.value as Status)}
                    className="h-8 px-1.5 rounded-md bg-[#FBF7F0] border border-[#E6C79C] text-xs text-[#121216]"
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

            <div aria-live="polite" className="@4xl:sticky @4xl:top-0">
              {result ? (
                <ResultCard
                  key={result.status + profil + (previewUrl ?? '')}
                  result={result}
                  profil={profil}
                  photoUrl={previewUrl}
                  isSample={resultFromSample}
                  onRetake={() => setCameraOpen(true)}
                  onUploadOther={openFilePicker}
                />
              ) : (
                <ResultPlaceholder loading={loading} photoUrl={previewUrl} />
              )}
            </div>
            </div>
          </section>
        </div>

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
            className="result-reveal fixed lg:absolute bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 inline-flex items-center gap-2 pl-2 pr-4 min-h-11 py-2 rounded-full bg-[#121216] hover:bg-[#23232A] text-[#F4DAB8] shadow-[0_10px_24px_-6px_rgba(18,18,22,0.32)] transition cursor-pointer"
          >
            <span className="w-7 h-7 rounded-full bg-[#F2E3CA] flex items-center justify-center">
              <RibbonIcon />
            </span>
            <span className="text-sm font-bold tracking-wide">Buka Assistant</span>
          </button>
        )}

        <CameraModal open={cameraOpen} onClose={closeCameraModal} onCapture={onCameraCapture} onPickFile={openFilePicker} />
      </main>

      <InfoSection versiModel={result?.versi_model ?? null} />
    </>
  );
}
