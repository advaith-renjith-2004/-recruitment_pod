<div align="center">

<img src="frontend/favicon.png" alt="Podex PX Logo" width="88" height="88" style="border-radius: 18px;" />

# Podex AI v2.0

**Institutional Placement & Candidate Discovery Engine**  
*Reverse-recruitment portal for pre-screened, bias-free, anonymized B.Tech talent discovery — built for Career Guidance & Placement Unit (CGPU) and Campus Recruiters.*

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
### 🔗 [GitHub Repository: advaith-renjith-2004/-recruitment_pod →](https://github.com/advaith-renjith-2004/-recruitment_pod)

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

```mermaid
flowchart TD
    User((Portal User)) -->|opens portal| LoginGate["Role-Based Sign-In Gate<br/>LoginScreen.jsx / LoginModal.jsx"]

    subgraph CLIENT["FRONTEND PORTAL (React SPA & Vanilla PWA)"]
        AppShell["App Shell & Session<br/>App.jsx / app.js"]
        Sidebar["Collapsible Sidebar<br/>Sidebar.jsx"]
        LoginGate -->|Recruiter / CGPU / Admin| AppShell
        AppShell -->|renders navigation| Sidebar
    end

    subgraph RECRUITER_FLOW["RECRUITER & AI WORKFLOWS"]
        RecruiterView["Candidate Search & Presets<br/>RecruiterView.jsx"]
        QuickFilters["Paginated Quick Filters<br/>CGPA / Backlogs / Branches"]
        Shortlist["Shortlisted Pods & CSV Export<br/>Export Shortlist"]
        AIChat["Podex AI Chat Drawer<br/>AIChatDrawer.jsx"]
    end

    subgraph ADMIN_FLOW["PLACEMENT CELL & ADMIN"]
        AdminAudit["Overview & Bias Audit<br/>AdminView.jsx"]
        ManageStudents["Manage Students Form<br/>Add / Edit Records"]
        StudentRoster["Searchable Student Roster<br/>1,001 Anonymized Pods"]
    end

    Sidebar -->|Recruiter / All Roles| RecruiterView
    Sidebar -->|applies constraints| QuickFilters
    Sidebar -->|jumps to export| Shortlist
    RecruiterView -->|Ask Podex AI| AIChat
    Sidebar -->|CGPU & Admin Only| AdminAudit
    Sidebar -->|CGPU & Admin Only| ManageStudents
    Sidebar -->|CGPU & Admin Only| StudentRoster

    subgraph BACKEND["FASTAPI SERVER (backend/main.py)"]
        MatchAPI["POST /api/match<br/>Eligibility Gate + 60/40 Ranker"]
        ChatAPI["POST /api/chat<br/>Intent Router + Follow-up Nuggets"]
        AdminAPI["GET/POST /api/admin/*<br/>Cohort Audit & Student CRUD"]
        HealthAPI["GET /api/health & /api/metadata<br/>Engine & Branch Telemetry"]
    end

    RecruiterView -->|JD & filters| MatchAPI
    QuickFilters -->|live re-query| MatchAPI
    AIChat -->|natural language query| ChatAPI
    AdminAudit -->|fetch metrics| AdminAPI
    ManageStudents -->|upsert pod record| AdminAPI
    StudentRoster -->|fetch roster| AdminAPI
    AppShell -->|startup check| HealthAPI

    subgraph ENGINE_DATA["ML ENGINE & PERSISTENCE LAYER"]
        Matcher["Hybrid Match Engine<br/>backend/matcher.py"]
        Semantic["Semantic Embeddings<br/>MiniLM-L6-v2 + Synonym Map"]
        MeritModel["Tabular Merit Scorer<br/>RandomForestClassifier .joblib"]
        LLM["Cloud Llama 3.3 70B<br/>or Local Ollama"]
        Firestore[("Firebase Firestore<br/>pod_students collection")]
        CSVData[("Cohort CSV & Metrics<br/>mbcet_cohort_1001.csv")]
    end

    MatchAPI -->|scores candidates| Matcher
    Matcher -->|60% domain fit| Semantic
    Matcher -->|40% merit score| MeritModel
    ChatAPI -->|generates Q&A & nuggets| LLM
    ChatAPI -->|candidate lookup| Matcher
    AdminAPI -->|durable upsert & sync| Firestore
    AdminAPI -->|local backup write| CSVData
    Matcher -->|loads cohort| CSVData
```

---

## 📁 Project Structure

```text
POD_generation/
├── backend/                               # FastAPI Python Backend & ML Services
│   ├── __init__.py
│   ├── app.py                             # Legacy/standalone FastAPI app module
│   ├── firebase_store.py                  # Google Cloud Firestore client & pod_students CRUD helper
│   ├── main.py                            # Primary FastAPI entrypoint (API routes, SPA serving, Firestore sync)
│   ├── matcher.py                         # Hybrid 60/40 matching engine, synonym expansion & AI chat router
│   └── schemas.py                         # Pydantic request/response schemas
├── data/                                  # Datasets & Cohort Generation Scripts
│   ├── processed/                         # Bias-stripped cleaned datasets & audit_summary.json
│   ├── raw/                               # Raw source datasets
│   ├── fetch_data.py                      # Dataset download & sensitive-column stripping pipeline
│   ├── generate_mock_pod.py               # Anonymized 1,001-student MBCET cohort generator
│   ├── mbcet_cohort_1001.csv              # Active 1,001-student cohort dataset
│   └── mock_pod_students.json             # Structured JSON student profiles
├── frontend/                              # Vanilla JS PWA Fallback & Shared Assets
│   ├── icons/                             # PWA app icons
│   ├── app.js                             # Vanilla portal logic, role access & paginated filters
│   ├── favicon.png                        # Podex PX emblem
│   ├── index.html                         # Collapsible sidebar portal HTML
│   ├── manifest.json                      # PWA install manifest
│   ├── styles.css                         # Institutional design system & sidebar layout styles
│   └── sw.js                              # Offline service worker
├── frontend-react/                        # Primary React + Vite Frontend SPA
│   ├── public/                            # Static PWA assets (favicon.png, manifest.json, sw.js)
│   ├── src/
│   │   ├── components/
│   │   │   ├── AdminView.jsx              # Placement Cell KPIs, bias audit, student CRUD & roster table
│   │   │   ├── AIChatDrawer.jsx           # Isolated-scroll AI chat drawer with follow-up nuggets
│   │   │   ├── LoginModal.jsx             # Quick role-switcher modal
│   │   │   ├── LoginScreen.jsx            # Multi-role sign-in gate (Recruiter / CGPU / Admin)
│   │   │   ├── RecruiterView.jsx          # JD prompt, paginated candidate cards & CSV shortlist export
│   │   │   ├── ScrollMotionPrimitives.jsx # Scroll-lift card animation primitives
│   │   │   ├── Sidebar.jsx                # Role-based collapsible sidebar & paginated branch filters
│   │   │   └── SmoothScrollProvider.jsx   # Lenis smooth-scroll provider with region isolation
│   │   ├── App.jsx                        # Root application state & role-based routing
│   │   ├── main.jsx                       # React DOM mount
│   │   └── styles.css                     # Complete React portal, sidebar & chat drawer styles
│   ├── index.html                         # Vite HTML entry
│   ├── package.json                       # React, Lucide, Lenis & Vite dependencies
│   └── vite.config.js                     # Vite bundler configuration
├── ml/                                    # Machine Learning Training Pipeline
│   └── train_scorer.py                    # Trains RandomForestClassifier & exports metrics.json
├── models/                                # Trained ML Artifacts
│   ├── fit_model.joblib                   # Serialized tabular merit scorer
│   └── metrics.json                       # Model evaluation metrics (accuracy, F1, ROC-AUC)
├── tests/                                 # Automated Test Suite
│   ├── test_firestore.py                  # Firestore sync, upsert & route backwards-compatibility tests
│   └── test_matcher.py                    # Dataset integrity & matching engine tests
├── pyproject.toml                         # Python project config & pytest/Vercel entrypoint
├── requirements.txt                       # Python backend & ML dependencies
├── USER_GUIDE.md                          # Step-by-step interactive user guide & walkthrough
├── vercel.json                            # Vercel serverless deployment configuration
└── README.md                              # Project overview, architecture & setup documentation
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
git clone https://github.com/advaith-renjith-2004/-recruitment_pod.git
cd -recruitment_pod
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

Distributed under the **MIT License**.
