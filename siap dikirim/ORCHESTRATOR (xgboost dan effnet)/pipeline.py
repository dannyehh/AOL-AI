"""PENGHUBUNG - menyusun JSON hasil akhir untuk backend/frontend (dokumen bagian 10).

Alur (sesuai arsitektur_pipeline_skrining_v1.1.png):
    triage.cek_kualitas_foto()        -> TAHAP 1 gerbang foto (if/else)
    model dasar EffNet + XGBoost      -> TAHAP 2 (dijalankan di ml-service, di luar folder ini)
    Orchestrator.predict_proba()      -> TAHAP 3 orchestrator (orchestrator.py)
    Triage.decide()                   -> TAHAP 4 standar if/else (triage.py)

Contoh:
    from pipeline import ScreeningPipeline
    pipe = ScreeningPipeline()
    meta = pipe.orchestrator.validate_and_encode_metadata(form_metadata)
    xgb_probs = None if meta["use_fallback_lr7"] else [m.predict_proba(meta["feature_vector"])[0] for m in xgb_models]
    hasil_json = pipe.run(effnet_logits_5fold, xgb_probs, image_rgb=img, metadata_warnings=meta["warnings"])
"""
import numpy as np

from orchestrator import Orchestrator
from triage import Triage, cek_kualitas_foto

CLASS_NAMES_ID = {
    "akiec": "Keratosis aktinik / karsinoma intraepitel",
    "bcc": "Karsinoma sel basal",
    "bkl": "Lesi mirip keratosis jinak",
    "df": "Dermatofibroma",
    "mel": "Melanoma",
    "nv": "Nevus melanositik (tahi lalat)",
    "vasc": "Lesi vaskular",
}
DISCLAIMER_TETAP = "Alat bantu skrining, bukan diagnosis. Konsultasikan dengan dokter."
CATATAN_KELAS_TERATAS = "Informasi tambahan saja; keputusan rujukan ditentukan oleh status triase dan risiko_ganas."


class ScreeningPipeline:
    def __init__(self, orchestrator=None, triage=None):
        self.orchestrator = orchestrator or Orchestrator()
        self.triage = triage or Triage()
        assert self.orchestrator.class_order == self.triage.class_order, "class_order orchestrator != triage"

    def run(self, effnet_logits_5fold=None, xgb_probs_5fold=None, image_rgb=None,
            foto_valid=None, alasan_tidak_valid=None, metadata_warnings=None):
        versi = self.orchestrator.versi_model

        # TAHAP 1: gerbang foto
        if foto_valid is None and image_rgb is not None:
            foto_valid, alasan_tidak_valid = cek_kualitas_foto(image_rgb)
        if foto_valid is False:
            t = self.triage.foto_tidak_valid(alasan_tidak_valid)
            return {
                "status": t["status"],
                "risiko_ganas": None,
                "tingkat_keyakinan": None,
                "saran": t["saran"],
                "mode_inferensi": None,
                "kelas_teratas": None,
                "nama_kelas": None,
                "kategori": None,
                "top_3_kelas": [],
                "probabilitas": {},
                "catatan_kelas_teratas": None,
                "alasan_tidak_valid": t["alasan_tidak_valid"],
                "validasi_metadata": metadata_warnings or [],
                "disclaimer": DISCLAIMER_TETAP,
                "versi_model": versi,
            }

        # TAHAP 3: orchestrator -> 7 probabilitas
        orch = self.orchestrator.predict_proba(effnet_logits_5fold, xgb_probs_5fold)
        probs, mode = orch["probs"], orch["mode_inferensi"]
        classes = orch["class_order"]
        mal = self.orchestrator.malignant_classes

        # TAHAP 4: standar if/else
        t = self.triage.decide(probs, mode, malignant_classes=mal)

        order = np.argsort(-probs)
        top_cls = classes[int(order[0])]
        top_3 = [
            {
                "kelas": classes[int(i)],
                "nama_kelas": CLASS_NAMES_ID[classes[int(i)]],
                "kategori": "ganas" if classes[int(i)] in mal else "jinak",
                "probabilitas": round(float(probs[int(i)]), 3),
            }
            for i in order[:3]
        ]

        return {
            "status": t["status"],
            "risiko_ganas": round(t["risiko_ganas"], 3),
            "tingkat_keyakinan": t["tingkat_keyakinan"],
            "saran": t["saran"],
            "mode_inferensi": mode,
            "kelas_teratas": top_cls,
            "nama_kelas": CLASS_NAMES_ID[top_cls],
            "kategori": "ganas" if top_cls in mal else "jinak",
            "top_3_kelas": top_3,
            "probabilitas": {c: round(float(probs[i]), 3) for i, c in enumerate(classes)},
            "catatan_kelas_teratas": CATATAN_KELAS_TERATAS,
            "alasan_tidak_valid": None,
            "validasi_metadata": metadata_warnings or [],
            "disclaimer": DISCLAIMER_TETAP,
            "versi_model": versi,
        }
