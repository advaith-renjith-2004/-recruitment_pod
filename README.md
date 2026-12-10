# Podex

A bias-free reverse-recruitment and candidate discovery portal built for college placement cells (modeled around MBCET's Career Guidance & Placement Unit workflow). Instead of making recruiters dig through hundreds of resumes or filter solely by CGPA, they can describe the engineer they need, set hard eligibility cutoffs, and get a ranked shortlist of anonymized unplaced students—complete with role-based access, PWA support, and top-5 fit explanations.

## What's Inside

- **Role-Based Portal & PWA:** Supports separate login views for Company Recruiters, Placement Cell Coordinators (CGPU), and College Administration, packaged as an installable Progressive Web App (`manifest.json` + `sw.js`).
- **Eligibility First:** Filters out already-placed students and enforces strict cutoffs on minimum CGPA, live backlogs, and allowed branches across all seven B.Tech streams before ranking begins.
- **Hybrid Ranking (60/40):** Combines semantic similarity over projects, internships, skills, and publications (60%, using `all-MiniLM-L6-v2` locally with a lightweight lexical fallback in serverless environments) with a merit-trained `RandomForestClassifier` (40%).
- **Bias & Privacy Checks:** Strips demographic and sensitive columns (`age`, `gender`, `university_tier`, `iq`, personal IDs) during data preparation and keeps candidate profiles anonymized (`POD-2027-XXXX`).
- **Top-5 Fit Explanations:** Uses local Ollama (`llama3.2`) when running locally and automatically switches to a rule-based summary on cloud/serverless deployments.
- **Placement Cell Audit View:** Displays cohort stats (capped at 1,000 roster records for fast loading), branch-wise placement breakdowns, model metrics (`models/metrics.json`), kept vs. dropped columns, and a searchable student roster.

## Local Setup & Run

```powershell
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt

# Generate anonymized B.Tech student profiles
.\.venv\Scripts\python data\generate_mock_pod.py

# Download & clean the Kaggle training datasets
.\.venv\Scripts\python data\fetch_data.py

# Train the tabular scorer (saves models/fit_model.joblib & models/metrics.json)
.\.venv\Scripts\python ml\train_scorer.py

# Run tests
.\.venv\Scripts\pytest -v

# Start the portal locally
.\.venv\Scripts\uvicorn backend.main:app --host 127.0.0.1 --port 8000
