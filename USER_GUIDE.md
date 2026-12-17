# 📖 Podex AI — Interactive User Guide & Walkthrough

Welcome to **Podex**, the Institutional Placement & Candidate Discovery Engine for **Mar Baselios College of Engineering and Technology (MBCET)**.

This guide walks you through every feature of the portal—whether you are a **Company Recruiter** discovering engineering talent, a **Placement Cell Coordinator (CGPU)** managing student records, or a **College Administrator** auditing placement readiness.

---

## 📑 Table of Contents

1. [Signing In & Role Modes](#1-signing-in--role-modes)
2. [Understanding the Collapsible Sidebar Layout](#2-understanding-the-collapsible-sidebar-layout)
3. [Candidate Search & Role Presets (Recruiters)](#3-candidate-search--role-presets-recruiters)
4. [Eligibility Constraints & Paginated Quick Filters](#4-eligibility-constraints--paginated-quick-filters)
5. [Inspecting Candidate Engineering Depth](#5-inspecting-candidate-engineering-depth)
6. [Shortlisting Pods & Exporting CSV Reports](#6-shortlisting-pods--exporting-csv-reports)
7. [Using the Podex AI Assistant Chatbot](#7-using-the-podex-ai-assistant-chatbot)
8. [Placement Cell (CGPU) & Admin Operations](#8-placement-cell-cgpu--admin-operations)
9. [Installing Podex as a Desktop / Mobile App (PWA)](#9-installing-podex-as-a-desktop--mobile-app-pwa)
10. [Troubleshooting & FAQ](#10-troubleshooting--faq)

---

## 1. Signing In & Role Modes

When you open Podex, you will be presented with the **Role-Based Sign-In Gate**. Select the role that matches your session:

- **Company Recruiter (`Recruiter`):**
  - Focused discovery workspace: Search candidates by job description, filter by eligibility, shortlist pods, chat with Podex AI, and export CSVs.
  - Placement Cell administrative tools and student edit forms are hidden.
- **Placement Cell / CGPU (`CGPU`):**
  - Full access to Recruiter Discovery **plus** Cohort Overview & Audit, Student Record Entry/Edit, and the Searchable Student Roster Explorer.
- **College Administration (`Admin`):**
  - Institutional oversight over cohort placement rates, branch-wise breakdowns, bias-free feature governance, and student record updates.

> **Tip:** You can switch roles anytime without losing your session by clicking the **Switch Role** icon in the bottom-left **Profile Card** of the sidebar, or click **Sign Out** to return to the login gate.

---

## 2. Understanding the Collapsible Sidebar Layout

Podex uses a clean `260px` fixed left sidebar on desktop (which collapses into a slide-out hamburger drawer on mobile/tablet screens):

- **Top — Brand & Workspace:** Shows the **PX** emblem, **Podex** title, and a color-coded **Role Badge** (`Recruiter`, `CGPU`, or `Admin`).
- **Primary Navigation:**
  - `Candidate Search` — Opens the main job description prompt and ranked candidate cards.
  - `Shortlisted Pods` — Displays a live badge showing how many candidates you have shortlisted and jumps directly to your shortlist export bar.
  - `Role Presets` — Expandable list of one-click domain templates (`All B.Tech`, `Embedded`, `Full-Stack`, `GenAI`, `EV`, `Mech`, `Civil`).
  - `Overview & Audit`, `Manage Students`, `Student Roster` — Visible only to **CGPU** and **Admin** roles.
- **Middle — Quick Filters:** Visible when `Candidate Search` is active. Includes CGPA slider, Backlogs toggle, Top-K limit, and paginated Branch checkboxes.
- **Bottom — Status, PWA & Profile:**
  - Live **AI Engine Status** indicator (`Cloud AI: llama-3.3-70b`, `Local AI`, or `Domain + Merit Engine`).
  - **Install Podex App** button (appears when browser PWA install is supported).
  - **Profile Card** with your initials, display name, role, Switch Role button, and **Sign Out** button.

---

## 3. Candidate Search & Role Presets (Recruiters)

1. Navigate to **Candidate Search** in the sidebar.
2. In the main prompt box, describe the role, tech stack, or even a specific **Pod ID**:
   - *Skill / Role example:* `"Looking for an Embedded IoT engineer with STM32, RTOS, and TinyML"`
   - *Short keyword example:* `"app development"` or `"React FastAPI Docker"`
   - *Direct ID lookup:* `"POD-2027-0010"`
3. Click **Run Podex** (or simply pause typing—Podex automatically updates results as you type).
4. **Using Role Presets:** Click **Role Presets** in the sidebar (or the quick preset chips under the prompt box) to auto-populate curated Job Descriptions, recommended CGPA cutoffs, and target branches for common engineering tracks.

---

## 4. Eligibility Constraints & Paginated Quick Filters

In the **Quick Filters** section of the sidebar, you can enforce hard institutional cutoffs *before* ranking begins:

- **Minimum CGPA Slider:** Drag between `0.00` and `10.00` (step `0.25`) to exclude candidates below your cutoff.
- **Live Backlogs Toggle:** Choose `0` (clean record), `≤ 1`, `≤ 2`, or `All`.
- **Candidate Limit (Top-K):** Restrict results to `All`, `Top 5`, `Top 10`, or `Top 25`.
- **Branch Checkboxes (Auto-Paginated):**
  - Displays 4 B.Tech branches per page so the sidebar stays compact with zero manual scrolling clutter.
  - Use the `<` and `>` arrows at the bottom of the branch list (`Branches 1/2`) to flip between pages.
  - Click **All** to select every branch or **Reset** to clear all branches.
- Click the **Reset** icon (`↻`) next to **Quick Filters** to restore default settings (`0.00` CGPA, all backlogs, all branches).

---

## 5. Inspecting Candidate Engineering Depth

Each candidate card is anonymized (`POD-2027-XXXX` and College Register ID) and displays:

- **Rank Pill & Match Index Circle:** Combined **60% Domain Fit + 40% ML Merit** score.
- **Academic & Depth Metrics:** CGPA, Live Backlogs, Closed Backlogs, Projects count, and Internships count.
- **Score Breakdown Bars:** Visual progress bars comparing **Domain Fit %** and **ML Merit %**.
- **AI Match Reasoning:** Plain-English explanation of why the candidate fits your job description.
- **Skill Pills:** Verified technical skills.
- **View Projects & Internships:** Click the card's bottom-left drawer toggle to expand detailed capstone project descriptions and industry internship experiences.

---

## 6. Shortlisting Pods & Exporting CSV Reports

1. Click **Shortlist** on any candidate card you want to interview.
   - The button turns active (`Shortlisted`), and the live count badge next to **Shortlisted Pods** in the sidebar increments immediately.
2. Click **Shortlisted Pods** in the sidebar to jump to the shortlist summary bar.
3. Click **Export Shortlist CSV** (or **Export All CSV** if none are selected) to download a spreadsheet containing Pod ID, College Register ID, Branch, CGPA, Match %, Domain Fit, ML Merit, Live Backlogs, Anonymized Email, and Top Skills.
4. Click **Clear Selection** anytime to reset your shortlist.

---

## 7. Using the Podex AI Assistant Chatbot

Click the **Ask Podex AI** button next to **Run Podex** to open the slide-over AI Assistant drawer:

- **Independent Touch-Friendly Scrolling:** Scrolling inside the chat messages container with a mouse wheel or touchpad is completely isolated from the main page background.
- **Ask Portal & Cohort Questions:**
  - *"Who are you?"*
  - *"How many unplaced students are there?"*
  - *"What branches are available?"*
- **Natural Language Candidate Discovery:**
  - *"Find app development students with no backlogs and CGPA above 7.5"*
  - The AI will reply in clean plain text with top matching Pod IDs and a button to **Apply query to Main Recruiter Page**.
- **Dynamic Follow-Up Suggestion Nuggets:**
  - Below the chat history, Podex AI suggests contextual **Follow-up Suggestions** based on your conversation. Click any nugget chip to send that follow-up query instantly.

---

## 8. Placement Cell (CGPU) & Admin Operations

When signed in as **Placement Cell (CGPU)** or **College Admin**, three additional modules unlock in the sidebar:

### A. Overview & Audit
- View live cohort KPIs: **Registered Pod Students**, **Unplaced Talent Pool**, **Placed Students**, and **Cohort Placement Rate %**.
- Review the **Bias-Free Feature Governance & Audit** panel confirming which demographic features (`Age`, `Gender`, `University Tier`, `IQ`, `Caste`) are permanently stripped and which merit features are active.

### B. Manage Students (Add / Edit & Firestore Sync)
- **Adding a New Student:** Fill in Pod ID (or leave blank to auto-generate), College Register ID, B.Tech Branch, CGPA (`4.00–10.00`), Live/Closed Backlogs, Projects/Internships counts, Placement Status (`Unplaced - Eligible` or `Placed`), and comma-separated Technical Skills, then click **Save Student Record**.
- **Editing an Existing Student:**
  - Click **Edit Details** directly on any candidate card in Recruiter Search, **OR**
  - Click any row / **Edit** button in the **Student Roster** table.
  - The form switches into **Editing Mode**, locks the Pod ID, pre-fills all fields, and saves changes directly to **Firebase Firestore** and the local dataset.

### C. Student Roster Explorer
- Search across all 1,001 student records in real time by **Pod ID**, **College Register ID**, **Branch**, or **Skill**.
- Placement statuses clearly display as **Unplaced - Eligible** or **Placed**.

---

## 9. Installing Podex as a Desktop / Mobile App (PWA)

Podex is built as an installable Progressive Web App:
- **Desktop (Chrome / Edge):** Click **Install Podex App** at the bottom of the left sidebar (or click the install icon in your browser's address bar).
- **Mobile (Android / iOS):** Open the browser menu and select **Add to Home Screen** or **Install App**.

---

## 10. Troubleshooting & FAQ

- **Q: Why does the AI Engine status say `Domain + Merit Engine` instead of `Cloud AI` or `Local AI`?**  
  A: Podex automatically falls back to its fast local semantic + `RandomForest` merit engine whenever cloud API keys or a local Ollama instance (`llama3.2`) are unavailable. All candidate search, filtering, and scoring features remain 100% operational.
- **Q: No candidates appear after I apply a preset or filter.**  
  A: Check the **Quick Filters** in the sidebar—your CGPA cutoff or branch selection may be too restrictive. Click the **Reset (`↻`)** button to restore all branches and set CGPA back to `0.00`.
- **Q: I signed in as a Recruiter and cannot see `Manage Students` or `Overview & Audit`.**  
  A: Those sections are restricted to **Placement Cell (CGPU)** and **College Admin** roles. Use the **Switch Role** button in the sidebar Profile Card to switch to a CGPU or Admin session.
