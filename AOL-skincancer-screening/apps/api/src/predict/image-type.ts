/**
 * Mengenali format gambar dari isi file (beberapa byte pertama, "magic bytes"),
 * bukan dari nama file atau header Content-Type. Keduanya bisa dipalsukan:
 * file .txt yang diganti namanya jadi .jpg tetap ketahuan di sini.
 */
export type ImageType = 'jpeg' | 'png';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function detectImageType(buf: Uint8Array): ImageType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpeg';
  }
  if (
    buf.length >= PNG_SIGNATURE.length &&
    PNG_SIGNATURE.every((byte, i) => buf[i] === byte)
  ) {
    return 'png';
  }
  return null;
}
