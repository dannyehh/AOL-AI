import { useEffect, useRef, useState } from 'react';
import { canvasToFile } from '../lib/syntheticLesion';

interface Props {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
  onPickFile: () => void;
}

type CamState = 'starting' | 'ready' | 'error';

export default function CameraModal({ open, onClose, onCapture, onPickFile }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camState, setCamState] = useState<CamState>('starting');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setCamState('starting');

    if (!navigator.mediaDevices?.getUserMedia) {
      setCamState('error');
    } else {
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        .then((stream) => {
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          streamRef.current = stream;
          if (videoRef.current) videoRef.current.srcObject = stream;
          setCamState('ready');
        })
        .catch(() => {
          if (!cancelled) setCamState('error');
        });
    }

    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKey);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [open, onClose, attempt]);

  const snapCameraFrame = async () => {
    const video = videoRef.current;
    if (!streamRef.current || !video || video.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    onCapture(await canvasToFile(canvas, 'kamera-lesi.jpg'));
    onClose();
  };

  const pickFromGallery = () => {
    onClose();
    onPickFile();
  };

  return (
    <div
      id="cameraModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cameraModalHeading"
      className={`${open ? 'flex' : 'hidden'} fixed inset-0 z-50 items-center justify-center p-4 bg-[#121216]/55 backdrop-blur-md`}
    >
      <div className="w-full max-w-sm rounded-3xl bg-white border border-[#121216]/10 shadow-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 id="cameraModalHeading" className="text-base font-bold text-[#121216]">
            Ambil foto lesi
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kamera"
            className="w-10 h-10 -mr-2 rounded-xl text-[#5C574F] hover:text-[#121216] hover:bg-[#121216]/10 flex items-center justify-center cursor-pointer"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          </button>
        </div>

        {camState === 'error' ? (
          <div role="alert" className="rounded-2xl bg-[#FBF7F0] border border-[#121216]/12 p-4 space-y-3">
            <p className="text-sm font-semibold text-[#121216]">Kamera tidak bisa dibuka.</p>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              Izinkan akses kamera di pengaturan browser, lalu coba lagi. Kamu juga bisa memilih foto yang sudah ada di galeri.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAttempt((a) => a + 1)}
                className="min-h-10 px-4 rounded-xl bg-[#121216] hover:bg-[#23232A] text-[#F4DAB8] text-sm font-semibold transition cursor-pointer"
              >
                Coba lagi
              </button>
              <button
                type="button"
                onClick={pickFromGallery}
                className="min-h-10 px-4 rounded-xl bg-white hover:bg-[#F2E3CA] text-[#121216] border border-[#121216]/15 text-sm font-semibold transition cursor-pointer"
              >
                Unggah dari galeri
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#121216] border border-[#121216]/15 flex items-center justify-center">
              <video id="cameraVideo" ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              {camState === 'starting' && (
                <p className="absolute text-sm text-[#F4DAB8]">Menyalakan kamera...</p>
              )}
              <div className="pointer-events-none absolute inset-6 border-2 border-dashed border-white/70 rounded-2xl flex items-end justify-center pb-2">
                <span className="px-2.5 py-0.5 rounded-full bg-white/90 text-xs text-[#121216] font-semibold">
                  Posisikan lesi di tengah bingkai
                </span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={snapCameraFrame}
                disabled={camState !== 'ready'}
                className="flex-1 h-11 rounded-xl bg-[#121216] hover:bg-[#23232A] text-[#F4DAB8] font-bold text-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-wait"
              >
                Ambil foto
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 h-11 rounded-xl bg-[#FBF7F0] hover:bg-[#F2E3CA] text-[#121216] border border-[#121216]/15 text-sm font-semibold transition cursor-pointer"
              >
                Batal
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
