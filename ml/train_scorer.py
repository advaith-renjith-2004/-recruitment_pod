"""Train the tabular candidate fit scorer on cleaned Kaggle placement & resume datasets.

Outputs:
- models/fit_model.joblib
- models/metrics.json
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

BASE_DIR = Path(__file__).resolve().parent.parent
PROCESSED_DIR = BASE_DIR / "data" / "processed"
MODELS_DIR = BASE_DIR / "models"
MODEL_PATH = MODELS_DIR / "fit_model.joblib"
METRICS_PATH = MODELS_DIR / "metrics.json"

FEATURE_COLUMNS = [
    "prev_sem_result",
    "cgpa",
    "academic_performance",
    "internships",
    "extra_curricular_score",
    "communication_skills",
    "projects_completed",
]


def student_to_features(student: dict[str, Any]) -> dict[str, float]:
    """Map an anonymized Pod.ai student record onto the trained tabular merit schema."""
    cgpa = float(student.get("cgpa", 7.0))
    sem_cgpa = student.get("semester_cgpa") or [cgpa]
    prev_sem = float(sem_cgpa[-1])
    internships_list = student.get("internships") or []
    projects_list = student.get("projects") or []
    certs_list = student.get("certifications_and_workshops") or []
    pubs_list = student.get("publications") or []
    has_honors = 1 if student.get("honors_or_minor") else 0

    return {
        "prev_sem_result": prev_sem,
        "cgpa": cgpa,
        "academic_performance": float(min(10, max(1, round(cgpa) + has_honors))),
        "internships": float(1 if len(internships_list) > 0 else 0),
        "extra_curricular_score": float(min(10, 3 + 2 * len(certs_list) + 2 * len(pubs_list) + has_honors)),
        "communication_skills": float(min(10, 4 + 2 * len(internships_list) + 2 * len(pubs_list) + (1 if len(projects_list) >= 3 else 0))),
        "projects_completed": float(min(5, len(projects_list) + len(internships_list))),
    }


def load_training_dataframe() -> tuple[pd.DataFrame, pd.Series, dict[str, Any]]:
    placement_csv = PROCESSED_DIR / "placement_factors_cleaned.csv"
    resume_csv = PROCESSED_DIR / "resume_screening_cleaned.csv"

    if not placement_csv.exists():
        raise FileNotFoundError(
            f"Missing cleaned dataset at {placement_csv}. Run 'python data/fetch_data.py' first."
        )

    df_place = pd.read_csv(placement_csv)
    df_place["internships"] = (df_place["internship_experience"].astype(str).str.strip().str.lower() == "yes").astype(int)

    X = df_place[FEATURE_COLUMNS].copy()
    y = df_place["target_hired"].astype(int)

    dataset_info: dict[str, Any] = {
        "primary_dataset": placement_csv.name,
        "primary_rows": int(len(df_place)),
        "primary_positive_rate": round(float(y.mean()), 4),
    }

    if resume_csv.exists():
        df_res = pd.read_csv(resume_csv)
        dataset_info["secondary_dataset"] = resume_csv.name
        dataset_info["secondary_rows"] = int(len(df_res))
        dataset_info["secondary_positive_rate"] = round(float(df_res["target_hired"].mean()), 4)

    return X, y, dataset_info


def evaluate_model(pipeline: Pipeline, X_test: pd.DataFrame, y_test: pd.Series) -> dict[str, float]:
    preds = pipeline.predict(X_test)
    probs = pipeline.predict_proba(X_test)[:, 1]
    return {
        "accuracy": round(float(accuracy_score(y_test, preds)), 4),
        "precision": round(float(precision_score(y_test, preds, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, preds, zero_division=0)), 4),
        "f1": round(float(f1_score(y_test, preds, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, probs)), 4),
    }


def main() -> None:
    X, y, dataset_info = load_training_dataframe()
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=42
    )

    candidates = {
        "RandomForestClassifier": Pipeline(
            steps=[
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler()),
                (
                    "clf",
                    RandomForestClassifier(
                        n_estimators=250,
                        max_depth=8,
                        min_samples_leaf=4,
                        random_state=42,
                        n_jobs=-1,
                    ),
                ),
            ]
        ),
        "GradientBoostingClassifier": Pipeline(
            steps=[
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler()),
                (
                    "clf",
                    GradientBoostingClassifier(
                        n_estimators=150,
                        max_depth=4,
                        learning_rate=0.08,
                        random_state=42,
                    ),
                ),
            ]
        ),
    }

    results: dict[str, dict[str, float]] = {}
    for name, pipe in candidates.items():
        pipe.fit(X_train, y_train)
        results[name] = evaluate_model(pipe, X_test, y_test)
        print(f"[{name}] {results[name]}")

    # Select model with highest F1 + ROC-AUC harmonic preference
    best_name = max(results, key=lambda k: (results[k]["f1"] + results[k]["roc_auc"]) / 2.0)
    best_pipeline = candidates[best_name]
    best_metrics = results[best_name]

    clf = best_pipeline.named_steps["clf"]
    feature_importances = {
        col: round(float(imp), 4)
        for col, imp in sorted(zip(FEATURE_COLUMNS, clf.feature_importances_), key=lambda x: -x[1])
    }

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    artifact = {
        "pipeline": best_pipeline,
        "feature_columns": FEATURE_COLUMNS,
        "model_type": best_name,
    }
    joblib.dump(artifact, MODEL_PATH)

    metrics_payload = {
        "model_type": best_name,
        "feature_columns": FEATURE_COLUMNS,
        "dataset_info": dataset_info,
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "metrics": best_metrics,
        "all_candidates": results,
        "feature_importances": feature_importances,
    }
    with METRICS_PATH.open("w", encoding="utf-8") as f:
        json.dump(metrics_payload, f, indent=2)

    print(f"\nSaved best model ({best_name}) -> {MODEL_PATH}")
    print(f"Saved metrics -> {METRICS_PATH}")
    print(f"Feature importances: {feature_importances}")


if __name__ == "__main__":
    main()
