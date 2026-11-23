"""TAHAP 3 - ORCHESTRATOR (Logistic Regression).

Tugas modul ini HANYA menghitung 7 probabilitas terkalibrasi dari output model dasar.
Tidak ada aturan if/else triase di sini (lihat triage.py).

Membaca:
  - orchestrator.json       : bobot LR 14 fitur (utama) + fallback LR 7 fitur (EffNet saja)
  - metadata_features.json  : skema 19 kolom one-hot untuk input XGBoost

Hanya butuh numpy (tanpa scikit-learn saat serving).

Contoh:
    orch = Orchestrator()
    meta = orch.validate_and_encode_metadata({"age": 55, "sex": "male", "localization": "back"})
    # meta["feature_vector"] -> dimasukkan ke 5 model XGBoost (di luar modul ini)
    hasil = orch.predict_proba(effnet_logits_5fold, xgb_probs_5fold)   # xgb_probs_5fold=None -> fallback LR 7f
    hasil["probs"], hasil["mode_inferensi"]
"""
import json
import pathlib

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent

MODE_UTAMA = "effnet_xgb_lr14"
MODE_FALLBACK = "fallback_effnet_only_lr7"


def log_softmax(z):
    z = np.asarray(z, dtype=np.float64)
    z_max = z.max(axis=1, keepdims=True)
    return z - (z_max + np.log(np.exp(z - z_max).sum(axis=1, keepdims=True)))


def softmax(z, T=1.0):
    z = np.asarray(z, dtype=np.float64) / float(T)
    z = z - z.max(axis=1, keepdims=True)
    e = np.exp(z)
    return e / e.sum(axis=1, keepdims=True)


class Orchestrator:
    def __init__(self, config_path=HERE / "orchestrator.json", metadata_spec_path=HERE / "metadata_features.json"):
        cfg = json.loads(pathlib.Path(config_path).read_text(encoding="utf-8"))
        self.cfg = cfg
        self.versi_model = cfg["versi_model"]
        self.class_order = list(cfg["class_order"])
        self.malignant_classes = list(cfg["malignant_classes"])
        self.eps = float(cfg["feature_transform"]["eps_prob"])

        self.coef14 = np.asarray(cfg["coef"], dtype=np.float64)
        self.intercept14 = np.asarray(cfg["intercept"], dtype=np.float64)
        self.temp14 = float(cfg["temperature"])

        fb = cfg["fallback_effnet_only_lr7"]
        self.coef7 = np.asarray(fb["coef"], dtype=np.float64)
        self.intercept7 = np.asarray(fb["intercept"], dtype=np.float64)
        self.temp7 = float(fb["temperature"])

        self.metadata_spec = json.loads(pathlib.Path(metadata_spec_path).read_text(encoding="utf-8"))
        rng = cfg.get("metadata_validation", {}).get("age_valid_range", [0.0, 120.0])
        self.age_min, self.age_max = float(rng[0]), float(rng[1])

    # ------------------------------------------------------------------
    # Validasi metadata -> vektor 19 kolom untuk XGBoost / keputusan fallback
    # ------------------------------------------------------------------
    def validate_and_encode_metadata(self, metadata, strict_fallback=False):
        """Return dict: use_fallback_lr7, feature_vector (1, 19) atau None, sanitized, warnings.

        Default (fleksibel): fallback ke LR 7f hanya jika SEMUA metadata kosong/tidak valid.
        strict_fallback=True : fallback jika ADA SATU saja yang kosong/tidak valid.
        """
        spec = self.metadata_spec
        unk = spec.get("unknown_value", "unknown")
        allowed_sex = set(spec["categorical"]["sex"])
        allowed_loc = set(spec["categorical"]["localization"])
        cols = spec["columns"]

        if not metadata or not isinstance(metadata, dict):
            return {
                "use_fallback_lr7": True,
                "feature_vector": None,
                "sanitized": {"age": None, "sex": unk, "localization": unk},
                "warnings": ["metadata kosong; beralih ke " + MODE_FALLBACK],
            }

        warns = []
        valid_fields = 0

        raw_age = metadata.get("age")
        age_val = np.nan
        if raw_age is None or (isinstance(raw_age, str) and raw_age.strip() == ""):
            warns.append("age kosong -> NaN")
        else:
            try:
                a = float(raw_age)
                if np.isfinite(a) and self.age_min < a <= self.age_max:
                    age_val = a
                    valid_fields += 1
                else:
                    warns.append(f"age di luar rentang ({self.age_min:g}, {self.age_max:g}]: {raw_age} -> NaN")
            except (TypeError, ValueError):
                warns.append(f"age bukan angka: {raw_age} -> NaN")

        def _cat(field, allowed):
            nonlocal valid_fields
            raw = metadata.get(field)
            clean = str(raw).strip().lower() if raw is not None else ""
            if not clean:
                warns.append(f"{field} kosong -> {unk}")
                return unk
            if clean in allowed:
                if clean != unk:
                    valid_fields += 1
                return clean
            warns.append(f"{field} tidak dikenal ('{raw}') -> {unk}")
            return unk

        sex_val = _cat("sex", allowed_sex)
        loc_val = _cat("localization", allowed_loc)
        sanitized = {"age": None if np.isnan(age_val) else age_val, "sex": sex_val, "localization": loc_val}

        use_fb = valid_fields < 3 if strict_fallback else valid_fields == 0
        if use_fb:
            warns.append("beralih ke " + MODE_FALLBACK)
            return {"use_fallback_lr7": True, "feature_vector": None, "sanitized": sanitized, "warnings": warns}

        vec = np.zeros((1, len(cols)), dtype=np.float64)
        for j, col in enumerate(cols):
            if col == "age":
                vec[0, j] = age_val
            elif col == f"sex_{sex_val}" or col == f"localization_{loc_val}":
                vec[0, j] = 1.0
        return {"use_fallback_lr7": False, "feature_vector": vec, "sanitized": sanitized, "warnings": warns}

    # ------------------------------------------------------------------
    # Inferensi Logistic Regression
    # ------------------------------------------------------------------
    def predict_proba(self, effnet_logits_5fold, xgb_probs_5fold=None):
        """effnet_logits_5fold: (n_fold, 7) logit dari 5 model EfficientNet.
        xgb_probs_5fold   : (n_fold, 7) probabilitas dari 5 model XGBoost, atau None -> fallback LR 7f.
        Return dict: probs (7,), mode_inferensi, class_order.
        """
        z_eff = np.mean(np.asarray(effnet_logits_5fold, dtype=np.float64), axis=0, keepdims=True)
        lse_eff = log_softmax(z_eff)

        if xgb_probs_5fold is None:
            z = lse_eff @ self.coef7.T + self.intercept7
            probs = softmax(z, self.temp7)[0]
            mode = MODE_FALLBACK
        else:
            p_xgb = np.mean(np.asarray(xgb_probs_5fold, dtype=np.float64), axis=0, keepdims=True)
            x = np.hstack([lse_eff, np.log(np.clip(p_xgb, 0.0, 1.0) + self.eps)])
            z = x @ self.coef14.T + self.intercept14
            probs = softmax(z, self.temp14)[0]
            mode = MODE_UTAMA

        return {"probs": probs, "mode_inferensi": mode, "class_order": self.class_order}
