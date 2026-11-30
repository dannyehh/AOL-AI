import { useEffect, useRef, useState } from 'react';
import { canvasToFile, drawSyntheticLesion } from '../lib/syntheticLesion';

interface Props {
  open: boolean;
  onClose: () => void;
  /** isSimulation = true kalau foto diambil dari viewfinder simulasi */
  onCapture: (file: File, isSimulation: boolean) => void;
}

/** #cameraModal dari HTML asli: kamera sungguhan, atau viewfinder simulasi kalau kamera tidak tersedia. */
export default function CameraModal({ open, onClose, onCapture }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const simCanvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [simMode, setSimMode] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let animId: number | null = null;
    setSimMode(false);

    const startSim = () => {
      setSimMode(true);
      const canvas = simCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      let phase = 0;
      const render = () => {
        phase += 0.04;
        drawSyntheticLesion(ctx, canvas.width, canvas.height, phase);
        animId = requestAnimationFrame(render);
      };
      render();
    };

    if (!navigator.mediaDevices?.getUserMedia) {
      startSim();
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
        })
        .catch(() => {
          if (!cancelled) startSim();
        });
    }

    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKey);
      if (animId !== null) cancelAnimationFrame(animId);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [open, onClose]);

  const snapCameraFrame = async () => {
    const video = videoRef.current;
    if (!simMode && streamRef.current && video && video.videoWidth > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
      onCapture(await canvasToFile(canvas, 'kamera-lesi.jpg'), false);
    } else if (simCanvasRef.current) {
      onCapture(await canvasToFile(simCanvasRef.current, 'simulasi-kamera.jpg'), true);
    }
    onClose();
  };

  return (
    <div
      id="cameraModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cameraModalHeading"
      className={`${open ? 'flex' : 'hidden'} fixed inset-0 z-50 items-center justify-center p-4 bg-[#121216]/55 backdrop-blur-md`}
    >
      <div className="w-full max-w-sm rounded-3xl glass-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 id="cameraModalHeading" className="text-sm font-bold text-[#121216]">
            Ambil Foto Lesi
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-[#5C574F] hover:text-[#121216] hover:bg-[#121216]/10 cursor-pointer"
          >
            &times;
          </button>
        </div>

        <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#FBF7F0] border border-[#121216]/15 flex items-center justify-center">
          <video
            id="cameraVideo"
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`${simMode ? 'hidden' : ''} w-full h-full object-cover`}
          />
          <canvas
            id="cameraSimCanvas"
            ref={simCanvasRef}
            width={400}
            height={300}
            className={`${simMode ? '' : 'hidden'} w-full h-full object-cover`}
          />
          <div className="pointer-events-none absolute inset-6 border-2 border-dashed border-[#121216]/55 rounded-2xl flex items-end justify-center pb-2">
            <span id="cameraModeLabel" className="px-2.5 py-0.5 rounded-full bg-white/90 text-[10px] text-[#121216] font-semibold shadow-2xs">
              {simMode ? 'Mode Simulasi Kamera Aktif' : 'Posisikan lesi di tengah bingkai'}
            </span>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={snapCameraFrame}
            className="flex-1 h-10 rounded-xl bg-[#121216] hover:bg-[#23232A] text-[#F4DAB8] font-bold text-xs transition cursor-pointer"
          >
            Ambil Foto
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-10 rounded-xl bg-[#FBF7F0] hover:bg-[#F2E3CA] text-[#121216] border border-[#121216]/15 text-xs font-semibold transition cursor-pointer"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
}
