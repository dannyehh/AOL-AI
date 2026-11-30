"""TAHAP 1 - GERBANG KUALITAS FOTO + CLIP 3-KATEGORI TRANSPARAN.

Memeriksa dua lapis sebelum gambar masuk ke EfficientNet:
  1. Kualitas dasar (dari ORCHESTRATOR/triage.py): resolusi >= 224px, blur Laplacian, kecerahan.
  2. CLIP zero-shot lokal (3 kategori transparan):
       - lesi_kulit  : foto close-up lesi / tahi lalat / bercak kulit (LOLOS)
       - kulit_polos : foto kulit sehat polos tanpa lesi / bercak (TOLAK: tidak_terdeteksi_lesi)
       - bukan_kulit : benda, hewan, dokumen, layar, wajah jarak jauh, pemandangan (TOLAK: bukan_foto_kulit)

Setiap keputusan mengembalikan dict transparan `detail_validasi_foto` berisi skor 3 kategori,
ambang yang dipakai, dan penjelasan singkat bahasa Indonesia.
"""
import io
import pathlib
import sys
import time

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

ROOT = pathlib.Path(__file__).resolve().parent.parent
ORCH_DIR = ROOT / "ORCHESTRATOR (xgboost dan effnet)"
if str(ORCH_DIR) not in sys.path:
    sys.path.insert(0, str(ORCH_DIR))

from triage import cek_kualitas_foto  # noqa: E402  # type: ignore[import-not-found]


def open_image_rgb(src):
    """Buka file gambar (path, bytes, atau stream) menjadi PIL RGB, termasuk dukungan .jxl."""
    try:
        import pillow_jxl  # noqa: F401  # type: ignore
    except ImportError:
        pass

    raw_bytes = None
    if isinstance(src, (bytes, bytearray)):
        raw_bytes = bytes(src)
        pil_src = io.BytesIO(raw_bytes)
    elif hasattr(src, "read"):
        raw_bytes = src.read()
        pil_src = io.BytesIO(raw_bytes)
    else:
        pil_src = src

    try:
        return ImageOps.exif_transpose(Image.open(pil_src)).convert("RGB")
    except (UnidentifiedImageError, OSError) as exc:
        try:
            import imagecodecs  # type: ignore
        except ImportError:
            raise ValueError(f"Format gambar tidak didukung atau file rusak: {exc}") from exc

        try:
            if raw_bytes is None:
                raw_bytes = pathlib.Path(src).read_bytes()
            arr = imagecodecs.imread(raw_bytes)
            return Image.fromarray(arr).convert("RGB")
        except Exception as dec_exc:
            raise ValueError(f"Format gambar tidak dapat didekode: {dec_exc}") from dec_exc


# Prompt ensemble untuk 3 kategori CLIP (max similarity per kategori)
CLIP_PROMPTS = {
    "lesi_kulit": [
        "a close-up dermatology photo of a skin lesion, mole, nevus, or pigmented spot on skin",
        "a dermoscopy medical image of a skin mole, melanoma, keratosis, or basal cell carcinoma",
        "a macro close-up photo of a dark mole, crusty sore, red bump, or skin lesion",
        "multiple brown moles, freckles, or seborrheic keratosis spots on human skin",
    ],
    "kulit_polos": [
        "a close-up photo of plain smooth healthy human skin surface on an arm, hand, palm, or leg",
        "normal bare human skin texture close-up without any mole or dark spot",
        "a close-up photo of an empty human hand, wrist, forearm, or finger skin",
    ],
    "bukan_kulit": [
        "a photo of green grass, plants, leaves, trees, flowers, or outdoor nature scenery",
        "a photo of a brick wall, stone, wood, floor, fabric, furniture, or building surface",
        "a portrait photo of a person showing their face, head, hair, eyes, and shirt",
        "a photo of an everyday object, electronics, keyboard, table, food, or room",
        "a photo of an animal, cat, dog, bird, or pet",
        "a screenshot, diagram, chart, document, paper, or text",
        "a photo of a burn blister, open wound, cut, or bandage on a hand",
    ],
}

SARAN_KHUSUS_GATE = {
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


class PhotoGate:
    """Gerbang kualitas foto dasar + CLIP zero-shot 3-kategori transparan."""

    def __init__(
        self,
        model_name="ViT-B-32",
        pretrained="laion2b_s34b_b79k",
        min_lesi_prob=0.45,
        max_bukan_kulit_prob=0.40,
        max_kulit_polos_prob=0.45,
        device=None,
    ):
        self.model_name = model_name
        self.pretrained = pretrained
        self.min_lesi_prob = float(min_lesi_prob)
        self.max_bukan_kulit_prob = float(max_bukan_kulit_prob)
        self.max_kulit_polos_prob = float(max_kulit_polos_prob)
        self.device = device or "cpu"

        self._loaded = False
        self._model = None
        self._preprocess = None
        self._cat_prompt_embs = {}  # {cat: tensor (N_prompts, D)}
        self._cat_order = ["lesi_kulit", "kulit_polos", "bukan_kulit"]

    def load(self):
        if self._loaded:
            return
        import open_clip
        import torch

        t0 = time.perf_counter()
        model, _, preprocess = open_clip.create_model_and_transforms(
            self.model_name, pretrained=self.pretrained, device=self.device
        )
        model.eval()
        tokenizer = open_clip.get_tokenizer(self.model_name)

        cat_prompt_embs = {}
        with torch.no_grad():
            for cat in self._cat_order:
                tokens = tokenizer(CLIP_PROMPTS[cat]).to(self.device)
                feats = model.encode_text(tokens)
                cat_prompt_embs[cat] = feats / feats.norm(dim=-1, keepdim=True)
            self._cat_prompt_embs = cat_prompt_embs

        self._model = model
        self._preprocess = preprocess
        self._loaded = True
        dt = (time.perf_counter() - t0) * 1000
        print(f"[PhotoGate] CLIP {self.model_name} ({self.pretrained}) siap di {self.device} ({dt:.0f} ms)")

    def _basic_stats(self, img_rgb_uint8):
        arr = np.asarray(img_rgb_uint8)
        h, w = arr.shape[:2]
        gray = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
        lap = -4.0 * gray[1:-1, 1:-1] + gray[:-2, 1:-1] + gray[2:, 1:-1] + gray[1:-1, :-2] + gray[1:-1, 2:]
        return {
            "width": int(w),
            "height": int(h),
            "mean_brightness": round(float(gray.mean()), 1),
            "laplacian_var": round(float(lap.var()), 1),
        }

    def check(self, pil_img: Image.Image, use_clip: bool = True):
        """Jalankan cek kualitas dasar + (opsional) CLIP 3-kategori.

        Return dict:
          - valid (bool)
          - alasan_tidak_valid (str | None)
          - saran_gate (str | None)
          - penjelasan (str)
          - kualitas_dasar (dict)
          - clip (dict | None)
        """
        pil_rgb = pil_img.convert("RGB")
        arr = np.asarray(pil_rgb, dtype=np.uint8)
        stats = self._basic_stats(arr)

        # Lapis 1: cek ukuran, kecerahan, blur (triage.cek_kualitas_foto)
        basic_ok, basic_reason = cek_kualitas_foto(arr)
        if not basic_ok:
            return {
                "valid": False,
                "alasan_tidak_valid": basic_reason,
                "saran_gate": SARAN_KHUSUS_GATE.get(basic_reason, "Foto tidak memenuhi syarat kualitas."),
                "penjelasan": (
                    f"Gagal di cek kualitas dasar ({basic_reason}): "
                    f"ukuran {stats['width']}×{stats['height']} px, kecerahan {stats['mean_brightness']}, "
                    f"ketajaman Laplacian {stats['laplacian_var']}."
                ),
                "kualitas_dasar": stats,
                "clip": None,
            }

        if not use_clip:
            return {
                "valid": True,
                "alasan_tidak_valid": None,
                "saran_gate": None,
                "penjelasan": "Lolos cek kualitas dasar (gerbang CLIP dinonaktifkan secara manual).",
                "kualitas_dasar": stats,
                "clip": {"aktif": False},
            }

        # Lapis 2: CLIP 3-kategori transparan
        import torch

        if not self._loaded:
            self.load()

        x = self._preprocess(pil_rgb).unsqueeze(0).to(self.device)
        with torch.no_grad():
            img_feat = self._model.encode_image(x)
            img_feat = img_feat / img_feat.norm(dim=-1, keepdim=True)
            logit_scale = self._model.logit_scale.exp().clamp(max=100.0)
            cat_logits = []
            matched_prompts = {}
            for cat in self._cat_order:
                sims = (logit_scale * (img_feat @ self._cat_prompt_embs[cat].T))[0]
                best_idx = int(torch.argmax(sims).item())
                cat_logits.append(sims[best_idx])
                matched_prompts[cat] = CLIP_PROMPTS[cat][best_idx]
            logits = torch.stack(cat_logits)
            probs = torch.softmax(logits, dim=-1).cpu().numpy()

        p_lesi = float(probs[0])
        p_polos = float(probs[1])
        p_bukan = float(probs[2])
        skor = {
            "p_lesi_kulit": round(p_lesi, 4),
            "p_kulit_polos": round(p_polos, 4),
            "p_bukan_kulit": round(p_bukan, 4),
        }
        top_cat = self._cat_order[int(np.argmax(probs))]
        ambang = {
            "min_lesi_prob": self.min_lesi_prob,
            "max_kulit_polos_prob": self.max_kulit_polos_prob,
            "max_bukan_kulit_prob": self.max_bukan_kulit_prob,
        }

        # Keputusan transparan 3 kategori
        if p_bukan >= self.max_bukan_kulit_prob or (top_cat == "bukan_kulit" and p_lesi < self.min_lesi_prob):
            alasan = "bukan_foto_kulit"
            penjelasan = (
                f"Ditolak oleh CLIP: skor Bukan Kulit = {p_bukan*100:.1f}% "
                f"(Lesi Kulit = {p_lesi*100:.1f}%, Kulit Polos = {p_polos*100:.1f}%). "
                "Foto tidak terdeteksi sebagai close-up lesi kulit."
            )
            valid = False
        elif p_polos >= self.max_kulit_polos_prob or (top_cat == "kulit_polos" and p_lesi < self.min_lesi_prob):
            alasan = "tidak_terdeteksi_lesi"
            penjelasan = (
                f"Ditolak oleh CLIP: skor Kulit Polos = {p_polos*100:.1f}% "
                f"(Lesi Kulit = {p_lesi*100:.1f}%, Bukan Kulit = {p_bukan*100:.1f}%). "
                "Terdeteksi seperti kulit polos tanpa lesi/bercak yang jelas."
            )
            valid = False
        elif p_lesi < self.min_lesi_prob:
            alasan = "bukan_foto_kulit" if p_bukan >= p_polos else "tidak_terdeteksi_lesi"
            penjelasan = (
                f"Ditolak oleh CLIP: skor Lesi Kulit ({p_lesi*100:.1f}%) di bawah ambang minimum "
                f"{self.min_lesi_prob*100:.0f}% (Kulit Polos = {p_polos*100:.1f}%, Bukan Kulit = {p_bukan*100:.1f}%)."
            )
            valid = False
        else:
            alasan = None
            penjelasan = (
                f"Lolos gerbang kualitas dasar & CLIP: skor Lesi Kulit = {p_lesi*100:.1f}% "
                f"(Kulit Polos = {p_polos*100:.1f}%, Bukan Kulit = {p_bukan*100:.1f}%)."
            )
            valid = True

        return {
            "valid": valid,
            "alasan_tidak_valid": alasan,
            "saran_gate": SARAN_KHUSUS_GATE.get(alasan) if not valid else None,
            "penjelasan": penjelasan,
            "kualitas_dasar": stats,
            "clip": {
                "aktif": True,
                "model": f"{self.model_name} ({self.pretrained})",
                "kategori_tertinggi": top_cat,
                "prompt_terdekat": matched_prompts[top_cat],
                "skor": skor,
                "ambang": ambang,
            },
        }
