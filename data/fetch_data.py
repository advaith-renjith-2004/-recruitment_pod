"""Automated Kaggle dataset ingestion, bias-free column filtering, and Pod.ai mock data setup.

Downloads:
1. rhythmghai/resume-screening-dataset-200k-candidates
2. sahilislam007/college-student-placement-factors-dataset

Copies raw CSVs to data/raw/, strips demographic/sensitive columns, keeps academic/merit
columns dynamically, saves cleaned CSVs + audit metadata to data/processed/, and ensures
data/mock_pod_students.json is present.
"""

from __future__ import annotations

import json
import re
import shutil
from pathlib import Path
from typing import Any

import kagglehub
import pandas as pd

ROOT_DIR = Path(__file__).resolve().parent
RAW_DIR = ROOT_DIR / "raw"
PROCESSED_DIR = ROOT_DIR / "processed"
MOCK_POD_PATH = ROOT_DIR / "mock_pod_students.json"

SENSITIVE_KEYWORDS = {
    "age",
    "gender",
    "sex",
    "race",
    "ethnicity",
    "religion",
    "caste",
    "nationality",
    "university_tier",
    "college_tier",
    "tier",
    "iq",
    "name",
    "first_name",
    "last_name",
    "email",
    "phone",
    "address",
    "city",
    "state",
    "country",
    "zip",
    "marital",
    "dob",
    "birth",
    "candidate_id",
    "student_id",
    "id",
}

MERIT_KEYWORDS = {
    "cgpa",
    "gpa",
    "prev_sem_result",
    "academic_performance",
    "internships",
    "internship",
    "projects",
    "project",
    "programming_languages",
    "languages",
    "skills",
    "skills_score",
    "skill_score",
    "certifications",
    "certification",
    "hackathons",
    "hackathon",
    "research_papers",
    "research",
    "publications",
    "communication_skills",
    "communication",
    "extra_curricular_score",
    "extracurricular",
    "company_type",
    "experience",
    "backlogs",
    "hired",
    "placement",
    "placed",
    "status",
    "shortlisted",
}

TARGET_CANDIDATES = ["hired", "placement", "placed", "placement_status", "shortlisted", "status"]


def normalize_col(name: str) -> str:
    """Normalize arbitrary CSV header names to clean snake_case."""
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "_", str(name).strip().lower()).strip("_")
    return cleaned


def is_sensitive_col(norm_col: str) -> bool:
    if norm_col in SENSITIVE_KEYWORDS:
        return True
    tokens = set(norm_col.split("_"))
    return bool(tokens & {"age", "gender", "sex", "iq", "tier", "race", "ethnicity", "caste", "religion"})


def is_merit_or_target_col(norm_col: str) -> bool:
    if is_sensitive_col(norm_col):
        return False
    if norm_col in MERIT_KEYWORDS:
        return True
    return any(kw in norm_col for kw in MERIT_KEYWORDS)


def normalize_binary_target(series: pd.Series) -> pd.Series:
    """Convert target values (Yes/No, Placed/Not Placed, True/False, 1/0) to 0/1 ints."""
    if pd.api.types.is_numeric_dtype(series):
        return (pd.to_numeric(series, errors="coerce").fillna(0) > 0).astype(int)
    mapped = (
        series.astype(str)
        .str.strip()
        .str.lower()
        .map(
            {
                "1": 1,
                "true": 1,
                "yes": 1,
                "y": 1,
                "hired": 1,
                "placed": 1,
                "selected": 1,
                "shortlisted": 1,
                "0": 0,
                "false": 0,
                "no": 0,
                "n": 0,
                "not hired": 0,
                "not placed": 0,
                "unplaced": 0,
                "rejected": 0,
            }
        )
    )
    return mapped.fillna(0).astype(int)


def copy_csvs_from_kaggle_path(dataset_path: str, prefix: str) -> list[Path]:
    src_root = Path(dataset_path)
    csv_files = sorted(src_root.rglob("*.csv"))
    if not csv_files:
        raise FileNotFoundError(f"No CSV files found in downloaded Kaggle path: {src_root}")
    copied: list[Path] = []
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    for csv_file in csv_files:
        dest = RAW_DIR / f"{prefix}__{csv_file.name}"
        shutil.copy2(csv_file, dest)
        copied.append(dest)
    return copied


def clean_dataset(raw_csv: Path, output_name: str) -> dict[str, Any]:
    df = pd.read_csv(raw_csv)
    original_columns = list(df.columns)
    norm_map = {orig: normalize_col(orig) for orig in original_columns}
    df = df.rename(columns=norm_map)

    kept_cols: list[str] = []
    dropped_cols: list[str] = []
    for col in df.columns:
        if is_merit_or_target_col(col):
            kept_cols.append(col)
        else:
            dropped_cols.append(col)

    # Guarantee at least target column is preserved if present under a slightly different alias
    cleaned_df = df[kept_cols].copy()

    # Standardize target column name to `target_hired` while keeping original normalized column too
    target_col = next((c for c in TARGET_CANDIDATES if c in cleaned_df.columns), None)
    if target_col is None:
        # Fallback: look for any binary-like column with hire/place/select in name
        for c in cleaned_df.columns:
            if any(k in c for k in ("hire", "place", "select", "offer", "outcome")):
                target_col = c
                break

    if target_col is not None:
        cleaned_df["target_hired"] = normalize_binary_target(cleaned_df[target_col])

    # Drop duplicate rows and rows where all merit columns are NaN
    cleaned_df = cleaned_df.dropna(how="all").drop_duplicates().reset_index(drop=True)

    # Impute missing numerics with median and missing categoricals with mode
    for col in cleaned_df.columns:
        if col == "target_hired":
            continue
        if pd.api.types.is_numeric_dtype(cleaned_df[col]):
            median_val = cleaned_df[col].median()
            cleaned_df[col] = cleaned_df[col].fillna(0 if pd.isna(median_val) else median_val)
        else:
            cleaned_df[col] = cleaned_df[col].fillna("Unknown").astype(str).str.strip()

    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    out_csv = PROCESSED_DIR / output_name
    cleaned_df.to_csv(out_csv, index=False)

    print(f"\n[Cleaned] {raw_csv.name} -> {out_csv.name}")
    print(f"  Raw shape: {df.shape} | Cleaned shape: {cleaned_df.shape}")
    print(f"  Kept merit columns ({len(kept_cols)}): {kept_cols}")
    print(f"  Dropped sensitive/non-merit columns ({len(dropped_cols)}): {dropped_cols}")
    if target_col:
        pos_rate = float(cleaned_df["target_hired"].mean())
        print(f"  Target column: '{target_col}' -> 'target_hired' (positive rate: {pos_rate:.2%})")

    return {
        "raw_file": raw_csv.name,
        "processed_file": out_csv.name,
        "raw_rows": int(df.shape[0]),
        "cleaned_rows": int(cleaned_df.shape[0]),
        "raw_columns": original_columns,
        "kept_merit_columns": kept_cols,
        "dropped_columns": dropped_cols,
        "target_column": target_col,
        "positive_rate": round(float(cleaned_df["target_hired"].mean()), 4) if "target_hired" in cleaned_df else None,
    }


def ensure_mock_pod_students() -> None:
    if not MOCK_POD_PATH.exists():
        from data.generate_mock_pod import main as generate_mock_main

        print("\nGenerating data/mock_pod_students.json...")
        generate_mock_main()
    else:
        with MOCK_POD_PATH.open("r", encoding="utf-8") as f:
            records = json.load(f)
        print(f"\nVerified existing {MOCK_POD_PATH.name} ({len(records)} profiles).")


def main() -> None:
    print("Downloading Kaggle datasets via kagglehub...")

    # Dataset 1: Resume Screening Dataset (200k candidates)
    path_resume = kagglehub.dataset_download("rhythmghai/resume-screening-dataset-200k-candidates")
    print("Path to resume dataset files:", path_resume)

    # Dataset 2: College Student Placement Factors Dataset
    path_placement = kagglehub.dataset_download("sahilislam007/college-student-placement-factors-dataset")
    print("Path to placement dataset files:", path_placement)

    resume_csvs = copy_csvs_from_kaggle_path(path_resume, "resume_screening")
    placement_csvs = copy_csvs_from_kaggle_path(path_placement, "placement_factors")

    audit_records: list[dict[str, Any]] = []
    for idx, csv_path in enumerate(resume_csvs):
        suffix = f"_{idx}" if idx > 0 else ""
        audit_records.append(clean_dataset(csv_path, f"resume_screening_cleaned{suffix}.csv"))

    for idx, csv_path in enumerate(placement_csvs):
        suffix = f"_{idx}" if idx > 0 else ""
        audit_records.append(clean_dataset(csv_path, f"placement_factors_cleaned{suffix}.csv"))

    audit_summary_path = PROCESSED_DIR / "audit_summary.json"
    with audit_summary_path.open("w", encoding="utf-8") as f:
        json.dump({"datasets": audit_records}, f, indent=2)
    print(f"\nSaved data bias-removal audit summary -> {audit_summary_path}")

    ensure_mock_pod_students()


if __name__ == "__main__":
    main()
