"""Praproses citra opsional untuk ml-service: penghapusan rambut (varian DullRazor).

Dinyalakan lewat env HAIR_REMOVAL=1 (default mati), supaya bisa dibandingkan
dengan/tanpa hair removal di set validasi sebelum diputuskan dipakai atau tidak.
Training dan inference harus memakai pengaturan yang sama.
"""

import os
from dataclasses import dataclass

import cv2
import numpy as np


@dataclass(frozen=True)
class HairRemovalConfig:
    kernel_ratio: float = 0.033    # kernel black-hat ~ 3,3% sisi terpendek (15 px pada 450 px)
    threshold: int = 10            # kepekaan: makin kecil makin banyak yang dianggap rambut
    inpaint_radius: int = 3
    dilate_px: int = 1             # lebarkan mask supaya tepi rambut ikut terisi
    max_mask_ratio: float = 0.15   # mask lebih besar dari ini dicurigai salah deteksi, foto dibiarkan


def hair_removal_enabled() -> bool:
    return os.getenv("HAIR_REMOVAL", "0").strip().lower() in {"1", "true", "yes", "on"}


def remove_hair(img_rgb: np.ndarray, cfg: HairRemovalConfig = HairRemovalConfig()) -> tuple[np.ndarray, np.ndarray]:
    """Hapus rambut gelap tipis. Input RGB uint8 (H, W, 3); return (gambar bersih, mask rambut)."""
    gray = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2GRAY)

    k = max(3, int(round(min(gray.shape) * cfg.kernel_ratio)))
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (k, k))
    blackhat = cv2.morphologyEx(gray, cv2.MORPH_BLACKHAT, kernel)

    _, mask = cv2.threshold(blackhat, cfg.threshold, 255, cv2.THRESH_BINARY)
    if cfg.dilate_px > 0:
        size = 2 * cfg.dilate_px + 1
        mask = cv2.dilate(mask, np.ones((size, size), np.uint8))

    if np.count_nonzero(mask) / mask.size > cfg.max_mask_ratio:
        return img_rgb, np.zeros_like(mask)

    clean = cv2.inpaint(img_rgb, mask, cfg.inpaint_radius, cv2.INPAINT_TELEA)
    return clean, mask


def preprocess(img_rgb: np.ndarray, hair_removal: bool | None = None) -> np.ndarray:
    """Titik masuk praproses sebelum resize/normalisasi. hair_removal=None mengikuti env HAIR_REMOVAL."""
    if hair_removal is None:
        hair_removal = hair_removal_enabled()
    if hair_removal:
        img_rgb, _ = remove_hair(img_rgb)
    return img_rgb
