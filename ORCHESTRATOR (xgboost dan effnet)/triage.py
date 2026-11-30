"""TAHAP 1 & 4 - STANDAR IF/ELSE (Gerbang Foto + Triase + Tingkat Keyakinan).

Tugas modul ini HANYA menerapkan aturan/standar. Tidak menghitung model apa pun.
Input-nya adalah 7 probabilitas terkalibrasi dari orchestrator.py.

Membaca:
  - triage_config.json : ambang if/else untuk mode utama (LR 14f) dan fallback (LR 7f)

Kalau mau mengubah standar (ambang angka atau teks saran), cukup ubah triage_config.json
atau SARAN_TEMPLATE di bawah. orchestrator.py tidak perlu disentuh.

Aturan (dokumen rancangan bagian 8):
    if not foto_valid:                  FOTO_TIDAK_VALID
    elif risiko_ganas >= T_TINGGI:      RISIKO_TINGGI
    elif risiko_ganas >= T_RENDAH:      PERLU_PEMERIKSAAN
    elif p_top < C_MIN:                 TIDAK_PASTI
    else:                               RISIKO_RENDAH

    if p_top >= K_TINGGI and margin >= M_TINGGI: tinggi
    elif p_top >= K_SEDANG:                      sedang
    else:                                        rendah
"""
import json
import pathlib

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent

SARAN_TEMPLATE = {
    "RISIKO_TINGGI": "Hasil menunjukkan ciri lesi yang berisiko. Segera periksakan ke dokter spesialis kulit.",
    "PERLU_PEMERIKSAAN": "Hasil belum dapat memastikan lesi jinak. Disarankan memeriksakan lesi ke dokter kulit.",
    "TIDAK_PASTI": "Model masih ragu membedakan jenis lesi. Ambil foto ulang yang lebih jelas atau konsultasikan ke dokter.",
    "RISIKO_RENDAH": "Kemungkinan besar lesi jinak. Pantau perubahan ukuran, warna, dan bentuk (aturan ABCDE).",
    "FOTO_TIDAK_VALID": "Foto kurang memenuhi syarat kualitas. Ambil ulang dengan cahaya cukup, fokus pada lesi, dan jarak dekat.",
}

SARAN_FOTO_TIDAK_VALID = {
    "bukan_foto_kulit": (
        "Gambar tidak terdeteksi sebagai foto close-up kulit. "
        "Upload atau ambil foto jarak dekat langsung pada area kulit yang ingin diperiksa."
    ),
    "tidak_terdeteksi_lesi": (
        "Foto terlihat seperti kulit polos tanpa lesi atau bercak yang jelas. "
        "Arahkan kamera lebih dekat tepat pada lesi/tahi lalat dengan pencahayaan cukup."
    ),
    "blur": "Foto terlalu buram. Ambil ulang dengan fokus tenang pada lesi dan cahaya cukup.",
    "terlalu_gelap": "Foto terlalu gelap. Ambil ulang di tempat yang lebih terang tanpa bayangan menutup lesi.",
    "terlalu_terang": "Foto terlalu terang/silau. Hindari flash terlalu dekat dan ambil ulang.",
    "resolusi_terlalu_kecil": "Resolusi foto terlalu kecil (< 224 px). Gunakan foto dengan resolusi lebih tajam.",
    "format_tidak_valid": "Format gambar tidak valid. Gunakan file JPG/PNG RGB.",
}


# ----------------------------------------------------------------------
# TAHAP 1: Gerbang kualitas foto (sebelum model dijalankan)
# ----------------------------------------------------------------------
def cek_kualitas_foto(img_rgb_uint8, min_side=224, min_lap_var=10.0, min_bright=35.0, max_bright=235.0):
    """Return (valid: bool, alasan: str | None). Input: array RGB uint8 (H, W, 3)."""
    arr = np.asarray(img_rgb_uint8)
    if arr.ndim != 3 or arr.shape[2] < 3:
        return False, "format_tidak_valid"
    h, w = arr.shape[:2]
    if min(h, w) < min_side:
        return False, "resolusi_terlalu_kecil"
    gray = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    mean_bright = float(gray.mean())
    if mean_bright < min_bright:
        return False, "terlalu_gelap"
    if mean_bright > max_bright:
        return False, "terlalu_terang"
    lap = -4.0 * gray[1:-1, 1:-1] + gray[:-2, 1:-1] + gray[2:, 1:-1] + gray[1:-1, :-2] + gray[1:-1, 2:]
    if float(lap.var()) < min_lap_var:
        return False, "blur"
    return True, None


# ----------------------------------------------------------------------
# TAHAP 4: Triase if/else + tingkat keyakinan
# ----------------------------------------------------------------------
class Triage:
    def __init__(self, config_path=HERE / "triage_config.json"):
        self.cfg = json.loads(pathlib.Path(config_path).read_text(encoding="utf-8"))
        self.class_order = list(self.cfg["class_order"])

    def _block(self, mode_inferensi):
        """Ambang mode utama ada di root config; ambang fallback di blok fallback_effnet_only_lr7."""
        if mode_inferensi == "fallback_effnet_only_lr7":
            return self.cfg["fallback_effnet_only_lr7"]
        return self.cfg

    def decide(self, probs, mode_inferensi, malignant_classes=("mel", "bcc", "akiec")):
        """probs: 7 probabilitas terkalibrasi (urutan class_order).
        Return dict: status, risiko_ganas, tingkat_keyakinan, saran, p_top, margin.
        """
        probs = np.asarray(probs, dtype=np.float64).ravel()
        mal_idx = [self.class_order.index(c) for c in malignant_classes]
        risk = float(probs[mal_idx].sum())
        srt = np.sort(probs)
        p_top = float(srt[-1])
        margin = float(srt[-1] - srt[-2])

        block = self._block(mode_inferensi)
        thr = block["thresholds"]
        conf = block["confidence"]

        if risk >= thr["T_TINGGI"]:
            status = "RISIKO_TINGGI"
        elif risk >= thr["T_RENDAH"]:
            status = "PERLU_PEMERIKSAAN"
        elif p_top < thr["C_MIN"]:
            status = "TIDAK_PASTI"
        else:
            status = "RISIKO_RENDAH"

        if p_top >= conf["K_TINGGI"] and margin >= conf["M_TINGGI"]:
            tingkat = "tinggi"
        elif p_top >= conf["K_SEDANG"]:
            tingkat = "sedang"
        else:
            tingkat = "rendah"

        return {
            "status": status,
            "risiko_ganas": risk,
            "tingkat_keyakinan": tingkat,
            "saran": SARAN_TEMPLATE[status],
            "p_top": p_top,
            "margin": margin,
        }

    @staticmethod
    def foto_tidak_valid(alasan):
        kode = alasan or "kualitas_rendah"
        saran = SARAN_FOTO_TIDAK_VALID.get(kode, SARAN_TEMPLATE["FOTO_TIDAK_VALID"])
        return {
            "status": "FOTO_TIDAK_VALID",
            "risiko_ganas": None,
            "tingkat_keyakinan": None,
            "saran": saran,
            "alasan_tidak_valid": kode,
        }
