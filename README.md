# Pod-Match AI

A local reverse-recruitment portal built for college placement cells (modeled around MBCET's Pod.ai setup). Instead of making recruiters manually dig through hundreds of PDFs or filter solely by CGPA, they can type what kind of engineer they're looking for, set hard eligibility cutoffs, and get a ranked shortlist of anonymized unplaced students with short explanations for the top 5.

## How it works

- **Eligibility first:** Filters out already-placed students and applies strict cutoffs on minimum CGPA, live backlogs, and allowed branches before any ranking runs.
- **Hybrid ranking (60/40):** Combines `all-MiniLM-L6-v2` cosine similarity over each student's projects, internships, skills, and publications (60%) with a `RandomForestClassifier` trained on merit-only Kaggle placement data (40%).
- **Bias checks:** `data/fetch_data.py` pulls the Kaggle datasets and strips demographic/sensitive columns (`age`, `gender`, `university_tier`, `iq`, IDs) before training. Student profiles in `data/mock_pod_students.json` use anonymized `POD-2027-XXX` IDs with zero personal details.
- **Local explanations:** Uses Ollama (`llama3.2`) to summarize why the top 5 candidates fit the job prompt, and falls back to a rule-based summary if Ollama isn't running locally.
- **Admin Audit tab:** Shows cohort stats, branch-wise placement counts, model metrics (`models/metrics.json`), dropped vs. kept dataset columns, and a searchable student roster.

## Setup & Run

```powershell
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt

# Generate 50 anonymized B.Tech student profiles
.\.venv\Scripts\python data\generate_mock_pod.py

# Download & clean the Kaggle training datasets
.\.venv\Scripts\python data\fetch_data.py

# Train the tabular scorer (saves models/fit_model.joblib & models/metrics.json)
.\.venv\Scripts\python ml\train_scorer.py

# Run tests
.\.venv\Scripts\pytest -v

# Start the portal
.\.venv\Scripts\uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000` in your browser. If you have Ollama installed locally with `llama3.2` pulled (`ollama pull llama3.2`), the top-5 explanations will use it automatically; otherwise the built-in fallback handles them.
