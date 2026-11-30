"""Server FastAPI lokal untuk menguji seluruh pipeline ML tanpa FE/BE & tanpa OpenRouter.

Alur per request POST /predict:
  1. photo_gate.py    -> Cek kualitas dasar + CLIP 3-kategori transparan
  2. base_models.py   -> 5 Fold EfficientNet-B2 (.pth) + 5 Fold XGBoost (.json)
  3. orchestrator.py  -> Logistic Regression 14f (utama) atau otomatis Fallback LR 7f
  4. triage.py        -> Standar if/else triase + tingkat keyakinan
  5. pipeline.py      -> Susun JSON final + detail transparansi validasi foto & latency

Jalankan:
  python "coba lokal/server.py"
Lalu buka:
  http://127.0.0.1:8000
"""
import pathlib
import sys
import time
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import HTMLResponse, JSONResponse

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
ORCH_DIR = ROOT / "ORCHESTRATOR (xgboost dan effnet)"
for p in (str(HERE), str(ORCH_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

from base_models import BaseModels  # noqa: E402  # type: ignore[import-not-found]
from photo_gate import PhotoGate, open_image_rgb  # noqa: E402  # type: ignore[import-not-found]
from pipeline import ScreeningPipeline  # noqa: E402  # type: ignore[import-not-found]

photo_gate = PhotoGate()
base_models = BaseModels()
screening_pipe = ScreeningPipeline()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    print("\n=== Memuat model untuk Tes Lokal (tunggu beberapa detik pada start pertama) ===")
    base_models.load()
    photo_gate.load()
    print("=== Semua model siap! Buka http://127.0.0.1:8000 di browser ===\n")
    yield


app = FastAPI(
    title="Tes Lokal Pipeline Skrining Kanker Kulit (CLIP + EffNet + XGBoost + Orchestrator LR + Triase)",
    lifespan=lifespan,
)


@app.get("/", response_class=HTMLResponse)
async def serve_index():
    html_path = HERE / "index.html"
    return HTMLResponse(html_path.read_text(encoding="utf-8"))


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

    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="info")
