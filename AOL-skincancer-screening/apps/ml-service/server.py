"""FastAPI ML-Service untuk Pipeline Skrining Kanker Kulit (`apps/ml-service`).

Alur per request `POST /predict` (sesuai `arsitektur_pipeline_skrining_v1.1.png` & `docs/architecture.md`):
  1. `photo_gate.py`    -> Cek kualitas piksel (`triage.cek_kualitas_foto`) + CLIP 3-kategori (`ViT-B-32`)
  2. `base_models.py`   -> 5 Fold EfficientNet-B2 (`.pth`) + 5 Fold XGBoost Metadata (`.json`)
  3. `orchestrator.py`  -> Logistic Regression 14 fitur (utama) atau otomatis Fallback LR 7 fitur
  4. `triage.py`        -> Standar if/else triase + tingkat keyakinan + teks saran
  5. `pipeline.py`      -> Susun JSON final kontrak API untuk `apps/api` & `apps/web`

Environment variables opsional (sesuai `env.example`):
  - `ML_SERVICE_PORT` : port server (default `8000`)
  - `ML_SERVICE_HOST` : host server (default `127.0.0.1`, set `0.0.0.0` di Docker)
  - `MODEL_DIR`       : folder bobot `./model` berisi `effnet_fold0..4.pth` & `xgb_meta_fold0..4.json`
  - `ORCH_DIR`        : lokasi modul `ORCHESTRATOR (xgboost dan effnet)` (otomatis terdeteksi jika tidak diset)
  - `HAIR_REMOVAL`    : `0` (default mati, sesuai training) atau `1`
"""
import os
import pathlib
import sys
import time
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import HTMLResponse, JSONResponse

HERE = pathlib.Path(__file__).resolve().parent


def _find_orch_dir() -> pathlib.Path:
    env_dir = os.getenv("ORCH_DIR")
    if env_dir and pathlib.Path(env_dir).exists():
        return pathlib.Path(env_dir).resolve()
    if (HERE / "pipeline.py").exists():
        return HERE
    for parent in HERE.parents:
        cand = parent / "ORCHESTRATOR (xgboost dan effnet)"
        if (cand / "pipeline.py").exists():
            return cand
    return HERE.parent / "ORCHESTRATOR (xgboost dan effnet)"


def _build_screening_pipeline():
    from orchestrator import Orchestrator  # type: ignore[import-not-found]
    from pipeline import ScreeningPipeline  # type: ignore[import-not-found]
    from triage import Triage  # type: ignore[import-not-found]

    model_dir = os.getenv("MODEL_DIR")
    for cand in ([pathlib.Path(model_dir)] if model_dir else []) + [HERE / "model", HERE / "models"]:
        if (
            cand.exists()
            and (cand / "orchestrator.json").exists()
            and (cand / "metadata_features.json").exists()
            and (cand / "triage_config.json").exists()
        ):
            orch = Orchestrator(
                config_path=cand / "orchestrator.json",
                metadata_spec_path=cand / "metadata_features.json",
            )
            tri = Triage(config_path=cand / "triage_config.json")
            return ScreeningPipeline(orchestrator=orch, triage=tri)
    return ScreeningPipeline()


ORCH_DIR = _find_orch_dir()
for p in (str(HERE), str(ORCH_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

from base_models import BaseModels  # noqa: E402  # type: ignore[import-not-found]
from photo_gate import PhotoGate, open_image_rgb  # noqa: E402  # type: ignore[import-not-found]

photo_gate = PhotoGate()
base_models = BaseModels()
screening_pipe = _build_screening_pipeline()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    print("\n=== Memuat model ML-Service Skrining Kanker Kulit ===")
    base_models.load()
    photo_gate.load()
    print("=== Semua model siap menerima request (/health & /predict) ===\n")
    yield


app = FastAPI(
    title="ML-Service Pipeline Skrining Kanker Kulit (CLIP + EffNet-B2 + XGBoost + Orchestrator LR + Triase)",
    lifespan=lifespan,
)


@app.get("/")
async def serve_index():
    html_path = HERE / "index.html"
    if html_path.exists():
        return HTMLResponse(html_path.read_text(encoding="utf-8"))
    return JSONResponse(
        {
            "service": "skin-cancer-ml-service",
            "versi_model": screening_pipe.orchestrator.versi_model,
            "endpoints": ["GET /health", "POST /predict"],
        }
    )


@app.get("/health")
async def health():
    spec = screening_pipe.orchestrator.metadata_spec
    return {
        "status": "ok",
        "ready": bool(base_models._loaded and photo_gate._loaded),
        "device": base_models.device,
        "versi_model": screening_pipe.orchestrator.versi_model,
        "clip_model": f"{photo_gate.model_name} ({photo_gate.pretrained})",
        "metadata_options": {
            "sex": spec["categorical"]["sex"],
            "localization": spec["categorical"]["localization"],
        },
    }


@app.post("/predict")
async def predict(
    image: UploadFile = File(...),
    age: Optional[str] = Form(default=None),
    sex: Optional[str] = Form(default=None),
    localization: Optional[str] = Form(default=None),
    strict_fallback: bool = Form(default=False),
    use_clip: bool = Form(default=True),
):
    t_total = time.perf_counter()
    raw_bytes = await image.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="File gambar kosong.")

    try:
        pil_img = open_image_rgb(raw_bytes)
    except (ValueError, OSError) as exc:
        raise HTTPException(status_code=400, detail=f"File bukan gambar yang valid: {exc}")

    # TAHAP 1: Gerbang kualitas foto + CLIP 3-kategori transparan
    t0 = time.perf_counter()
    gate = photo_gate.check(pil_img, use_clip=use_clip)
    gate_ms = round((time.perf_counter() - t0) * 1000, 1)

    if not gate["valid"]:
        result = screening_pipe.run(
            foto_valid=False,
            alasan_tidak_valid=gate["alasan_tidak_valid"],
        )
        if gate.get("saran_gate"):
            result["saran"] = gate["saran_gate"]
        result["detail_validasi_foto"] = gate
        result["metadata_terpakai"] = None
        result["waktu_ms"] = {
            "photo_gate_ms": gate_ms,
            "effnet_5fold_ms": 0.0,
            "xgb_5fold_ms": 0.0,
            "orchestrator_triage_ms": 0.0,
            "total_ms": round((time.perf_counter() - t_total) * 1000, 1),
        }
        return JSONResponse(result)

    # TAHAP 2A: EfficientNet-B2 (5 fold)
    t1 = time.perf_counter()
    eff_logits = base_models.predict_effnet_5fold(pil_img)
    eff_ms = round((time.perf_counter() - t1) * 1000, 1)

    # TAHAP 2B: Validasi metadata + XGBoost (5 fold) atau otomatis Fallback LR 7f
    t2 = time.perf_counter()
    has_any_param = any(v is not None and str(v).strip() != "" for v in (age, sex, localization))
    meta_payload = {"age": age, "sex": sex, "localization": localization} if has_any_param else None
    meta_res = screening_pipe.orchestrator.validate_and_encode_metadata(
        meta_payload, strict_fallback=strict_fallback
    )
    if meta_res["use_fallback_lr7"]:
        xgb_probs = None
    else:
        xgb_probs = base_models.predict_xgb_5fold(meta_res["feature_vector"])
    xgb_ms = round((time.perf_counter() - t2) * 1000, 1)

    # TAHAP 3 & 4: Orchestrator (LR 14f / Fallback LR 7f) + Standar Triase If/Else
    t3 = time.perf_counter()
    result = screening_pipe.run(
        effnet_logits_5fold=eff_logits,
        xgb_probs_5fold=xgb_probs,
        foto_valid=True,
        metadata_warnings=meta_res["warnings"],
    )
    orch_ms = round((time.perf_counter() - t3) * 1000, 1)

    result["detail_validasi_foto"] = gate
    result["metadata_terpakai"] = meta_res["sanitized"]
    result["waktu_ms"] = {
        "photo_gate_ms": gate_ms,
        "effnet_5fold_ms": eff_ms,
        "xgb_5fold_ms": xgb_ms,
        "orchestrator_triage_ms": orch_ms,
        "total_ms": round((time.perf_counter() - t_total) * 1000, 1),
    }
    return JSONResponse(result)


if __name__ == "__main__":
    import uvicorn

    host = os.getenv("ML_SERVICE_HOST", "127.0.0.1")
    port = int(os.getenv("ML_SERVICE_PORT", "8000"))
    uvicorn.run(app, host=host, port=port, log_level="info")
