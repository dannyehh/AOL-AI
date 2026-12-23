# SkinSight — IEEE Paper Figures & Reproducibility Artifacts

This folder contains the English 300-DPI figures, supplementary plots, lesion-grouped data split, and controlled 5-fold benchmark artifacts referenced in our ICIMPACT IEEE manuscript (*SkinSight: A Leakage-Free Multimodal Skin Lesion Screening Pipeline With Zero-Shot Photo Gating and Calibrated Clinical Triage*).

## Dataset Source
Raw dermatoscopic images and clinical metadata are **not** redistributed here. Please download the official **HAM10000** corpus directly from Harvard Dataverse:
- Tschandl, Rosendahl, and Kittler (2018), *The HAM10000 dataset* — DOI: https://doi.org/10.7910/DVN/DBW86T

## Folder Structure

### 1. `figures/` — Manuscript Figures (300 DPI, English)
- `fig1_system_overview.png` — High-level six-stage SkinSight screening workflow.
- `fig2_technical_architecture.png` — Full end-to-end technical architecture (React, NestJS, FastAPI ML-Service, Photo Gate, Base Models, Orchestrator/Fallback, Triage, and Decoupled LLM).
- `fig3_calibration_and_roc.png` — Held-out test reliability diagram (ECE 0.1157 → 0.0203) and ROC curves.
- `fig4_confusion_and_triage.png` — Seven-class confusion matrix and accuracy/coverage across confidence tiers.
- `fig5_cnn_benchmark_effnet_vs_resnet.png` — Controlled 5-fold EfficientNet-B2 vs. ResNet-50 performance and CPU efficiency benchmark.
- `fig6_metadata_and_fusion_analysis.png` — Six-model metadata comparison and learned L2 modality attribution per lesion class.

### 2. `additional_plots/` — Supplementary Comparison Plots
- `07_perbandingan_metamodel_cpu.png` through `10_perbandingan_foto_effnet_vs_resnet.png` (extending plots `01`–`06` already stored in `ORCHESTRATOR (xgboost dan effnet)/plots/`).

### 3. `reproducibility/` — Leakage-Free Split, Benchmark Notebooks & Metric JSONs
- `folds.csv` — Exact lesion-grouped split (`StratifiedGroupKFold` by `lesion_id`, 9,010 OOF + 1,005 held-out test, 0% overlap across folds and test).
  - Content MD5 (`image_id:fold`): `d50d0503d2ff0803eea310540b675567`
- `pembanding-resnet50.ipynb`, `pembanding-lightgbm.ipynb`, `pembanding-tabular-klasik.ipynb` — Controlled 5-fold comparison notebooks run on identical splits.
- `metrics_v3.json`, `metrics_resnet50.json`, `metrics_lgbm.json`, `metrics_tabular_klasik.json`, `xgb_meta_summary.json` — Raw evaluation metrics, 1,000x paired cluster bootstrap 95% CIs, and CPU latency logs.

*(Core Orchestrator weights, calibration parameters, triage thresholds, and OOF/test predictions are located in `ORCHESTRATOR (xgboost dan effnet)/` at the repository root.)*
