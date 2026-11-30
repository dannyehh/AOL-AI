"""TAHAP 2 - MODEL DASAR (5 Fold EfficientNet-B2 + 5 Fold XGBoost Metadata).

Mendukung dua cara pemuatan bobot (otomatis terdeteksi):
  1. Folder langsung (sesuai env.example `MODEL_DIR=./model` pada deploy `apps/ml-service`):
       - env `MODEL_DIR` atau folder `./model` / `./models` berisi `effnet_fold0..4.pth` & `xgb_meta_fold0..4.json`
  2. Arsip zip lokal (untuk pengujian lokal di workspace):
       - env `EFFNET_ZIP` / `Hasil2 pake kode effnet super maksimal/final_results.zip`
       - env `XGB_ZIP`    / `xgb_results_untuk_orchestrator.zip`

Mendukung juga env `HAIR_REMOVAL=1` (default `0` mati, sesuai `preprocessing.py` & training).
Preprocessing citra 100% identik dengan training & `inference_config.json`:
  PIL RGB -> (opsional hair removal jika HAIR_REMOVAL=1) -> resize bicubic (W=384, H=288) -> /255 -> ImageNet norm.
"""
import io
import os
import pathlib
import tempfile
import time
import zipfile

import numpy as np
import timm
import torch
import xgboost as xgb
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent

IMG_W, IMG_H = 384, 288
NUM_CLASSES = 7
N_FOLDS = 5
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)[:, None, None]
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)[:, None, None]


def _candidate_model_dirs(explicit_dir=None):
    dirs = []
    if explicit_dir:
        dirs.append(pathlib.Path(explicit_dir))
    env_dir = os.getenv("MODEL_DIR")
    if env_dir:
        dirs.append(pathlib.Path(env_dir))
    dirs.extend([HERE / "model", HERE / "models"])
    for parent in HERE.parents:
        dirs.extend([parent / "model", parent / "models"])
    seen = set()
    out = []
    for d in dirs:
        if d.exists():
            r = d.resolve()
            if r not in seen:
                seen.add(r)
                out.append(r)
    return out


def _find_upward_file(rel_path: str, env_var: str | None = None) -> pathlib.Path | None:
    if env_var:
        env_val = os.getenv(env_var)
        if env_val and pathlib.Path(env_val).exists():
            return pathlib.Path(env_val).resolve()
    for parent in [HERE, *HERE.parents]:
        cand = parent / rel_path
        if cand.exists():
            return cand.resolve()
    return None


def _maybe_hair_removal(pil_rgb: Image.Image) -> Image.Image:
    if os.getenv("HAIR_REMOVAL", "0").strip().lower() not in {"1", "true", "yes", "on"}:
        return pil_rgb
    try:
        from preprocessing import preprocess as hair_preprocess  # type: ignore[import-not-found]
    except ImportError:
        return pil_rgb
    arr = np.asarray(pil_rgb, dtype=np.uint8)
    cleaned = hair_preprocess(arr, hair_removal=True)
    return Image.fromarray(cleaned)


class BaseModels:
    def __init__(self, device=None, model_dir=None):
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        self.model_dir = model_dir
        self.eff_models = []
        self.xgb_models = []
        self._loaded = False

    def _load_effnet_folds(self, model_dirs):
        for d in model_dirs:
            if all((d / f"effnet_fold{k}.pth").exists() for k in range(N_FOLDS)):
                for k in range(N_FOLDS):
                    model = timm.create_model("efficientnet_b2", pretrained=False, num_classes=NUM_CLASSES)
                    ckpt = torch.load(d / f"effnet_fold{k}.pth", map_location=self.device, weights_only=False)
                    state = ckpt["model_state_dict"] if isinstance(ckpt, dict) and "model_state_dict" in ckpt else ckpt
                    model.load_state_dict(state)
                    model.to(self.device).eval()
                    self.eff_models.append(model)
                return

        eff_zip = _find_upward_file("Hasil2 pake kode effnet super maksimal/final_results.zip", "EFFNET_ZIP")
        if eff_zip is None:
            raise FileNotFoundError(
                "Bobot EfficientNet tidak ditemukan. Taruh effnet_fold0..4.pth di folder ./model "
                "(atau set env MODEL_DIR / EFFNET_ZIP)."
            )
        with zipfile.ZipFile(eff_zip) as ze:
            for k in range(N_FOLDS):
                model = timm.create_model("efficientnet_b2", pretrained=False, num_classes=NUM_CLASSES)
                raw = ze.read(f"effnet_fold{k}.pth")
                ckpt = torch.load(io.BytesIO(raw), map_location=self.device, weights_only=False)
                state = ckpt["model_state_dict"] if isinstance(ckpt, dict) and "model_state_dict" in ckpt else ckpt
                model.load_state_dict(state)
                model.to(self.device).eval()
                self.eff_models.append(model)

    def _load_xgb_folds(self, model_dirs):
        for d in model_dirs:
            if all((d / f"xgb_meta_fold{k}.json").exists() for k in range(N_FOLDS)):
                for k in range(N_FOLDS):
                    clf = xgb.XGBClassifier()
                    clf.load_model(str(d / f"xgb_meta_fold{k}.json"))
                    self.xgb_models.append(clf)
                return

        xgb_zip = _find_upward_file("xgb_results_untuk_orchestrator.zip", "XGB_ZIP")
        if xgb_zip is None:
            raise FileNotFoundError(
                "Bobot XGBoost tidak ditemukan. Taruh xgb_meta_fold0..4.json di folder ./model "
                "(atau set env MODEL_DIR / XGB_ZIP)."
            )
        with zipfile.ZipFile(xgb_zip) as zx, tempfile.TemporaryDirectory() as tmpdir:
            tmp_path = pathlib.Path(tmpdir)
            for k in range(N_FOLDS):
                fjson = tmp_path / f"xgb_meta_fold{k}.json"
                fjson.write_bytes(zx.read(f"xgb_results/xgb_meta_fold{k}.json"))
                clf = xgb.XGBClassifier()
                clf.load_model(str(fjson))
                self.xgb_models.append(clf)

    def load(self):
        if self._loaded:
            return
        t0 = time.perf_counter()
        model_dirs = _candidate_model_dirs(self.model_dir)
        self._load_effnet_folds(model_dirs)
        self._load_xgb_folds(model_dirs)
        self._loaded = True
        dt = (time.perf_counter() - t0) * 1000
        print(f"[BaseModels] 5 EfficientNet-B2 + 5 XGBoost siap di {self.device} ({dt:.0f} ms)")

    def preprocess_image(self, pil_img: Image.Image) -> torch.Tensor:
        im_rgb = _maybe_hair_removal(pil_img.convert("RGB"))
        im = im_rgb.resize((IMG_W, IMG_H), Image.Resampling.BICUBIC)
        arr = np.asarray(im, dtype=np.float32).transpose(2, 0, 1) / 255.0
        arr = (arr - MEAN) / STD
        return torch.from_numpy(arr[None]).to(self.device)

    def predict_effnet_5fold(self, pil_img: Image.Image) -> np.ndarray:
        """Return array shape (5, 7) berisi logit mentah dari 5 fold EfficientNet-B2."""
        if not self._loaded:
            self.load()
        x = self.preprocess_image(pil_img)
        with torch.no_grad():
            logits = [m(x).cpu().numpy()[0] for m in self.eff_models]
        return np.asarray(logits, dtype=np.float64)

    def predict_xgb_5fold(self, feature_vec_1x19: np.ndarray) -> np.ndarray:
        """Return array shape (5, 7) berisi probabilitas dari 5 fold XGBoost."""
        if not self._loaded:
            self.load()
        probs = [clf.predict_proba(feature_vec_1x19)[0] for clf in self.xgb_models]
        return np.asarray(probs, dtype=np.float64)
