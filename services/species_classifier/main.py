"""
Ctrl_Agri - Standalone Python FastAPI Inference Service for Microsoft SpeciesClassification
Repository: https://github.com/microsoft/SpeciesClassification
Model Version: species_classification.2019.12.00 (MIT License)

This FastAPI microservice implements the official preprocessing and ONNX inference pipeline
from Microsoft's `PyTorchClassification/onnx_test_driver.py` and `PyTorchClassification/onnx_export.py`.
When `SPECIES_CLASSIFIER_SERVICE_URL` is set, the Ctrl_Agri Next.js application can proxy requests
to this service, or run the identical ONNX model in-process via `onnxruntime-node`.
"""

import base64
import io
import os
import time
import urllib.request
from contextlib import asynccontextmanager
from typing import Any, Dict, List, Optional

import numpy as np
import onnxruntime as ort
from fastapi import FastAPI, File, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field

MODEL_NAME = "Microsoft AI for Earth Species Classification"
MODEL_VERSION = "species_classification.2019.12.00"
MODEL_ARCH = "EnsembleAverage (InceptionV4 + SE-ResNeXt101)"
REPO_URL = "https://github.com/microsoft/SpeciesClassification"
LICENSE_NAME = "MIT License"

OFFICIAL_ONNX_URL = os.environ.get(
    "SPECIES_CLASSIFICATION_MODEL_URL",
    "https://lilawildlife.blob.core.windows.net/lila-wildlife/models/species_classification/species_classification.2019.12.00.onnx",
)
MODEL_PATH = os.environ.get(
    "SPECIES_CLASSIFICATION_MODEL_PATH",
    "/tmp/species_classification/species_classification.2019.12.00.onnx",
)
DATA_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "data",
    "microsoft_species_classification",
)
CLASSES_PATH = os.path.join(
    DATA_DIR, "species_classification.2019.12.00.classes.txt"
)
COMMON_NAMES_PATH = os.path.join(
    DATA_DIR, "species_classification.2019.12.00.common_names.txt"
)

MODEL_IMAGE_SIZE = 560
MODEL_RESIZE_SIZE = 640
MAX_IMAGE_BYTES = 15 * 1024 * 1024  # 15 MB
MIN_CONFIDENCE = 0.08

state: Dict[str, Any] = {
    "session": None,
    "classes": [],
    "common_names": [],
    "loaded_at": None,
    "load_duration_ms": None,
}


def load_model_and_taxonomy() -> None:
    if state["session"] is not None:
        return
    t0 = time.time()
    os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
    if not os.path.isfile(MODEL_PATH) or os.path.getsize(MODEL_PATH) < 100_000_000:
        urllib.request.urlretrieve(OFFICIAL_ONNX_URL, MODEL_PATH)

    with open(CLASSES_PATH, "r", encoding="utf-8", errors="ignore") as f:
        state["classes"] = [line.strip() for line in f if line.strip()]

    with open(COMMON_NAMES_PATH, "r", encoding="utf-8", errors="ignore") as f:
        state["common_names"] = [line.strip() for line in f.read().splitlines()]

    sess_opts = ort.SessionOptions()
    sess_opts.log_severity_level = 3
    state["session"] = ort.InferenceSession(MODEL_PATH, sess_options=sess_opts)
    state["load_duration_ms"] = round((time.time() - t0) * 1000)
    state["loaded_at"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


@asynccontextmanager
async def lifespan(app: FastAPI):
    load_model_and_taxonomy()
    yield


app = FastAPI(
    title="Ctrl_Agri Microsoft Species Classification Service",
    version=MODEL_VERSION,
    lifespan=lifespan,
)


class IdentifyRequest(BaseModel):
    imageBase64: str = Field(..., min_length=16)
    fileName: Optional[str] = "plant.jpg"
    mimeType: Optional[str] = "image/jpeg"
    topK: int = Field(default=5, ge=1, le=10)


def preprocess_pil_image(img: Image.Image) -> np.ndarray:
    """
    Official preprocessing from Microsoft's PyTorchClassification/onnx_test_driver.py:
    1. Convert to RGB.
    2. Resize so shorter side is MODEL_RESIZE_SIZE = 640 px.
    3. Center crop MODEL_IMAGE_SIZE x MODEL_IMAGE_SIZE (560 x 560).
    4. Convert HWC -> NCHW [1, 3, 560, 560] float32 in [0..255].
    """
    rgb = img.convert("RGB")
    w, h = rgb.size
    if w < 48 or h < 48:
        raise ValueError("Image resolution is too small (<48px).")

    min_side = min(w, h)
    target_w = max(MODEL_IMAGE_SIZE, round(w * MODEL_RESIZE_SIZE / min_side))
    target_h = max(MODEL_IMAGE_SIZE, round(h * MODEL_RESIZE_SIZE / min_side))
    resized = rgb.resize((target_w, target_h), Image.BILINEAR)

    left = (target_w - MODEL_IMAGE_SIZE) // 2
    top = (target_h - MODEL_IMAGE_SIZE) // 2
    cropped = resized.crop(
        (left, top, left + MODEL_IMAGE_SIZE, top + MODEL_IMAGE_SIZE)
    )

    arr = np.asarray(cropped, dtype=np.float32)  # [560, 560, 3]
    nchw = np.transpose(arr, (2, 0, 1))  # [3, 560, 560]
    return np.expand_dims(nchw, axis=0)  # [1, 3, 560, 560]


@app.get("/api/v1/species/health")
def get_health():
    loaded = state["session"] is not None
    return {
        "ok": loaded,
        "status": "ready" if loaded else "error",
        "modelLoaded": loaded,
        "modelName": MODEL_NAME,
        "modelVersion": MODEL_VERSION,
        "modelFilePath": MODEL_PATH,
        "modelFileExists": os.path.isfile(MODEL_PATH),
        "modelFileSizeBytes": os.path.getsize(MODEL_PATH)
        if os.path.isfile(MODEL_PATH)
        else 0,
        "numClasses": len(state["classes"]),
        "loadedAt": state["loaded_at"],
        "loadDurationMs": state["load_duration_ms"],
    }


@app.get("/api/v1/species/model-info")
def get_model_info():
    return {
        "ok": True,
        "modelName": MODEL_NAME,
        "modelVersion": MODEL_VERSION,
        "architecture": MODEL_ARCH,
        "repositoryUrl": REPO_URL,
        "officialWeightsUrl": OFFICIAL_ONNX_URL,
        "license": LICENSE_NAME,
        "totalClasses": len(state["classes"]),
    }


@app.post("/api/v1/species/identify")
async def identify_species(
    payload: Optional[IdentifyRequest] = None,
    file: Optional[UploadFile] = File(default=None),
):
    load_model_and_taxonomy()
    session: ort.InferenceSession = state["session"]
    classes: List[str] = state["classes"]
    common_names: List[str] = state["common_names"]

    raw_bytes: bytes
    top_k = 5
    if file is not None:
        raw_bytes = await file.read()
    elif payload is not None:
        top_k = payload.topK
        b64 = payload.imageBase64.strip()
        if "," in b64 and b64.startswith("data:"):
            b64 = b64.split(",", 1)[1]
        try:
            raw_bytes = base64.b64decode(b64)
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Invalid base64 image data.") from exc
    else:
        raise HTTPException(status_code=400, detail="No image provided.")

    if len(raw_bytes) == 0:
        raise HTTPException(status_code=400, detail="Empty image buffer.")
    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 15MB limit.")

    try:
        pil_img = Image.open(io.BytesIO(raw_bytes))
        input_tensor = preprocess_pil_image(pil_img)
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Invalid or corrupted image file.") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    t0 = time.time()
    input_name = session.get_inputs()[0].name
    output_name = session.get_outputs()[0].name
    outputs = session.run([output_name], {input_name: input_tensor})
    latency_ms = round((time.time() - t0) * 1000)

    probs = outputs[0][0].astype(np.float64)
    top_indices = np.argsort(probs)[-top_k:][::-1].tolist()

    primary_idx = top_indices[0]
    primary_prob = float(probs[primary_idx])
    primary_sci = classes[primary_idx]
    primary_common = (
        common_names[primary_idx]
        if primary_idx < len(common_names) and common_names[primary_idx] != "#n/a"
        else primary_sci
    )

    alternatives = []
    for rank_idx, idx in enumerate(top_indices[1:], start=2):
        sci = classes[idx]
        com = (
            common_names[idx]
            if idx < len(common_names) and common_names[idx] != "#n/a"
            else sci
        )
        prob = float(probs[idx])
        alternatives.append(
            {
                "rank": rank_idx,
                "classIndex": idx,
                "scientificName": sci,
                "commonName": com.title(),
                "confidence": round(prob, 4),
                "confidencePct": round(prob * 100, 2),
                "matchedCropId": None,
            }
        )

    identified = primary_prob >= MIN_CONFIDENCE
    return {
        "ok": True,
        "identified": identified,
        "isPlant": identified,
        "statusMessage": f"Identified {primary_common.title()} ({primary_sci})"
        if identified
        else "Unable to identify this plant confidently. Please upload a clearer photograph.",
        "modelStatus": "identified-botanical-species" if identified else "low-confidence",
        "scientificName": primary_sci if identified else "",
        "commonName": primary_common.title() if identified else "",
        "kannadaName": "",
        "confidence": round(primary_prob, 4),
        "confidencePct": round(primary_prob * 100, 2),
        "classIndex": primary_idx,
        "topAlternatives": alternatives,
        "shortPlantInfo": f"{primary_common.title()} ({primary_sci}) identified by Microsoft SpeciesClassification."
        if identified
        else "Unable to identify this plant confidently. Please upload a clearer photograph.",
        "isSupportedByCtrlAgri": False,
        "matchedCropId": None,
        "matchType": "unsupported-plant" if identified else "unidentified",
        "cropMaintenanceInfo": None,
        "diseaseDetectionNotice": "Species identification is NOT disease detection.",
        "modelInfo": {
            "name": MODEL_NAME,
            "version": MODEL_VERSION,
            "architecture": MODEL_ARCH,
            "inferenceLatencyMs": latency_ms,
            "repositoryUrl": REPO_URL,
            "license": LICENSE_NAME,
        },
        "analyzedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
