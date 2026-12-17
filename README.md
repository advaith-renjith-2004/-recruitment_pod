<div align="center">

<img src="frontend/favicon.png" alt="Podex PX Logo" width="88" height="88" style="border-radius: 18px;" />

# Podex AI v2.0

**Institutional Placement & Candidate Discovery Engine**  
*Reverse-recruitment portal for pre-screened, bias-free, anonymized B.Tech talent discovery — built for MBCET Career Guidance & Placement Unit (CGPU) and Campus Recruiters.*

<br />

![Python](https://img.shields.io/badge/PYTHON-3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FASTAPI-0.100+-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/REACT-18.3+-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![PyTorch](https://img.shields.io/badge/MINILM--L6--V2-SEMANTIC-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)
![Firestore](https://img.shields.io/badge/FIREBASE-FIRESTORE-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)
![Llama 3.3](https://img.shields.io/badge/LLAMA_3.3-70B_AI-FE5800?style=for-the-badge&logo=meta&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-INSTALLABLE-0F766E?style=for-the-badge&logo=pwa&logoColor=white)
![License](https://img.shields.io/badge/LICENSE-MIT-F59E0B?style=for-the-badge)
![Version](https://img.shields.io/badge/VERSION-2.0.0-7C3AED?style=for-the-badge)

<br />

### 📖 [How to Use Podex: Read the Interactive User Guide & Walkthrough →](USER_GUIDE.md)

</div>

---

## ✨ Key Capabilities & Innovation

- **Reverse-Recruitment Discovery:** Instead of sifting through hundreds of PDFs or filtering solely by CGPA, recruiters describe the exact engineering role or skill stack (e.g., *"Embedded IoT with STM32, RTOS, and TinyML"* or *"React, FastAPI, Docker"*) and receive an instant ranked shortlist.
- **Role-Based Collapsible Sidebar Portal:** Clean `260px` left sidebar layout separating **Candidate Search**, **Shortlisted Pods** (with live badge count), **Role Presets**, and **Quick Filters** (with auto-paginated branch lists) for Recruiters—while unlocking **Overview & Audit**, **Manage Students**, and **Student Roster** exclusively for **CGPU** and **Admin** roles.
- **60/40 Hybrid Ranking Engine:**
  - **60% Semantic Domain Fit:** Dense vector embeddings (`all-MiniLM-L6-v2` + lexical & synonym expansion fallback) matching job descriptions against student projects, internships, skills, and publications.
  - **40% ML Merit Score:** Tabular `RandomForestClassifier` trained on academic and technical depth indicators.
- **Podex AI Assistant Drawer:** Built-in conversational AI powered by Cloud Llama 3.3 70B / local Ollama (`llama3.2`) featuring isolated touch-scroll containers, plain-text Q&A about portal metrics, natural-language candidate filtering, and **dynamic follow-up suggestion nuggets**.
- **Strict Bias-Free Demographic Isolation:** Strips sensitive attributes (`age`, `gender`, `university_tier`, `iq`, reservation category) prior to indexing and anonymizes candidate identifiers (`POD-2027-XXXX`).
- **Live Placement Cell CRUD & Firestore Sync:** CGPU coordinators can add or edit student records (CGPA, backlogs, projects, internships, skills, and placement status: `Unplaced - Eligible` / `Placed`) with real-time persistence to Firebase Firestore and local CSV backup.
- **Installable Progressive Web App (PWA):** Includes `manifest.json` and Service Worker (`sw.js`) for one-click desktop and mobile installation.

---

## 🏗️ System Architecture

```text
+-----------------------------------------------------------------------+
|                       Podex Client (React / Vanilla)                  |
|  - Role-Based Sidebar (Recruiter / CGPU / Admin)                      |
|  - Candidate Search + Presets + Paginated Quick Filters               |
|  - Podex AI Chat Drawer (Isolated Scroll + Follow-up Nuggets)         |
+-----------------------------------+-----------------------------------+
                                    |  REST API (/api/*)
                                    v
+-----------------------------------------------------------------------+
|                       FastAPI Backend (backend/main.py)               |
|  - /api/match       -> Eligibility Gate + Hybrid 60/40 Scorer         |
|  - /api/chat        -> Intent Router + Podex AI + Suggestion Nuggets  |
|  - /api/admin/*     -> Cohort Audit Metrics + Firestore/CSV CRUD      |
+-------------------+-------------------------------+-------------------+
                    |                               |
                    v                               v
+-----------------------------------+   +-------------------------------+
|    ML & AI Engine (matcher.py)    |   |   Data & Persistence Layer    |
|  - MiniLM-L6-v2 / Synonym Map     |   |  - Firebase Firestore         |
|  - RandomForestClassifier (.joblib)|   |  - mbcet_cohort_1001.csv      |
|  - Cloud Llama-3.3-70b / Ollama   |   |  - models/metrics.json        |
+-----------------------------------+   +-------------------------------+
```

---

## 👥 Role-Based Access Control

| Role Mode | Access Scope | Visible Sidebar Modules |
| :--- | :--- | :--- |
| **Company Recruiter** (`recruiter`) | Discovery, Eligibility Filtering, Shortlisting, CSV Export, AI Chat | Candidate Search, Shortlisted Pods, Role Presets, Quick Filters |
| **Placement Cell / CGPU** (`cgpu` / `placement`) | Full Recruiter Access + Cohort Governance & Student Record CRUD | All Discovery modules + Overview & Audit, Manage Students, Student Roster |
| **College Admin** (`admin`) | Executive Institutional Oversight, Bias Audits & Roster Management | Full Portal Access |

---

## ⚡ Quickstart & Local Setup

### 1. Clone & Create Virtual Environment
```powershell
git clone <repository-url>
cd POD_generation
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Prepare Cohort Data & Train ML Scorer
```powershell
# Generate anonymized 1,001-student B.Tech dataset
python data\generate_mock_pod.py

# Fetch & clean training datasets
python data\fetch_data.py

# Train the tabular merit scorer (saves models/fit_model.joblib & models/metrics.json)
python ml\train_scorer.py
```

### 3. Build React Frontend & Launch Server
```powershell
cd frontend-react
npm install
npm run build
cd ..

# Start FastAPI server (serves built React SPA at http://127.0.0.1:8000)
uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

### 4. Run Automated Tests
```powershell
pytest -v
```

---

## 📡 Core API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns backend AI engine status (`Cloud AI`, `Ollama`, or `Domain + Merit`) |
| `GET` | `/api/metadata` | Returns available B.Tech branches and cohort metadata |
| `POST` | `/api/match` | Filters unplaced eligible students and returns hybrid-ranked candidates |
| `POST` | `/api/chat` | Handles Podex AI Q&A, natural-language searches, and follow-up nuggets |
| `GET` | `/api/admin/audit` | Returns cohort placement KPIs, branch breakdowns, and bias governance audit |
| `GET` | `/api/admin/students` | Lists anonymized student records for the Placement Cell Roster Explorer |
| `POST` | `/api/admin/students` | Creates or updates a student profile and syncs to Firestore/CSV |

---

## 📄 License

Distributed under the **MIT License**. Built for **Mar Baselios College of Engineering and Technology (MBCET)**.
