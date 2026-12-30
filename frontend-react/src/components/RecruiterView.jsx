import { useState, useEffect, useMemo, useRef } from "react";
import { ScrollLiftCard, PodexReveal } from "./ScrollMotionPrimitives";
import { isTaskCompleted } from "../utils/hrTasks";
import {
  SlidersHorizontal,
  RotateCcw,
  Download,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Layers,
  GraduationCap,
  Briefcase,
  CheckCircle2,
  FileSpreadsheet,
  Bot,
  Edit3,
  Send,
  ClipboardList,
  ArrowRight,
  X,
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

function AssignedTaskBanner({ task, onApplySpecs }) {
  if (!task) return null;

  return (
    <div className="assigned-task-banner">
      <div className="task-banner-left">
        <ClipboardList className="icon-sm text-accent" />
        <div>
          <strong>HR Task Assigned:</strong> {task.title}
          <span className="task-banner-sub">
            Target: {task.targetCount ?? task.targetCandidates ?? task.target} Candidates &bull; Min CGPA: {task.minCgpa} &bull; Max BL: {task.maxBacklogs}
          </span>
        </div>
      </div>
      {onApplySpecs && (
        <button
          type="button"
          className="btn-primary btn-xs"
          onClick={() => onApplySpecs(task)}
        >
          <span>Apply Task Specs</span>
          <ArrowRight className="icon-xs" />
        </button>
      )}
    </div>
  );
}

export function RecruiterView({
  jd,
  setJd,
  minCgpa = 0,
  maxBacklogs = 10,
  selectedBranches = null,
  activePreset,
  applyPreset,
  shortlist,
  setShortlist,
  submittedCandidateIds,
  stats,
  candidates,
  loading,
  runSearch,
  resetFilters,
  onOpenAIChat,
  onEditStudent,
  userRole,
  activeTasks = [],
  completedTaskIds = new Set(),
  submittedCountsByTask = {},
  onSubmitShortlistToHr,
  onApplyTask,
}) {
  const [expandedCard, setExpandedCard] = useState(null);
  const [candidatePage, setCandidatePage] = useState(0);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submissionNote, setSubmissionNote] = useState("");
  const [submissionSuccess, setSubmissionSuccess] = useState(false);
  const [submittingShortlist, setSubmittingShortlist] = useState(false);
  const [submissionError, setSubmissionError] = useState("");
  const candidatesScrollRef = useRef(null);

  const activeTask = activeTasks.find(
    (t) => !isTaskCompleted(t, completedTaskIds, submittedCountsByTask)
  );

  const verifiedCandidates = useMemo(() => {
    const safeMinCgpa = Number.isFinite(Number(minCgpa)) ? Number(minCgpa) : 0;
    const safeMaxBacklogs = Number.isFinite(Number(maxBacklogs)) ? Number(maxBacklogs) : 10;
    const allowedSet = Array.isArray(selectedBranches)
      ? new Set(
          selectedBranches.flatMap((b) => {
            const trimmed = String(b || "").trim().toLowerCase();
            return trimmed ? [trimmed, trimmed.replace(/^b\.tech\s*-\s*/i, "")] : [];
          })
        )
      : null;

    return (Array.isArray(candidates) ? candidates : []).filter((c) => {
      const pid = String(c?.student_id || c?.pod_id || "").trim();
      if (pid && submittedCandidateIds?.has(pid)) return false;
      const cgpaVal = Number(c?.cgpa ?? 0);
      if (!Number.isFinite(cgpaVal) || cgpaVal < safeMinCgpa) return false;
      const liveBl = Number(c?.live_backlogs ?? 0);
      if (Number.isFinite(liveBl) && liveBl > safeMaxBacklogs) return false;
      if (allowedSet !== null) {
        const rawBranch = String(c?.branch || "").trim().toLowerCase();
        const shortBranch = rawBranch.replace(/^b\.tech\s*-\s*/i, "");
        if (!allowedSet.has(rawBranch) && !allowedSet.has(shortBranch)) {
          return false;
        }
      }
      return true;
    });
  }, [candidates, minCgpa, maxBacklogs, selectedBranches, submittedCandidateIds]);

  const CANDIDATES_PER_PAGE = 15;
  const totalCandidatePages = Math.max(1, Math.ceil(verifiedCandidates.length / CANDIDATES_PER_PAGE));

  useEffect(() => {
    setCandidatePage(0);
  }, [jd, minCgpa, maxBacklogs, selectedBranches, activeTask?.id, verifiedCandidates.length]);

  const paginatedCandidates = verifiedCandidates.slice(
    candidatePage * CANDIDATES_PER_PAGE,
    (candidatePage + 1) * CANDIDATES_PER_PAGE
  );

  const handlePageChange = (nextPage) => {
    setCandidatePage(nextPage);
    candidatesScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleShortlist = (id) => {
    if (submittedCandidateIds?.has(id)) return;
    setShortlist((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const shortlistedCandidates = verifiedCandidates.filter((c) => shortlist[c.student_id]);

  const exportCSV = () => {
    const listToExport = shortlistedCandidates.length > 0 ? shortlistedCandidates : verifiedCandidates;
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
      c.anonymized_email || `${c.student_id.toLowerCase()}@college.edu`,
      `"${(c.skills || []).join(", ")}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Podex_College_Shortlist_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleConfirmSubmitToHr = async (e) => {
    e.preventDefault();
    if (!onSubmitShortlistToHr || submittingShortlist) return;
    setSubmittingShortlist(true);
    setSubmissionError("");
    try {
      const result = await onSubmitShortlistToHr({
        candidates: shortlistedCandidates,
        note: submissionNote.trim(),
        taskId: activeTask?.id || null,
        taskTitle: activeTask?.title || "General Candidate Search",
      });
      if (result && result.ok === false) {
        setSubmissionError(result.error || "Failed to submit shortlist to HR.");
        return;
      }
      setShortlist({});
      setShowSubmitModal(false);
      setSubmissionNote("");
      setSubmissionSuccess(true);
      setTimeout(() => setSubmissionSuccess(false), 5000);
    } finally {
      setSubmittingShortlist(false);
    }
  };

  return (
    <div className="recruiter-view">
      {/* Recruiter Assigned Task Banner */}
      {userRole === "recruiter" && activeTask ? (
        <AssignedTaskBanner task={activeTask} onApplySpecs={onApplyTask} />
      ) : null}

      {submissionSuccess && (
        <div className="feedback-alert success" style={{ marginBottom: "1rem" }}>
          <CheckCircle2 className="icon-sm" />
          <span>Successfully submitted shortlist package to HR Manager! HR will review and approve.</span>
        </div>
      )}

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
          { num: stats.total, label: "Total Pod Profiles", sub: "College 2027 Cohort" },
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

      <PodexReveal className="workspace-fullwidth">
        {/* Main Candidate Discovery Grid */}
        <section className="candidates-section">
          {/* Floating Shortlist Bar */}
          <div id="shortlistBar" className="shortlist-bar">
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
              {userRole === "recruiter" ? (
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  disabled={shortlistedCandidates.length === 0}
                  onClick={() => setShowSubmitModal(true)}
                  title="Submit shortlisted candidate package directly to HR Manager"
                >
                  <Send className="icon-xs" />
                  <span>Submit Shortlist to HR ({shortlistedCandidates.length})</span>
                </button>
              ) : (
                <button type="button" className="btn-export" onClick={exportCSV}>
                  <Download className="icon-xs" />
                  <span>Export {shortlistedCandidates.length > 0 ? "Shortlist" : "All"} CSV</span>
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="loading-state">
              <div className="spinner" />
              <p>Analyzing B.Tech Engineering Depth &amp; Computing Match Scores...</p>
            </div>
          ) : verifiedCandidates.length === 0 ? (
            <div className="empty-state">
              <h3>No matching candidates for current filters</h3>
              <p>Try lowering the CGPA cutoff, allowing more backlogs, or broadening branch choices.</p>
              <button type="button" className="btn-secondary" onClick={resetFilters}>
                Reset Filters
              </button>
            </div>
          ) : (
            <div
              className="candidates-scroll-region"
              ref={candidatesScrollRef}
              data-lenis-prevent
              onWheel={(e) => e.stopPropagation()}
            >
              <div className="candidates-list">
                {paginatedCandidates.map((c, pageIdx) => {
                  const idx = candidatePage * CANDIDATES_PER_PAGE + pageIdx;
                  const isShortlisted = !!shortlist[c.student_id];
                  const isExpanded = expandedCard === c.student_id;
                  const matchPct = Math.round(c.match_score || 0);
                  const domainScore = Math.round(c.domain_fit_score || c.semantic_score || (c.relevance_score ? c.relevance_score * 100 : 0));
                  const meritScore = Math.round(c.ml_merit_score || c.tabular_score || (c.merit_score ? c.merit_score * 100 : 0));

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

              {totalCandidatePages > 1 && (
                <div className="candidates-pagination-bar">
                  <span className="pagination-summary mono">
                    Showing {candidatePage * CANDIDATES_PER_PAGE + 1}–
                    {Math.min((candidatePage + 1) * CANDIDATES_PER_PAGE, verifiedCandidates.length)} of {verifiedCandidates.length} candidates
                  </span>
                  <div className="pagination-controls">
                    <button
                      type="button"
                      className="btn-pagination"
                      disabled={candidatePage === 0}
                      onClick={() => handlePageChange(Math.max(0, candidatePage - 1))}
                    >
                      <ChevronLeft className="icon-xs" />
                      <span>Previous</span>
                    </button>
                    <span className="pagination-page-pill mono">
                      Page {candidatePage + 1} / {totalCandidatePages}
                    </span>
                    <button
                      type="button"
                      className="btn-pagination"
                      disabled={candidatePage >= totalCandidatePages - 1}
                      onClick={() => handlePageChange(Math.min(totalCandidatePages - 1, candidatePage + 1))}
                    >
                      <span>Next</span>
                      <ChevronRight className="icon-xs" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </PodexReveal>

      {/* Submit Shortlist to HR Modal */}
      {showSubmitModal && (
        <div className="modal-backdrop" onClick={() => setShowSubmitModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Submit Shortlist Package to HR Manager</h3>
                <p className="modal-sub">
                  Sending {shortlistedCandidates.length} pre-screened candidate pods to HR review inbox
                </p>
              </div>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowSubmitModal(false)}
              >
                <X className="icon-sm" />
              </button>
            </div>

            <form onSubmit={handleConfirmSubmitToHr} className="task-form">
              <div className="form-field">
                <label>Recruiter Review Notes for HR</label>
                <textarea
                  className="jd-textarea"
                  value={submissionNote}
                  onChange={(e) => setSubmissionNote(e.target.value)}
                  placeholder="e.g. Filtered candidate pods with top match scores. Strong hands-on capstone project depth and zero live backlogs."
                  rows={3}
                  required
                />
              </div>

              <div className="sub-cand-summary-box">
                <span className="summary-title">Candidates Included in Package:</span>
                <div className="summary-chips-wrap">
                  {shortlistedCandidates.map((c) => (
                    <span key={c.student_id} className="summary-chip mono">
                      {c.student_id} ({c.match_score}%)
                    </span>
                  ))}
                </div>
              </div>

              {submissionError && (
                <div className="feedback-alert error" style={{ marginBottom: "0.75rem" }}>
                  <span>{submissionError}</span>
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={submittingShortlist}
                  onClick={() => setShowSubmitModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={submittingShortlist}>
                  <Send className="icon-xs" />
                  <span>{submittingShortlist ? "Sending..." : "Confirm & Send to HR Manager"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
