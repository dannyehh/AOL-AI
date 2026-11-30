"""TAHAP 2 - MODEL DASAR (5 Fold EfficientNet-B2 + 5 Fold XGBoost Metadata).

Memuat bobot final langsung dari arsip:
  - Hasil2 pake kode effnet super maksimal/final_results.zip -> effnet_fold0..4.pth
  - xgb_results_untuk_orchestrator.zip                       -> xgb_results/xgb_meta_fold0..4.json

Preprocessing citra 100% identik dengan training & inference_config.json:
  PIL RGB -> resize langsung bicubic ke (W=384, H=288) tanpa crop -> /255 -> ImageNet mean/std -> NCHW float32.
"""
import io
import pathlib
import tempfile
import time
import zipfile

import numpy as np
import timm
import torch
import xgboost as xgb
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
EFFNET_ZIP = ROOT / "Hasil2 pake kode effnet super maksimal" / "final_results.zip"
XGB_ZIP = ROOT / "xgb_results_untuk_orchestrator.zip"

IMG_W, IMG_H = 384, 288
NUM_CLASSES = 7
N_FOLDS = 5
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)[:, None, None]
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)[:, None, None]


class BaseModels:
    def __init__(self, device=None):
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        self.eff_models = []
        self.xgb_models = []
        self._loaded = False

    def load(self):
        if self._loaded:
            return
        assert EFFNET_ZIP.exists(), f"Arsip EfficientNet tidak ditemukan: {EFFNET_ZIP}"
        assert XGB_ZIP.exists(), f"Arsip XGBoost tidak ditemukan: {XGB_ZIP}"

        t0 = time.perf_counter()
        with zipfile.ZipFile(EFFNET_ZIP) as ze:
            for k in range(N_FOLDS):
                model = timm.create_model("efficientnet_b2", pretrained=False, num_classes=NUM_CLASSES)
                raw = ze.read(f"effnet_fold{k}.pth")
                ckpt = torch.load(io.BytesIO(raw), map_location=self.device, weights_only=False)
                state = ckpt["model_state_dict"] if isinstance(ckpt, dict) and "model_state_dict" in ckpt else ckpt
                model.load_state_dict(state)
                model.to(self.device).eval()
                self.eff_models.append(model)

        with zipfile.ZipFile(XGB_ZIP) as zx, tempfile.TemporaryDirectory() as tmpdir:
            tmp_path = pathlib.Path(tmpdir)
            for k in range(N_FOLDS):
                fjson = tmp_path / f"xgb_meta_fold{k}.json"
                fjson.write_bytes(zx.read(f"xgb_results/xgb_meta_fold{k}.json"))
                clf = xgb.XGBClassifier()
                clf.load_model(str(fjson))
                self.xgb_models.append(clf)

        self._loaded = True
        dt = (time.perf_counter() - t0) * 1000
        print(f"[BaseModels] 5 EfficientNet-B2 + 5 XGBoost siap di {self.device} ({dt:.0f} ms)")

    def preprocess_image(self, pil_img: Image.Image) -> torch.Tensor:
        im = pil_img.convert("RGB").resize((IMG_W, IMG_H), Image.Resampling.BICUBIC)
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
