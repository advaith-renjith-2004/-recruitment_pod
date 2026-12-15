import { useState } from "react";
import { ScrollLiftCard } from "./ScrollMotionPrimitives";
import {
  SlidersHorizontal,
  RotateCcw,
  Download,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Layers,
  GraduationCap,
  Briefcase,
  CheckCircle2,
  FileSpreadsheet,
  Bot,
  Edit3,
} from "lucide-react";

export const PRESETS = {
  all: {
    label: "All B.Tech Students",
    jd: "",
    cgpa: 0.0,
    backlogs: 10,
    branches: null,
  },
  structural: {
    label: "Structural BIM & Infrastructure",
    jd: "Seeking a Smart Infrastructure & Structural BIM Engineer proficient in ETABS, STAAD.Pro, Autodesk Revit 4D BIM, QGIS flood modeling, and sustainable concrete materials.",
    cgpa: 0.0,
    backlogs: 0,
    branches: ["Civil Engineering"],
  },
  embedded: {
    label: "Embedded IoT & Edge AI",
    jd: "Looking for an Embedded IoT and Edge AI engineer experienced with STM32 or ESP32 firmware, RTOS, MQTT telemetry, KiCad PCB design, and TinyML or computer vision deployment on edge devices.",
    cgpa: 5.0,
    backlogs: 0,
    branches: [
      "Electronics and Communication Engineering",
      "Electrical and Computer Engineering",
      "Electrical and Electronics Engineering",
    ],
  },
  fullstack: {
    label: "Cloud Backend & FastAPI",
    jd: "Hiring a Full-Stack & Cloud Backend Engineer proficient in Python FastAPI, React TypeScript, PostgreSQL, Redis, Docker, and Kubernetes for scalable SaaS microservices.",
    cgpa: 5.0,
    backlogs: 0,
    branches: [
      "Computer Science and Engineering",
      "Computer Science and Engineering (Artificial Intelligence)",
      "Electrical and Computer Engineering",
    ],
  },
  genai: {
    label: "Applied AI / RAG / Vision",
    jd: "Seeking an Applied AI / ML Engineer with hands-on PyTorch, Hugging Face Transformers, RAG pipelines, ONNX/TensorRT optimization, and evaluation harnesses for NLP or computer vision.",
    cgpa: 5.5,
    backlogs: 0,
    branches: [
      "Computer Science and Engineering (Artificial Intelligence)",
      "Computer Science and Engineering",
    ],
  },
  vlsi: {
    label: "VLSI & FPGA Hardware",
    jd: "Looking for a Semiconductor / VLSI Design Engineer skilled in Verilog / SystemVerilog RTL, FPGA prototyping (Xilinx Vivado), UVM verification, and Cadence ASIC physical design.",
    cgpa: 6.0,
    backlogs: 0,
    branches: [
      "Electronics and Communication Engineering",
      "Electrical and Computer Engineering",
    ],
  },
  ev: {
    label: "Power Electronics & EV Systems",
    jd: "Seeking a Power Electronics & Electric Vehicle engineer experienced with MATLAB Simulink motor control, BMS battery management algorithms, CAN bus, and inverter hardware.",
    cgpa: 5.5,
    backlogs: 0,
    branches: [
      "Electrical and Electronics Engineering",
      "Electrical and Computer Engineering",
    ],
  },
  robotics: {
    label: "Robotics & Automation",
    jd: "Hiring a Robotics & Automation Engineer proficient in ROS2 (Robot Operating System), Python/C++ motion planning, Gazebo simulation, kinematics, and sensor fusion.",
    cgpa: 5.0,
    backlogs: 0,
    branches: [
      "Mechanical Engineering",
      "Electronics and Communication Engineering",
      "Electrical and Electronics Engineering",
    ],
  },
};

export function RecruiterView({
  jd,
  setJd,
  activePreset,
  applyPreset,
  minCgpa,
  setMinCgpa,
  maxBacklogs,
  setMaxBacklogs,
  topK,
  setTopK,
  branches,
  selectedBranches,
  setSelectedBranches,
  stats,
  candidates,
  loading,
  runSearch,
  resetFilters,
  onOpenAIChat,
  onEditStudent,
  userRole,
}) {
  const [shortlist, setShortlist] = useState({});
  const [expandedCard, setExpandedCard] = useState(null);

  const toggleShortlist = (id) => {
    setShortlist((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const shortlistedCandidates = candidates.filter((c) => shortlist[c.student_id]);

  const exportCSV = () => {
    const listToExport = shortlistedCandidates.length > 0 ? shortlistedCandidates : candidates;
    if (!listToExport.length) return;

    const headers = [
      "Pod ID",
      "College ID",
      "Branch",
      "CGPA",
      "Match Score %",
      "Domain Fit",
      "ML Merit",
      "Live Backlogs",
      "Anonymized Email",
      "Top Skills",
    ];

    const rows = listToExport.map((c) => [
      c.student_id,
      c.college_id || c.student_id.replace("POD-2027-", "B23EC"),
      `"${c.branch || ""}"`,
      Number(c.cgpa || 0).toFixed(2),
      Math.round(c.match_score || 0),
      Math.round(c.domain_fit_score || 0),
      Math.round(c.ml_merit_score || 0),
      c.live_backlogs ?? 0,
      c.anonymized_email || `${c.student_id.toLowerCase()}@mbcet.ac.in`,
      `"${(c.skills || []).join(", ")}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Podex_MBCET_Shortlist_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleBranchToggle = (branch) => {
    if (selectedBranches.includes(branch)) {
      setSelectedBranches(selectedBranches.filter((b) => b !== branch));
    } else {
      setSelectedBranches([...selectedBranches, branch]);
    }
  };

  const selectAllBranches = () => setSelectedBranches([...branches]);
  const clearAllBranches = () => setSelectedBranches([]);

  return (
    <div className="recruiter-view">
      <ScrollLiftCard className="hero-card" travel={20}>
        <div className="hero-eyebrow">
          <Sparkles className="icon-xs" />
          <span>Reverse Recruitment Engine &bull; Matcher 2.0</span>
        </div>
        <h2 className="hero-title">
          Discover Pre-Screened, Anonymized B.Tech Talent by Engineering Depth
        </h2>
        <div className="prompt-row">
          <textarea
            className="jd-textarea"
            value={jd}
            onChange={(e) => setJd(e.target.value)}
            placeholder="Search any skill, role, or student ID (e.g. 'app development', 'React', 'FastAPI', 'PyTorch', 'BIM', 'POD-2027-0010')..."
          />
          <div className="search-button-group">
            <button className="btn-primary" onClick={runSearch} disabled={loading}>
              {loading ? "Matching..." : "Run Podex"}
            </button>
            <button type="button" className="btn-ai-assistant" onClick={onOpenAIChat}>
              <Bot className="icon-xs" />
              <span>Ask Podex AI</span>
            </button>
          </div>
        </div>
        <div className="preset-row">
          <span className="preset-label">Quick Presets:</span>
          {Object.entries(PRESETS).map(([key, p]) => (
            <button
              key={key}
              type="button"
              className={`preset-chip ${activePreset === key ? "active" : ""}`}
              onClick={() => applyPreset(key)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </ScrollLiftCard>

      <div className="funnel-strip">
        {[
          { num: stats.total, label: "Total Pod Profiles", sub: "MBCET 2027 Cohort" },
          { num: stats.unplaced, label: "Unplaced Talent Pool", sub: "Available Candidates" },
          { num: stats.qualified, label: "Filter Qualified", sub: "Meets Constraints" },
          { num: stats.engine, label: "Ranking Engine", sub: "Hybrid LLM + Merit" },
        ].map((item) => (
          <ScrollLiftCard key={item.label} className="funnel-box" travel={18}>
            <div className="funnel-num">{item.num}</div>
            <div className="funnel-label">{item.label}</div>
            <div className="funnel-sub">{item.sub}</div>
          </ScrollLiftCard>
        ))}
      </div>

      <div className="workspace-layout">
        {/* Eligibility Constraints Sidebar */}
        <aside className="filters-sidebar">
          <div className="sidebar-header">
            <div className="sidebar-title">
              <SlidersHorizontal className="icon-sm" />
              <span>Eligibility Constraints</span>
            </div>
            <button type="button" className="btn-reset" onClick={resetFilters} title="Reset all filters">
              <RotateCcw className="icon-xs" />
              <span>Reset</span>
            </button>
          </div>

          <div className="filter-group">
            <div className="filter-label-row">
              <label>Minimum CGPA Cutoff</label>
              <span className="filter-val mono">{Number(minCgpa).toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="10.0"
              step="0.25"
              value={minCgpa}
              onChange={(e) => setMinCgpa(parseFloat(e.target.value))}
              className="range-input"
            />
          </div>

          <div className="filter-group">
            <label className="filter-label">Max Live Backlogs</label>
            <div className="segmented-control">
              {[
                { label: "0 (Clean)", val: 0 },
                { label: "≤ 1", val: 1 },
                { label: "≤ 2", val: 2 },
                { label: "All", val: 10 },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  className={`segmented-btn ${maxBacklogs === opt.val ? "active" : ""}`}
                  onClick={() => setMaxBacklogs(opt.val)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <label className="filter-label">Candidate Limit (Top-K)</label>
            <div className="segmented-control">
              {[
                { label: "All", val: 0 },
                { label: "Top 5", val: 5 },
                { label: "Top 10", val: 10 },
                { label: "Top 25", val: 25 },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  className={`segmented-btn ${topK === opt.val ? "active" : ""}`}
                  onClick={() => setTopK(opt.val)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <div className="filter-label-row">
              <label>Allowed B.Tech Branches ({selectedBranches.length}/{branches.length})</label>
              <div className="branch-toggle-actions">
                <button type="button" className="btn-link" onClick={selectAllBranches}>All</button>
                <span>&bull;</span>
                <button type="button" className="btn-link" onClick={clearAllBranches}>Clear</button>
              </div>
            </div>
            <div className="branch-checkboxes">
              {branches.map((b) => {
                const shortName = b.replace("B.Tech - ", "");
                const isChecked = selectedBranches.includes(b);
                return (
                  <label key={b} className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleBranchToggle(b)}
                    />
                    <span>{shortName}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Main Candidate Discovery Grid */}
        <section className="candidates-section">
          {/* Floating Shortlist Bar */}
          <div className="shortlist-bar">
            <div className="shortlist-info">
              <FileSpreadsheet className="icon-sm" />
              <span>
                <strong>{shortlistedCandidates.length}</strong> Candidate{shortlistedCandidates.length === 1 ? "" : "s"} Shortlisted
              </span>
            </div>
            <div className="shortlist-actions">
              {shortlistedCandidates.length > 0 && (
                <button
                  type="button"
                  className="btn-link text-muted"
                  onClick={() => setShortlist({})}
                >
                  Clear Selection
                </button>
              )}
              <button type="button" className="btn-export" onClick={exportCSV}>
                <Download className="icon-xs" />
                <span>Export {shortlistedCandidates.length > 0 ? "Shortlist" : "All"} CSV</span>
              </button>
            </div>
          </div>

          {loading ? (
            <div className="loading-state">
              <div className="spinner" />
              <p>Analyzing B.Tech Engineering Depth &amp; Computing Match Scores...</p>
            </div>
          ) : candidates.length === 0 ? (
            <div className="empty-state">
              <h3>No candidates match the selected constraints</h3>
              <p>Try lowering the CGPA cutoff, allowing more backlogs, or broadening branch choices.</p>
              <button type="button" className="btn-secondary" onClick={resetFilters}>
                Reset Constraints
              </button>
            </div>
          ) : (
            <div className="candidates-list">
              {candidates.map((c, idx) => {
                const isShortlisted = !!shortlist[c.student_id];
                const isExpanded = expandedCard === c.student_id;
                const matchPct = Math.round(c.match_score ?? 0);
                const domainScore = Math.round(c.domain_fit_score ?? 0);
                const meritScore = Math.round(c.ml_merit_score ?? 0);

                return (
                  <ScrollLiftCard
                    key={c.student_id || idx}
                    className={`candidate-card ${idx < 3 ? "top-rank" : ""} ${isShortlisted ? "shortlisted" : ""}`}
                    travel={26}
                  >
                    <div className="candidate-card-header">
                      <div className="candidate-meta">
                        <div className="candidate-id-row">
                          <span className={`rank-pill ${idx < 3 ? "top" : ""}`}>#{idx + 1}</span>
                          <span className="pod-id mono">{c.student_id}</span>
                          <span className="college-id mono">({c.college_id || c.student_id.replace("POD-2027-", "B23EC")})</span>
                          <span className="branch-tag">{String(c.branch || "").replace("B.Tech - ", "")}</span>
                        </div>

                        <div className="metrics-row">
                          <span className="metric-chip">CGPA: <strong>{Number(c.cgpa || 0).toFixed(2)}</strong></span>
                          <span className="metric-chip">Live BL: <strong>{c.live_backlogs ?? 0}</strong></span>
                          <span className="metric-chip">Closed BL: <strong>{c.closed_backlogs ?? 0}</strong></span>
                          <span className="metric-chip">Projects: <strong>{c.projects_count ?? (c.projects ? c.projects.length : 0)}</strong></span>
                          <span className="metric-chip">Internships: <strong>{c.internships_count ?? (c.internships ? c.internships.length : 0)}</strong></span>
                        </div>
                      </div>

                      <div className="score-block">
                        <div className="score-circle" style={{ "--pct": matchPct }}>
                          <div className="score-circle-inner">{matchPct}%</div>
                        </div>
                        <span className="score-label">Match Index</span>
                      </div>
                    </div>

                    <div className="score-breakdown">
                      <div className="breakdown-item">
                        <div className="breakdown-label">
                          <span>Domain Fit</span>
                          <span className="mono">{domainScore}%</span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${domainScore}%` }} />
                        </div>
                      </div>
                      <div className="breakdown-item">
                        <div className="breakdown-label">
                          <span>ML Merit</span>
                          <span className="mono">{meritScore}%</span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill merit" style={{ width: `${meritScore}%` }} />
                        </div>
                      </div>
                    </div>

                    {c.match_reasoning && (
                      <div className="ai-reasoning-box">
                        <Sparkles className="icon-xs" />
                        <p>{c.match_reasoning}</p>
                      </div>
                    )}

                    <div className="skills-row">
                      {(c.skills || []).map((s) => (
                        <span key={s} className="skill-pill">{s}</span>
                      ))}
                    </div>

                    {/* Expandable Project & Internship Drawer */}
                    {isExpanded && (
                      <div className="candidate-drawer">
                        <div className="drawer-section">
                          <h4 className="drawer-title">
                            <Layers className="icon-xs" />
                            <span>Featured Projects &amp; Systems</span>
                          </h4>
                          {c.projects && c.projects.length > 0 ? (
                            <ul className="drawer-list">
                              {c.projects.map((proj, pIdx) => (
                                <li key={pIdx}>
                                  <strong>{proj.title || `Project #${pIdx + 1}`}:</strong> {proj.description || proj.tech || JSON.stringify(proj)}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="drawer-empty">{c.projects_count ?? 0} Capstone Projects on record.</p>
                          )}
                        </div>

                        <div className="drawer-section">
                          <h4 className="drawer-title">
                            <Briefcase className="icon-xs" />
                            <span>Internship Experience</span>
                          </h4>
                          {c.internships && c.internships.length > 0 ? (
                            <ul className="drawer-list">
                              {c.internships.map((intern, iIdx) => (
                                <li key={iIdx}>
                                  <strong>{intern.company || `Company #${iIdx + 1}`}:</strong> {intern.role || intern.details || JSON.stringify(intern)}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="drawer-empty">{c.internships_count ?? 0} Industry Internships completed.</p>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="candidate-card-footer">
                      <button
                        type="button"
                        className="btn-drawer-toggle"
                        onClick={() => setExpandedCard(isExpanded ? null : c.student_id)}
                      >
                        {isExpanded ? (
                          <>
                            <span>Hide Details</span>
                            <ChevronUp className="icon-xs" />
                          </>
                        ) : (
                          <>
                            <span>View Projects &amp; Internships</span>
                            <ChevronDown className="icon-xs" />
                          </>
                        )}
                      </button>

                      <div className="footer-right-actions" style={{ display: "flex", gap: "0.5rem" }}>
                        {(userRole === "cgpu" || userRole === "admin") && onEditStudent && (
                          <button
                            type="button"
                            className="btn-edit-action"
                            onClick={() => onEditStudent(c)}
                            title="Edit student details in Placement Cell portal"
                          >
                            <Edit3 className="icon-xs" />
                            <span>Edit Details</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className={`btn-shortlist ${isShortlisted ? "active" : ""}`}
                          onClick={() => toggleShortlist(c.student_id)}
                        >
                          {isShortlisted ? (
                            <>
                              <BookmarkCheck className="icon-xs" />
                              <span>Shortlisted</span>
                            </>
                          ) : (
                            <>
                              <Bookmark className="icon-xs" />
                              <span>Shortlist</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </ScrollLiftCard>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
