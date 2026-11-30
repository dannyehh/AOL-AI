// drawSyntheticLesion() dari HTML asli: gambar lesi buatan untuk tombol "Contoh"
// dan simulasi kamera. Ini gambar sintetis untuk demo UI, bukan data pasien.

export function drawSyntheticLesion(ctx: CanvasRenderingContext2D, w: number, h: number, phase: number) {
  const cx = w / 2 + Math.sin(phase) * 4;
  const cy = h / 2 + Math.cos(phase * 0.8) * 3;

  const skinGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(w, h) * 0.65);
  skinGrad.addColorStop(0, '#EAB9A1');
  skinGrad.addColorStop(0.6, '#DDA58B');
  skinGrad.addColorStop(1, '#CC9176');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 1100; i++) {
    const x = ((((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1) * w;
    const y = ((((Math.sin(i * 78.233) * 43758.5453) % 1) + 1) % 1) * h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(155, 92, 68, 0.10)' : 'rgba(255, 234, 222, 0.12)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.save();
  ctx.translate(cx, cy);
  const halo = ctx.createRadialGradient(0, 0, 26, 0, 0, 76);
  halo.addColorStop(0, 'rgba(148, 52, 42, 0.58)');
  halo.addColorStop(1, 'rgba(148, 52, 42, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 76, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = 42 + Math.sin(a * 3) * 6 + Math.cos(a * 5) * 4;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r * 1.08;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#7B3429';
  ctx.fill();

  ctx.fillStyle = 'rgba(42, 20, 16, 0.72)';
  ctx.beginPath();
  ctx.arc(-8, -6, 13, 0, Math.PI * 2);
  ctx.arc(10, 8, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Ubah canvas jadi File JPEG supaya bisa dikirim ke /predict seperti foto biasa. */
export function canvasToFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(new File([blob], name, { type: 'image/jpeg' })) : reject(new Error('toBlob gagal'))),
      'image/jpeg',
      0.9,
    );
  });
}

export async function generateSampleFile(fileName = 'contoh-lesi-kulit.jpg'): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 400;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia');
  drawSyntheticLesion(ctx, 400, 400, 0);
  return canvasToFile(canvas, fileName);
}
